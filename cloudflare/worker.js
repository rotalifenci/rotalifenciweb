import { createTubitakHandlers } from "./tubitak.js";

// ============================================================================
// ROTALI FENCİ — CLOUDFLARE WORKER (D1 CENTRAL DB + KV FILE STORAGE + EDGE)
// Single Source of Truth for all devices (PC, Mobile, Tablet, Pardus ETAP)
// ============================================================================

const GIST_ID = "a1bd259d8d4d9e04e93e4e038ef2b0c7";
const GITHUB_REPO = "rotalifenci/rotalifenciweb";
const RAW_BASE = `https://raw.githubusercontent.com/${GITHUB_REPO}/main`;
const GIST_RAW_BASE = `https://gist.githubusercontent.com/rotalifenci/${GIST_ID}/raw`;
const MAX_SINGLE_KV_BYTES = 15 * 1024 * 1024; // 15 MiB single KV value threshold
const CHUNK_SIZE_BYTES = 12 * 1024 * 1024;    // 12 MiB chunk size for large files
const MAX_UPLOAD_BYTES = 60 * 1024 * 1024;    // 60 MiB safety cap per file
const MAX_BACKUPS_KEPT = 40;
const MAX_AUDIT_ROWS = 500;

// Resmi Cloudflare Free Plan & GitHub Free Sınırları (Ücretli plana OTOMATİK geçiş KAPALI!)
const FREE_QUOTA_LIMITS = {
  d1SingleDbStorageBytes: 500 * 1024 * 1024,    // 500 MB tek DB Free sınırı (hesap toplamı 5 GB)
  d1AccountStorageBytes: 5 * 1024 * 1024 * 1024,// 5 GB D1 hesap toplamı
  d1DailyRowsRead: 5_000_000,                   // 5 milyon satır okuma / gün
  d1DailyRowsWritten: 100_000,                  // 100 bin satır yazma / gün
  kvStorageBytes: 1024 * 1024 * 1024,           // 1 GB KV depolama (Free)
  kvDailyReads: 100_000,                        // 100 bin KV okuma / gün
  kvDailyWrites: 1_000,                         // 1.000 KV yazma / gün
  workerDailyRequests: 100_000,                 // 100 bin Worker isteği / gün
  pagesMaxFiles: 20_000,                        // 20.000 dosya / Pages sitesi
  pagesMaxFileBytes: 25 * 1024 * 1024,          // 25 MiB tek dosya (Pages)
  pagesMonthlyBuilds: 500,                      // 500 build / ay
  r2OptionalFreeBytes: 10 * 1024 * 1024 * 1024, // 10 GB R2 ücretsiz katman (pasif — kart onayı gerektirir)
  githubRecommendedBytes: 1024 * 1024 * 1024,   // 1 GB önerilen GitHub Free depo boyutu
  warningPct: 80,                               // %80 uyarı eşiği
  hardStopPct: 95                               // %95 ücretsiz güvenlik durdurma sınırı
};

let isolateSeeded = false;
let isolateCatalogCache = null; // { version, data }
let isolateGithubStatsCache = null; // { fetchedAt, sizeKb, sizeBytes, isPrivate }
const isolateQuotaPending = { day: "", reqs: 0, d1Reads: 0, d1Writes: 0, kvReads: 0, kvWrites: 0, dedupSaved: 0 };

async function sha256Hex(bytes) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const arr = new Uint8Array(digest);
  let out = "";
  for (let i = 0; i < arr.length; i++) out += arr[i].toString(16).padStart(2, "0");
  return out;
}

async function flushDailyQuota(env, force = false) {
  if (!env.ROTALI_DB) return;
  const today = new Date().toISOString().slice(0, 10);
  if (isolateQuotaPending.day && isolateQuotaPending.day !== today) {
    isolateQuotaPending.reqs = 0; isolateQuotaPending.d1Reads = 0; isolateQuotaPending.d1Writes = 0;
    isolateQuotaPending.kvReads = 0; isolateQuotaPending.kvWrites = 0; isolateQuotaPending.dedupSaved = 0;
  }
  isolateQuotaPending.day = today;
  const hasPending = isolateQuotaPending.reqs >= 12 || isolateQuotaPending.kvWrites > 0 || isolateQuotaPending.dedupSaved > 0 || force;
  if (!hasPending) return;
  const dReqs = isolateQuotaPending.reqs, dR = isolateQuotaPending.d1Reads, dW = isolateQuotaPending.d1Writes;
  const dKr = isolateQuotaPending.kvReads, dKw = isolateQuotaPending.kvWrites, dSav = isolateQuotaPending.dedupSaved;
  if (dReqs === 0 && dR === 0 && dW === 0 && dKr === 0 && dKw === 0 && dSav === 0) return;
  isolateQuotaPending.reqs = 0; isolateQuotaPending.d1Reads = 0; isolateQuotaPending.d1Writes = 0;
  isolateQuotaPending.kvReads = 0; isolateQuotaPending.kvWrites = 0; isolateQuotaPending.dedupSaved = 0;
  try {
    await env.ROTALI_DB.prepare(
      `INSERT INTO quota_usage_daily (day, worker_requests, d1_reads_est, d1_writes_est, kv_reads, kv_writes, kv_dedup_saved_bytes, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(day) DO UPDATE SET
         worker_requests = worker_requests + excluded.worker_requests,
         d1_reads_est = d1_reads_est + excluded.d1_reads_est,
         d1_writes_est = d1_writes_est + excluded.d1_writes_est,
         kv_reads = kv_reads + excluded.kv_reads,
         kv_writes = kv_writes + excluded.kv_writes,
         kv_dedup_saved_bytes = kv_dedup_saved_bytes + excluded.kv_dedup_saved_bytes,
         updated_at = excluded.updated_at`
    ).bind(today, dReqs, dR, dW, dKr, dKw, dSav, new Date().toISOString()).run();
  } catch {}
}

function trackQuotaDelta(delta = {}) {
  const today = new Date().toISOString().slice(0, 10);
  if (isolateQuotaPending.day && isolateQuotaPending.day !== today) {
    isolateQuotaPending.reqs = 0; isolateQuotaPending.d1Reads = 0; isolateQuotaPending.d1Writes = 0;
    isolateQuotaPending.kvReads = 0; isolateQuotaPending.kvWrites = 0; isolateQuotaPending.dedupSaved = 0;
  }
  isolateQuotaPending.day = today;
  if (delta.reqs) isolateQuotaPending.reqs += delta.reqs;
  if (delta.d1Reads) isolateQuotaPending.d1Reads += delta.d1Reads;
  if (delta.d1Writes) isolateQuotaPending.d1Writes += delta.d1Writes;
  if (delta.kvReads) isolateQuotaPending.kvReads += delta.kvReads;
  if (delta.kvWrites) isolateQuotaPending.kvWrites += delta.kvWrites;
  if (delta.dedupSaved) isolateQuotaPending.dedupSaved += delta.dedupSaved;
}

const MIME = {
  html: "text/html; charset=utf-8",
  htm: "text/html; charset=utf-8",
  js: "application/javascript; charset=utf-8",
  mjs: "application/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  json: "application/json; charset=utf-8",
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  ico: "image/x-icon",
  pdf: "application/pdf",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ppt: "application/vnd.ms-powerpoint",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  doc: "application/msword",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  xls: "application/vnd.ms-excel",
  zip: "application/zip",
  rar: "application/vnd.rar",
  mp3: "audio/mpeg",
  mp4: "video/mp4",
  webm: "video/webm",
  ogg: "video/ogg",
  woff2: "font/woff2",
  txt: "text/plain; charset=utf-8",
  xml: "application/xml; charset=utf-8"
};

const PERMANENTLY_REMOVED_IDS = new Set([
  "mat-3692e17a-2e22-4dbf-be7e-6ff51bbf2468",
  "mat-c0cf733a-ff30-471c-85aa-c5f9fa04dc7e",
  "mat-68987582-a98e-4ff6-af0a-82c58fb1c3db",
  "mat-03e6dabd-4cd9-4c31-81c0-082704820a38",
  "mat-5-lab-kurallar-gorsel",
  "mat-6-lab-kurallar-gorsel",
  "mat-7-lab-kurallar-gorsel",
  "mat-8-lab-kurallar-gorsel",
  "mat-5bfb4c34-9aef-43bb-a46e-975d484568f5",
  "mat-a9ba792e-60b6-42e2-8da4-5677237ee5b5",
  "not-7-1",
  "mat-test-5-1-1792875787663", "mat-test-5-1-1792854826132", "mat-test-5-1-1792854064641",
  "mat-5-unite-bilgi", "mat-1789331179066", "mat-1789331137891", "mat-1789233332632",
  "mat-5-semboller-video", "mat-1789234385646", "mat-1789331480440", "mat-1789233406841",
  "mat-1789233618512", "mat-1789074183232", "mat-1789412649246",
  "mat-1789426038463", "mat-1789495187673", "mat-1789502325405", "mat-1789424515381",
  "mat-1789424685585", "mat-1789494668619", "mat-1789494808381", "mat-1789494840096",
  "mat-1789494872749", "mat-1789494922903", "mat-1789494959416", "mat-1789495047295",
  "mat-1789495365682", "mat-1789495424636", "mat-1789501628135", "mat-1789502414092",
  "mat-1789502498114", "mat-1789502565644", "mat-1789502601881", "mat-1789502674304",
  "mat-1789502710150", "mat-1789502752586", "mat-8-ders-kitabi-1", "mat-1788890487438",
  "mat-5-lab-oyun-2", "mat-5-lab-oyun-1", "mat-1789535941024", "mat-8-lgs-deneme-1",
  "mat-1789589614660", "mat-1789501786165", "not-5-unite-bilgilendirmeleri",
  "std-ders-sunumu-5-1", "std-ders-sunumu-6-1", "std-ders-sunumu-7-1", "std-ders-sunumu-8-1",
  "foy-5-1", "foy-6-1", "foy-7-1", "foy-8-1", "lab-5-2", "lab-5-1", "not-5-1",
  "mat-42a537f6-fabc-443a-a056-20e157e53587", "mat-b7fa9166-1db2-4dc4-be53-72888666ade6",
  "mat-949109b2-106d-45b4-a182-7401685cb24b", "mat-f5ac5994-0af1-4ec3-9ae3-315ad2282df5",
  "mat-2e623580-6601-483b-949d-e4602a7cdc7b", "mat-a9326b86-3be0-4ca0-97c6-b3c36478bcfd",
  "mat-93c68ec9-b803-4f12-bda8-1cfecc085d6b", "mat-a2330c37-83e1-4a97-9fb8-2f8127543e1a",
  "mat-c911c44d-734d-4a1c-995f-bcfe82ed7be7", "mat-ec544c30-14a7-4e71-9d5f-f59ed8900f48",
  "mat-477ab93b-d27e-4fd4-accc-b98496b4936c", "mat-e457f15f-8396-4024-924f-e3a1fc83e662",
  "mat-918829f2-862f-45a2-b501-def853617613", "mat-07520571-6287-4390-93eb-acd0ce2d7064",
  "mat-1789589856366", "mat-d9a27a70-3be2-4b52-8b91-9cb3a60b9593", "mat-1789425983469",
  "mat-fadfd179-2f25-4f73-a961-13c15412e719", "mat-1789641072264", "mat-40370417-37fa-40a3-b7b1-31d5b801b2c4",
  "mat-62cbb7dd-172e-4bff-a28b-9c0c62dcd019", "lab-8-1", "lab-8-2", "mat-5-lab-kacis-gemini",
  "mat-e817c59c-9d3a-4098-b70f-fd51ff54a523",
  "lab-5-guide", "mat-37e3be89-e0a9-48e8-9d32-2d52c61bb37a", "mat-cd5c84b1-2806-4462-b796-5e1f964f53d0",
  "mat-1789535615671", "lab-5-sim", "mat-2f1d1514-88a0-460f-a856-1d8e19a7310d",
  "mat-b0bf2fd9-7101-4962-b4ff-3c70f0257009", "mat-b30e5f27-431d-408f-8027-509e26e77e1a",
  "mat-92a7c9bd-8043-40d7-8f6c-271610d13bad", "mat-86fc0821-ce8e-494d-8d9e-415e958e6336",
  "mat-e072f771-967e-44c8-ad81-3e67f0934514", "mat-23f656d5-1306-4b7f-bb24-d12ccbe1f4bd",
  "mat-9d8d6d57-f170-4a06-8427-3cbbf267d759",
  "mat-5-ilk-ders-notu", "mat-5af99640-7aaf-423f-9643-0e157023d717",
  "mat-6c7df1c5-3aeb-4728-a5a5-460216a7a75b", "mat-22ad277d-de06-4acb-bafa-ec9acffd1bc0",
  "mat-ad6d04a1-a11b-4cab-8688-21a9208454d1", "mat-282f1e12-d542-4793-ab82-9e09ce502b0b",
  "builtin-oyun-7-uzaydan-kacis",
  "mat-5-1-sunum-gunes-dunya-ay"
]);

const PROTECTED_IDS = new Set([
  "mat-1789641166040",
  "mat-7-2-sunum-kuvvet-ve-enerji-3d",
  "mat-6d88cbde-dd7c-4fb2-aebc-b9e7c83b57ab",
  "mat-5-islenecek-konular",
  "mat-1789315860991",
  "mat-5-1-sim-dunyanin-5-katmani", "mat-5-1-oyun-gunesi-kesfediyorum-3d", "mat-5-1-oyun-ayin-evreleri-3d",
  "mat-5-1-oyun-kozmik-kasif-3d", "mat-5-1-oyun-kozmik-kosu-3d",
  "mat-5-2-sim-dinamometre-laboratuvari",
  // Kurtarilan ve kalici korunan 5, 6, 7, 8. Sinif Ders Sunumlari & 7.3 Sanal Laboratuvarlar
  "mat-5135fa90-a9b1-40d6-b3bc-c314bbdfacb3",
  "mat-e6bf174f-3a37-4ec9-bdd6-f7a10358e01a",
  "mat-f370e6be-1181-4bb5-a764-2497c9834fca",
  "mat-3a14e0b7-7a37-40fd-b791-541992b466f8",
  "mat-96a2408f-7294-4b5a-a3e0-7b81a4337015",
  "mat-afa89ec0-6f45-4b55-af70-bbfaa863b877",
  "mat-2603aa9e-0409-4243-a3e1-80eae57fdc7a",
  "mat-6265279c-943c-41fb-80e8-df15d1b8c589",
  "mat-fd3207c6-7641-47f9-be9c-f1e6b852aa43",
  "mat-22ad5548-cfdf-455c-a532-7c205831cc14",
  "mat-c7e631f1-9e20-4cc2-8323-aad13aa28d6b",
  "mat-7-3-sim-sindirim-sistemi-laboratuvari",
  "mat-6-3-sim-yasam-laboratuvari-3d",
  "mat-etw-oyun-uc-ulke-bir-macera",
  "mat-7-3-sim-dolasim-sistemi-laboratuvari",
  "mat-7-3-sim-solunum-sistemi-laboratuvari",
  "mat-7-3-sim-bosaltim-sistemi-laboratuvari",
  "mat-6-2-sim-kuvvet-laboratuvari", "mat-7-1-sim-yildiz-laboratuvari", "mat-7-2-sim-is-laboratuvari",
  "mat-7-1-oyun-uzaydan-kacis-3d", "mat-7-oyun-uzay-ekspresi",
  "oyun-6-uzay-ekspresi", "mat-6-oyun-uzay-ekspresi",
  "oyun-uzay-ekspresi", "mat-6-1-oyun-gunes-sistemi-yolculuk-3d",
  "builtin-oyun-6-gunes-sistemi-yolculuk", "builtin-oyun-6-uzay-ekspresi",
  "mat-6-islenecek-konular",
  "mat-78acf1fd-5c5c-4d37-8994-40818cdfc18f",
  "mat-e14e0858-c3cc-4048-a701-4ecc168c05ce",
  "mat-0f645c5d-87ef-429b-add1-434b594c3ce6",
  "mat-9190aed7-5c79-40f4-a38e-d9a973532674",
  "mat-5-lab-semboller-gorsel", "mat-6-lab-semboller-gorsel", "mat-7-lab-semboller-gorsel", "mat-8-lab-semboller-gorsel",
  "mat-5-lab-malzemeler-gorsel", "mat-6-lab-malzemeler-gorsel", "mat-7-lab-malzemeler-gorsel", "mat-8-lab-malzemeler-gorsel",
  ...Array.from({ length: 28 }, (_, i) => `mat-video-7-1-${String(i + 1).padStart(2, "0")}`),
  ...Array.from({ length: 24 }, (_, i) => `mat-video-6-1-${String(i + 1).padStart(2, "0")}`),
  ...Array.from({ length: 17 }, (_, i) => `mat-video-5-1-${String(i + 1).padStart(2, "0")}`)
]);

const PROJECT_PASSWORDS = {
  "tarih1071": { role: "student", projectId: "proje-tarih", projectName: "Sivas Tarihî Eserler Araştırma Sistemi" },
  "sivas2026": { role: "student", projectId: "proje-tarih", projectName: "Sivas Tarihî Eserler Araştırma Sistemi" },
  "tarih2026": { role: "student", projectId: "proje-tarih", projectName: "Sivas Tarihî Eserler Araştırma Sistemi" },
  "eser2026": { role: "student", projectId: "proje-tarih", projectName: "Sivas Tarihî Eserler Araştırma Sistemi" },
  "tubitak-eser": { role: "student", projectId: "proje-tarih", projectName: "Sivas Tarihî Eserler Araştırma Sistemi" },
  "bilim1453": { role: "student", projectId: "proje-bilim", projectName: "Türk-İslam Bilim İnsanları Araştırma Sistemi" },
  "bilim2026": { role: "student", projectId: "proje-bilim", projectName: "Türk-İslam Bilim İnsanları Araştırma Sistemi" },
  "islam2026": { role: "student", projectId: "proje-bilim", projectName: "Türk-İslam Bilim İnsanları Araştırma Sistemi" },
  "alim2026": { role: "student", projectId: "proje-bilim", projectName: "Türk-İslam Bilim İnsanları Araştırma Sistemi" },
  "tubitak-bilim": { role: "student", projectId: "proje-bilim", projectName: "Türk-İslam Bilim İnsanları Araştırma Sistemi" },
  "siyer571": { role: "student", projectId: "proje-siyer", projectName: "Siyer Kronolojik Araştırma Sistemi (571–632)" },
  "siyer2026": { role: "student", projectId: "proje-siyer", projectName: "Siyer Kronolojik Araştırma Sistemi (571–632)" },
  "kronoloji2026": { role: "student", projectId: "proje-siyer", projectName: "Siyer Kronolojik Araştırma Sistemi (571–632)" },
  "tubitak-siyer": { role: "student", projectId: "proje-siyer", projectName: "Siyer Kronolojik Araştırma Sistemi (571–632)" },
  "rotali5867": { role: "teacher", projectId: "all", projectName: "Tüm Projeler (Öğretmen Yönetim Merkezi)", defaultTeacherName: "rotali58" },
  "tubitak2204": { role: "teacher", projectId: "all", projectName: "Tüm Projeler (Öğretmen Yönetim Merkezi)", defaultTeacherName: "rotali58" },
  "rotali2026": { role: "teacher", projectId: "all", projectName: "Tüm Projeler (Öğretmen Yönetim Merkezi)", defaultTeacherName: "rotali58" },
  "ogretmen2026": { role: "teacher", projectId: "all", projectName: "Tüm Projeler (Öğretmen Yönetim Merkezi)", defaultTeacherName: "rotali58" }
};

const KNOWN_MATERIAL_FIELDS = new Set([
  "id", "grade", "category", "targetSection", "target_section", "unit",
  "subtopicNum", "subtopicCode", "subtopic", "title", "desc", "description",
  "fileName", "fileUrl", "imageUrl", "kapakResmi", "cover", "format",
  "tags", "visibility", "downloadCount", "sortOrder", "createdAt", "updatedAt"
]);

function logEvent(level, event, details = {}) {
  const payload = { ts: new Date().toISOString(), level, event, ...details };
  if (level === "error") console.error(JSON.stringify(payload));
  else if (level === "warn") console.warn(JSON.stringify(payload));
  else console.log(JSON.stringify(payload));
}

function getMime(p) {
  const clean = String(p || "").split("?")[0].split("#")[0];
  const ext = (clean.split(".").pop() || "").toLowerCase();
  return MIME[ext] || "application/octet-stream";
}

function sanitizeFileName(name) {
  const base = String(name || "dosya")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[ıİ]/g, "i")
    .replace(/[şŞ]/g, "s")
    .replace(/[ğĞ]/g, "g")
    .replace(/[üÜ]/g, "u")
    .replace(/[öÖ]/g, "o")
    .replace(/[çÇ]/g, "c")
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
  return (base || "dosya").slice(0, 120);
}

function normalizePublicAssetUrl(url) {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  // Convert GitHub raw asset URLs (which return application/octet-stream + X-Frame-Options: deny)
  // into same-origin rotalifenci.com/assets/... URLs served with proper PDF MIME & CORS
  const rawPrefix = `https://raw.githubusercontent.com/${GITHUB_REPO}/main/`;
  if (trimmed.startsWith(rawPrefix + "Web%20Sitem/assets/")) {
    return "/" + trimmed.slice((rawPrefix + "Web%20Sitem/").length);
  }
  if (trimmed.startsWith(rawPrefix + "assets/")) {
    return "/" + trimmed.slice(rawPrefix.length);
  }
  return trimmed;
}

function isForbiddenLocalUrl(url) {
  if (!url || typeof url !== "string") return false;
  const u = url.trim().toLowerCase();
  return u.startsWith("blob:") || u.startsWith("file:") || /^[a-z]:[\\/]/.test(u) || u.startsWith("filesystem:");
}

function normalizeTr(str) {
  return String(str || "").toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i").replace(/İ/gi, "i").replace(/ş/g, "s")
    .replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c")
    .replace(/\s+/g, " ").trim();
}

function b64urlEncode(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlDecodeStr(b64u) {
  const pad = b64u.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64u.length + 3) % 4);
  const bin = atob(pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function base64ToUint8Array(base64Input) {
  const raw = String(base64Input || "");
  const clean = raw.includes(",") ? raw.split(",")[1] : raw;
  const stripped = clean.replace(/\s+/g, "");
  const bin = atob(stripped);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function hmacSign(data, secret) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return b64urlEncode(new Uint8Array(sig));
}

async function generateToken(payload, secret) {
  const b64 = b64urlEncode(new TextEncoder().encode(JSON.stringify(payload)));
  const sig = await hmacSign(b64, secret);
  return b64 + "." + sig;
}

async function verifyToken(token, secret) {
  if (!token || !token.includes(".")) return null;
  const [b64, sig] = token.split(".");
  const expected = await hmacSign(b64, secret);
  if (sig.length !== expected.length) return null;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= sig.charCodeAt(i) ^ expected.charCodeAt(i);
  if (diff !== 0) return null;
  try {
    const p = JSON.parse(b64urlDecodeStr(b64));
    if (p.exp && p.exp < Date.now()) return null;
    return p;
  } catch {
    return null;
  }
}

function jsonResp(obj, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS, HEAD",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Rotali-Admin",
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      "Pragma": "no-cache",
      "Expires": "0",
      "X-Rotali-Edge": "cloudflare-d1-kv",
      ...extraHeaders
    }
  });
}

// ----------------------------------------------------------------------------
// D1 ROW <-> MATERIAL OBJECT MAPPING
// ----------------------------------------------------------------------------
function rowToMaterial(row) {
  let extra = {};
  try {
    if (row.extra_json) extra = JSON.parse(row.extra_json) || {};
  } catch {}
  let tags = [];
  try {
    if (row.tags_json) tags = JSON.parse(row.tags_json) || [];
  } catch {}
  const fileUrl = normalizePublicAssetUrl(row.file_url || extra.fileUrl || "");
  const imageUrl = normalizePublicAssetUrl(row.image_url || extra.imageUrl || "");
  const kapakResmi = normalizePublicAssetUrl(row.kapak_resmi || imageUrl || extra.kapakResmi || "");
  const cover = normalizePublicAssetUrl(row.cover || imageUrl || extra.cover || "");
  const mat = {
    ...extra,
    id: row.id,
    grade: String(row.grade || "5"),
    category: row.category || "ders-notu",
    targetSection: String(row.target_section || "1"),
    unit: row.unit || "",
    title: row.title || "Başlıksız Materyal",
    desc: row.description || "",
    fileName: row.file_name || "",
    fileUrl,
    imageUrl,
    kapakResmi,
    cover,
    format: row.format || "PDF",
    tags: Array.isArray(tags) ? tags : [],
    visibility: row.visibility || "public",
    downloadCount: row.download_count || "Yeni",
    sortOrder: Number(row.sort_order ?? 0),
    createdAt: row.created_at || extra.createdAt || new Date().toISOString(),
    updatedAt: row.updated_at || new Date().toISOString(),
    isCloud: true,
    hasBlob: false
  };
  if (row.subtopic_num !== null && row.subtopic_num !== undefined) mat.subtopicNum = Number(row.subtopic_num);
  if (row.subtopic_code) mat.subtopicCode = row.subtopic_code;
  if (row.subtopic) mat.subtopic = row.subtopic;
  return mat;
}

function normalizeMaterialInput(raw, defaultSortOrder = 0, nowIso = new Date().toISOString()) {
  const m = raw && typeof raw === "object" ? { ...raw } : {};
  const id = String(m.id || "").trim();
  if (!id) throw new Error("Materyal kimliği (id) zorunludur.");

  const fileUrl = normalizePublicAssetUrl(String(m.fileUrl || m.url || "").trim());
  const imageUrl = normalizePublicAssetUrl(String(m.imageUrl || m.kapakResmi || m.cover || "").trim());
  const kapakResmi = normalizePublicAssetUrl(String(m.kapakResmi || imageUrl || "").trim());
  const cover = normalizePublicAssetUrl(String(m.cover || imageUrl || "").trim());

  if (isForbiddenLocalUrl(fileUrl) || isForbiddenLocalUrl(imageUrl)) {
    throw new Error("Geçici tarayıcı bağlantısı (blob:/file:) yayınlanamaz. Dosya önce kalıcı bulut depolamaya yüklenmelidir.");
  }
  if (fileUrl.startsWith("data:") && fileUrl.length > 100 * 1024) {
    throw new Error("Büyük dosya doğrudan Base64 olarak metadataya kaydedilemez. Önce /api/sync dosya yükleme uç noktasını kullanın.");
  }

  const extra = {};
  for (const [k, v] of Object.entries(m)) {
    if (!KNOWN_MATERIAL_FIELDS.has(k) && k !== "fileDataUrl" && k !== "rawFile" && k !== "blobUrl" && k !== "isNewLocal") {
      extra[k] = v;
    }
  }
  extra.hasBlob = false;
  extra.isCloud = true;

  const subtopicNumRaw = m.subtopicNum ?? m.subtopic_num;
  const subtopicNum = (subtopicNumRaw !== undefined && subtopicNumRaw !== null && subtopicNumRaw !== "" && !Number.isNaN(Number(subtopicNumRaw)))
    ? Number(subtopicNumRaw)
    : null;

  return {
    id,
    grade: String(m.grade || "5").replace(/^grade-/, "").trim() || "5",
    category: String(m.category || "ders-notu").trim() || "ders-notu",
    target_section: String(m.targetSection || m.target_section || "1").trim() || "1",
    unit: String(m.unit || "").trim(),
    subtopic_num: subtopicNum,
    subtopic_code: String(m.subtopicCode || m.subtopic_code || "").trim(),
    subtopic: String(m.subtopic || "").trim(),
    title: String(m.title || "Başlıksız Materyal").trim() || "Başlıksız Materyal",
    description: String(m.desc ?? m.description ?? "").trim(),
    file_name: String(m.fileName || m.name || "").trim(),
    file_url: fileUrl,
    image_url: imageUrl,
    kapak_resmi: kapakResmi,
    cover,
    format: String(m.format || "PDF").trim() || "PDF",
    tags_json: JSON.stringify(Array.isArray(m.tags) ? m.tags : []),
    visibility: String(m.visibility || "public").trim() || "public",
    download_count: String(m.downloadCount || m.download_count || "Yeni").trim(),
    sort_order: Number.isFinite(Number(m.sortOrder)) ? Number(m.sortOrder) : defaultSortOrder,
    extra_json: JSON.stringify(extra),
    created_at: String(m.createdAt || nowIso),
    updated_at: String(m.updatedAt || nowIso)
  };
}

// ----------------------------------------------------------------------------
// D1 DATABASE OPERATIONS & AUTOMATIC ONE-TIME SEED
// ----------------------------------------------------------------------------
async function recordAudit(env, action, status, materialId = "", details = "") {
  if (!env.ROTALI_DB) return;
  try {
    await env.ROTALI_DB.prepare(
      `INSERT INTO sync_audit_log (action, status, material_id, details, created_at) VALUES (?, ?, ?, ?, ?)`
    ).bind(
      String(action).slice(0, 64),
      String(status).slice(0, 32),
      String(materialId || "").slice(0, 128),
      String(details || "").slice(0, 1000),
      new Date().toISOString()
    ).run();
    await env.ROTALI_DB.prepare(
      `DELETE FROM sync_audit_log WHERE id NOT IN (SELECT id FROM sync_audit_log ORDER BY id DESC LIMIT ?)`
    ).bind(MAX_AUDIT_ROWS).run();
  } catch (e) {
    logEvent("warn", "audit_log_write_failed", { error: e.message });
  }
}

async function bumpCatalogVersion(env) {
  const now = new Date().toISOString();
  const row = await env.ROTALI_DB.prepare(`SELECT value FROM sync_meta WHERE key = 'catalog_version'`).first();
  const nextVer = String((parseInt(row?.value || "0", 10) || 0) + 1);
  await env.ROTALI_DB.batch([
    env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO sync_meta (key, value, updated_at) VALUES ('catalog_version', ?, ?)`).bind(nextVer, now),
    env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO sync_meta (key, value, updated_at) VALUES ('last_updated_at', ?, ?)`).bind(now, now)
  ]);
  isolateCatalogCache = null;
  return { version: nextVer, updatedAt: now };
}

async function getCatalogMeta(env) {
  const res = await env.ROTALI_DB.prepare(`SELECT key, value, updated_at FROM sync_meta`).all();
  const map = {};
  for (const r of (res.results || [])) map[r.key] = r.value;
  return {
    version: map.catalog_version || "1",
    updatedAt: map.last_updated_at || new Date().toISOString(),
    seeded: map.seeded_v1 === "true"
  };
}

async function readAllFromD1(env, forceFresh = false) {
  if (!forceFresh && isolateCatalogCache) {
    const verRow = await env.ROTALI_DB.prepare(`SELECT value FROM sync_meta WHERE key = 'catalog_version'`).first().catch(() => null);
    trackQuotaDelta({ d1Reads: 1 });
    if (verRow && String(verRow.value) === String(isolateCatalogCache.version)) {
      return isolateCatalogCache.data;
    }
  }
  const [matsRes, delRes, metaRes] = await env.ROTALI_DB.batch([
    env.ROTALI_DB.prepare(`SELECT * FROM materials ORDER BY sort_order ASC, updated_at DESC`),
    env.ROTALI_DB.prepare(`SELECT id FROM deleted_materials`),
    env.ROTALI_DB.prepare(`SELECT key, value FROM sync_meta`)
  ]);
  const delSet = new Set(PERMANENTLY_REMOVED_IDS);
  for (const r of (delRes.results || [])) {
    if (r && r.id) delSet.add(r.id);
  }
  const materials = (matsRes.results || [])
    .filter(r => r && r.id && !delSet.has(r.id))
    .map(rowToMaterial);
  const metaMap = {};
  for (const r of (metaRes.results || [])) metaMap[r.key] = r.value;
  const out = {
    materials,
    deletedIds: Array.from(delSet),
    version: metaMap.catalog_version || "1",
    updatedAt: metaMap.last_updated_at || new Date().toISOString()
  };
  isolateCatalogCache = { version: out.version, data: out };
  trackQuotaDelta({ d1Reads: materials.length + delSet.size + 4 });
  return out;
}

async function saveBackupSnapshot(env, reason, materials, deletedIds) {
  if (!env.ROTALI_DB) return;
  try {
    const now = new Date().toISOString();
    const payload = JSON.stringify({
      backedUpAt: now,
      reason,
      count: materials.length,
      deletedIds,
      materials
    });
    // D1 row max size is 2MB; guard payload size cleanly
    if (payload.length < 1800000) {
      await env.ROTALI_DB.prepare(
        `INSERT INTO material_backups (created_at, reason, materials_count, deleted_count, payload_json) VALUES (?, ?, ?, ?, ?)`
      ).bind(now, reason, materials.length, deletedIds.length, payload).run();
      await env.ROTALI_DB.prepare(
        `DELETE FROM material_backups WHERE id NOT IN (SELECT id FROM material_backups ORDER BY id DESC LIMIT ?)`
      ).bind(MAX_BACKUPS_KEPT).run();
    }
  } catch (e) {
    logEvent("warn", "backup_snapshot_warning", { reason, error: e.message });
  }
}

async function recordMaterialVersion(env, materialId, action, payloadObj, changedBy = "admin") {
  if (!env.ROTALI_DB || !materialId) return;
  try {
    const prev = await env.ROTALI_DB.prepare(
      `SELECT MAX(version_num) AS max_v FROM material_versions WHERE material_id = ?`
    ).bind(String(materialId)).first().catch(() => null);
    const nextV = Number(prev?.max_v || 0) + 1;
    const jsonStr = typeof payloadObj === "string" ? payloadObj : JSON.stringify(payloadObj || {});
    if (jsonStr.length < 1500000) {
      await env.ROTALI_DB.prepare(
        `INSERT INTO material_versions (material_id, action, version_num, payload_json, changed_by, created_at) VALUES (?, ?, ?, ?, ?, ?)`
      ).bind(String(materialId), String(action || "update"), nextV, jsonStr, String(changedBy || "admin"), new Date().toISOString()).run();
    }
  } catch (e) {
    logEvent("warn", "material_version_write_failed", { materialId, action, error: e.message });
  }
}

async function ensureSeeded(env) {
  if (!env.ROTALI_DB) throw new Error("ROTALI_DB D1 veritabanı bağlı değil.");
  if (isolateSeeded) return false;
  const countRow = await env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt FROM materials`).first();
  if (Number(countRow?.cnt || 0) > 0) { isolateSeeded = true; return false; }

  logEvent("info", "d1_seed_start", { repo: GITHUB_REPO });
  const [matsRes, baseRes] = await Promise.all([
    fetch(`${RAW_BASE}/data/materials.json`, { headers: { "User-Agent": "RotaliFenci-CF/2.0" }, cf: { cacheTtl: 0 } }),
    fetch(`${RAW_BASE}/data/protected-baseline.json`, { headers: { "User-Agent": "RotaliFenci-CF/2.0" }, cf: { cacheTtl: 0 } })
  ]);
  if (!matsRes.ok) throw new Error(`Seed materials.json HTTP ${matsRes.status}`);
  const repoMats = await matsRes.json();
  const baseline = baseRes.ok ? await baseRes.json() : {};

  let gistDeleted = [];
  let tubitakRaw = null;
  try {
    const gMat = await fetchGistFile("materials.json", env.GITHUB_TOKEN || "");
    if (gMat && Array.isArray(gMat.deletedIds)) gistDeleted = gMat.deletedIds;
  } catch {}
  try {
    const gTub = await fetchGistFile("tubitak_cloud_db.json", env.GITHUB_TOKEN || "");
    if (gTub && typeof gTub === "object") tubitakRaw = JSON.stringify(gTub);
  } catch {}

  const now = new Date().toISOString();
  const activeIds = new Set();
  const normalized = [];
  for (let i = 0; i < repoMats.length; i++) {
    const item = repoMats[i];
    if (!item || !item.id || activeIds.has(item.id)) continue;
    activeIds.add(item.id);
    normalized.push(normalizeMaterialInput({ ...item, sortOrder: i }, i, now));
  }

  // Clean 5-row batches with 19 bound params/row (5 * 19 = 95 <= 100 D1 param limit; 170/5 = 34 queries!)
  const insertStmts = [];
  const safeSqlStr = (s) => `'${String(s || "").replace(/'/g, "''")}'`;
  for (let i = 0; i < normalized.length; i += 5) {
    const chunk = normalized.slice(i, i + 5);
    const valuesSql = chunk.map(() => `(?,?,?,?,?,NULL,'','',?,?,?,?,?,?,?,?,?,?,?,?,?,${safeSqlStr(now)},?)`).join(",");
    const params = [];
    for (const m of chunk) {
      let extraObj = {};
      try { extraObj = JSON.parse(m.extra_json || "{}"); } catch {}
      if (m.subtopic_num !== null) extraObj.subtopicNum = m.subtopic_num;
      if (m.subtopic_code) extraObj.subtopicCode = m.subtopic_code;
      if (m.subtopic) extraObj.subtopic = m.subtopic;
      if (m.kapak_resmi) extraObj.kapakResmi = m.kapak_resmi;
      if (m.cover) extraObj.cover = m.cover;
      if (m.created_at) extraObj.createdAt = m.created_at;
      params.push(
        m.id, m.grade, m.category, m.target_section, m.unit,
        m.title, m.description, m.file_name, m.file_url, m.image_url,
        m.kapak_resmi, m.cover, m.format, m.tags_json, m.visibility,
        m.download_count, m.sort_order, JSON.stringify(extraObj), m.updated_at
      );
    }
    insertStmts.push(
      env.ROTALI_DB.prepare(
        `INSERT OR REPLACE INTO materials (
          id, grade, category, target_section, unit, subtopic_num, subtopic_code, subtopic,
          title, description, file_name, file_url, image_url, kapak_resmi, cover, format,
          tags_json, visibility, download_count, sort_order, extra_json, created_at, updated_at
        ) VALUES ${valuesSql}`
      ).bind(...params)
    );
  }

  const allDeleted = new Set([
    ...gistDeleted,
    ...PERMANENTLY_REMOVED_IDS,
    ...(baseline.groupBUserDeletedIds || []),
    ...(baseline.groupCAmbiguousIds || [])
  ].filter(id => typeof id === "string" && id.trim().length > 0 && !activeIds.has(id)));
  const delArr = Array.from(allDeleted);

  for (let i = 0; i < delArr.length; i += 80) {
    const chunk = delArr.slice(i, i + 80);
    const valuesSql = chunk.map(() => `(?, ${safeSqlStr(now)}, 'migrated-tombstone')`).join(",");
    insertStmts.push(
      env.ROTALI_DB.prepare(`INSERT OR IGNORE INTO deleted_materials (id, deleted_at, reason) VALUES ${valuesSql}`).bind(...chunk)
    );
  }

  insertStmts.push(
    env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO sync_meta (key, value, updated_at) VALUES ('catalog_version', '1', ?), ('last_updated_at', ?, ?), ('seeded_v1', 'true', ?)`).bind(now, now, now, now)
  );
  if (tubitakRaw && tubitakRaw.length < 1800000) {
    insertStmts.push(
      env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO tubitak_store (key, payload_json, updated_at) VALUES ('tubitak_cloud_db', ?, ?)`).bind(tubitakRaw, now)
    );
  }

  await env.ROTALI_DB.batch(insertStmts);
  await saveBackupSnapshot(env, "initial-d1-seed", normalized.map(rowToMaterial), delArr);
  await recordAudit(env, "seed", "ok", "", `Seeded ${normalized.length} materials and ${delArr.length} tombstones`);
  logEvent("info", "d1_seed_complete", { materialsCount: normalized.length, deletedCount: delArr.length });
  return true;
}

// ----------------------------------------------------------------------------
// GITHUB GIST SECONDARY MIRROR (RUNS IN BACKGROUND VIA ctx.waitUntil)
// ----------------------------------------------------------------------------
async function fetchGistFile(filename, token) {
  const headers = { "User-Agent": "RotaliFenci-CF/2.0" };
  if (token) {
    try {
      const apiRes = await fetch("https://api.github.com/gists/" + GIST_ID, {
        headers: { ...headers, "Accept": "application/vnd.github+json", "Authorization": "Bearer " + token },
        cf: { cacheTtl: 0 }
      });
      if (apiRes.ok) {
        const gist = await apiRes.json();
        const f = gist?.files?.[filename];
        if (f) {
          if (f.truncated && f.raw_url) {
            const raw = await fetch(f.raw_url, { headers: { ...headers, "Authorization": "Bearer " + token }, cf: { cacheTtl: 0 } });
            if (raw.ok) return JSON.parse(await raw.text());
          } else if (f.content) {
            return JSON.parse(f.content);
          }
        }
      }
    } catch {}
  }
  const rawRes = await fetch(GIST_RAW_BASE + "/" + filename + "?_t=" + Date.now(), {
    headers,
    cf: { cacheTtl: 0 }
  });
  if (!rawRes.ok) throw new Error("Gist Raw HTTP " + rawRes.status);
  return JSON.parse(await rawRes.text());
}

async function patchGistFile(filename, dataObj, token) {
  if (!token) return false;
  const serialized = filename === "tubitak_cloud_db.json" ? JSON.stringify(dataObj) : JSON.stringify(dataObj, null, 2);
  const res = await fetch("https://api.github.com/gists/" + GIST_ID, {
    method: "PATCH",
    headers: {
      "User-Agent": "RotaliFenci-CF/2.0",
      "Accept": "application/vnd.github+json",
      "Authorization": "Bearer " + token,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ files: { [filename]: { content: serialized } } })
  });
  if (!res.ok) throw new Error("Gist PATCH HTTP " + res.status);
  return true;
}

async function mirrorD1ToGist(env) {
  if (!env.ROTALI_DB) return;
  try {
    const snap = await readAllFromD1(env);
    const payloadObj = {
      updatedAt: snap.updatedAt,
      version: snap.version,
      count: snap.materials.length,
      deletedIds: snap.deletedIds,
      materials: snap.materials
    };
    // 1. Cloudflare KV Secondary Automatic Backup (daily KV write quota guard: throttle >= 750/1000)
    const todayStr = new Date().toISOString().slice(0, 10);
    const qRow = await env.ROTALI_DB.prepare(`SELECT kv_writes FROM quota_usage_daily WHERE day = ?`).bind(todayStr).first().catch(() => null);
    const todayKvWrites = Number(qRow?.kv_writes || 0) + isolateQuotaPending.kvWrites;
    if (env.ROTALI_FILES_KV && todayKvWrites < 750) {
      try {
        const jsonStr = JSON.stringify(payloadObj);
        await env.ROTALI_FILES_KV.put("backups/materials_latest_snapshot.json", jsonStr, {
          metadata: { count: snap.materials.length, bytes: jsonStr.length, version: snap.version, updatedAt: snap.updatedAt }
        });
        trackQuotaDelta({ kvWrites: 1 });
        await flushDailyQuota(env, true);
      } catch (kvErr) {
        logEvent("warn", "kv_materials_backup_failed", { error: kvErr.message });
      }
    }
    // 2. GitHub Gist Mirror (materials.json + materials_backup.json)
    if (env.GITHUB_TOKEN) {
      await patchGistFile("materials.json", payloadObj, env.GITHUB_TOKEN);
      await patchGistFile("materials_backup.json", payloadObj, env.GITHUB_TOKEN).catch(() => {});
      logEvent("info", "gist_and_kv_mirror_ok", { count: snap.materials.length, version: snap.version });
    }
  } catch (err) {
    logEvent("warn", "gist_mirror_failed", { error: err.message });
  }
}

// ----------------------------------------------------------------------------
// KV BINARY FILE STORAGE (UPLOAD & RANGE-ENABLED SERVING)
// ----------------------------------------------------------------------------
async function storeBinaryInKv(env, fileKey, bytes, originalName, contentType) {
  if (!env.ROTALI_FILES_KV) throw new Error("ROTALI_FILES_KV depolama alanı bağlı değil.");
  if (!bytes || bytes.byteLength === 0) throw new Error("Boş dosya yüklenemez.");
  if (bytes.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error(`Dosya boyutu sınırı (${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB) aşıldı.`);
  }

  const now = new Date().toISOString();
  const fileSha256 = await sha256Hex(bytes);

  // 1. OTOMATİK SHA-256 TEKRAR ÖNLEME (Deduplication): Aynı dosya daha önce yüklendiyse KV kotasını tüketmeden mevcut anahtarı yeniden kullan!
  if (env.ROTALI_DB) {
    try {
      const dupRow = await env.ROTALI_DB.prepare(
        `SELECT file_key, content_type, size_bytes, chunk_count, original_name FROM uploaded_files WHERE sha256 = ? AND size_bytes = ? LIMIT 1`
      ).bind(fileSha256, bytes.byteLength).first();
      if (dupRow && dupRow.file_key) {
        const existsInKv = await env.ROTALI_FILES_KV.getWithMetadata(dupRow.file_key, { type: "stream" });
        if (existsInKv && existsInKv.value) {
          if (typeof existsInKv.value.cancel === "function") await existsInKv.value.cancel().catch(() => {});
          trackQuotaDelta({ kvReads: 1, dedupSaved: bytes.byteLength });
          await flushDailyQuota(env, true);
          logEvent("info", "kv_upload_deduplicated", { reusedKey: dupRow.file_key, savedBytes: bytes.byteLength, sha256: fileSha256.slice(0, 12) });
          return {
            fileKey: dupRow.file_key,
            sizeBytes: bytes.byteLength,
            chunkCount: Number(dupRow.chunk_count || 1),
            contentType: dupRow.content_type || contentType,
            originalName,
            sha256: fileSha256,
            deduplicated: true,
            savedBytes: bytes.byteLength,
            verified: true
          };
        }
      }
    } catch (dedupErr) {
      logEvent("warn", "dedup_check_skipped", { error: dedupErr.message });
    }
  }

  // 2. ÜCRETSİZ KOTA %95 GÜVENLİK DURDURMA KİLİDİ (Asla ücretli plana geçmez veya kota aşımı oluşturmaz!)
  if (env.ROTALI_DB) {
    const today = now.slice(0, 10);
    const [sumRow, qRow] = await Promise.all([
      env.ROTALI_DB.prepare(`SELECT COALESCE(SUM(size_bytes), 0) AS total_bytes FROM uploaded_files`).first().catch(() => ({ total_bytes: 0 })),
      env.ROTALI_DB.prepare(`SELECT kv_writes FROM quota_usage_daily WHERE day = ?`).bind(today).first().catch(() => ({ kv_writes: 0 }))
    ]);
    const projectedKvBytes = Number(sumRow?.total_bytes || 0) + (6 * 1024 * 1024) + bytes.byteLength;
    const projectedKvWrites = Number(qRow?.kv_writes || 0) + isolateQuotaPending.kvWrites + Math.ceil(bytes.byteLength / CHUNK_SIZE_BYTES);
    if (projectedKvBytes >= FREE_QUOTA_LIMITS.kvStorageBytes * (FREE_QUOTA_LIMITS.hardStopPct / 100)) {
      const err = new Error("Ücretsiz Cloudflare KV depolama kotası %95 güvenlik sınırına ulaştı. Ücret oluşmaması için yükleme durduruldu.");
      err.statusCode = 507;
      throw err;
    }
    if (projectedKvWrites >= Math.floor(FREE_QUOTA_LIMITS.kvDailyWrites * (FREE_QUOTA_LIMITS.hardStopPct / 100))) {
      const err = new Error("Ücretsiz Cloudflare KV günlük yazma kotası (1.000/gün) %95 sınırına ulaştı. Yarın 03:00 (00:00 UTC) itibarıyla otomatik yenilenecektir.");
      err.statusCode = 429;
      throw err;
    }
  }

  let chunkCount = 1;

  if (bytes.byteLength <= MAX_SINGLE_KV_BYTES) {
    await env.ROTALI_FILES_KV.put(fileKey, bytes, {
      metadata: {
        chunked: false,
        chunkCount: 1,
        originalName,
        contentType,
        sizeBytes: bytes.byteLength,
        uploadedAt: now
      }
    });
  } else {
    chunkCount = Math.ceil(bytes.byteLength / CHUNK_SIZE_BYTES);
    for (let i = 0; i < chunkCount; i++) {
      const start = i * CHUNK_SIZE_BYTES;
      const end = Math.min(bytes.byteLength, start + CHUNK_SIZE_BYTES);
      const slice = bytes.subarray(start, end);
      await env.ROTALI_FILES_KV.put(`${fileKey}::chunk::${i}`, slice);
    }
    const manifest = JSON.stringify({
      chunked: true,
      chunkCount,
      chunkSize: CHUNK_SIZE_BYTES,
      originalName,
      contentType,
      sizeBytes: bytes.byteLength,
      uploadedAt: now
    });
    await env.ROTALI_FILES_KV.put(fileKey, manifest, {
      metadata: {
        chunked: true,
        chunkCount,
        originalName,
        contentType,
        sizeBytes: bytes.byteLength,
        uploadedAt: now
      }
    });
  }

  // Verify persistence in KV (read-back metadata check)
  const verified = await env.ROTALI_FILES_KV.getWithMetadata(fileKey, { type: "stream" });
  if (!verified || !verified.value) {
    throw new Error("Dosya bulut depolamaya yazıldı ancak okuma doğrulaması başarısız oldu.");
  }
  if (typeof verified.value.cancel === "function") {
    await verified.value.cancel().catch(() => {});
  }

  trackQuotaDelta({ kvWrites: chunkCount > 1 ? chunkCount + 1 : 1, kvReads: 1, d1Writes: 1 });
  if (env.ROTALI_DB) {
    await env.ROTALI_DB.prepare(
      `INSERT OR REPLACE INTO uploaded_files (file_key, original_name, content_type, size_bytes, chunk_count, storage_backend, github_path, sha256, created_at)
       VALUES (?, ?, ?, ?, ?, 'kv', '', ?, ?)`
    ).bind(fileKey, originalName, contentType, bytes.byteLength, chunkCount, fileSha256, now).run();
    await flushDailyQuota(env, true);
  }

  return { fileKey, sizeBytes: bytes.byteLength, chunkCount, contentType, originalName, sha256: fileSha256, deduplicated: false, verified: true };
}

async function handleFileServe(request, env, url) {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
        "Access-Control-Allow-Headers": "Range, Content-Type",
        "Access-Control-Max-Age": "86400"
      }
    });
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    return jsonResp({ ok: false, error: "Method not allowed" }, 405);
  }

  const rawKey = url.pathname.replace(/^\/api\/files\//, "");
  let fileKey = rawKey;
  try { fileKey = decodeURIComponent(rawKey); } catch {}
  fileKey = fileKey.replace(/^\/+/, "");
  if (!fileKey || fileKey.includes("..")) {
    return jsonResp({ ok: false, error: "Geçersiz dosya yolu" }, 400);
  }

  const isDownload = url.searchParams.get("download") === "1";

  // 1. Primary: Cloudflare KV permanent storage
  if (env.ROTALI_FILES_KV) {
    const kvRes = await env.ROTALI_FILES_KV.getWithMetadata(fileKey, { type: "arrayBuffer" });
    if (kvRes && kvRes.value) {
      const meta = kvRes.metadata || {};
      const contentType = meta.contentType || getMime(fileKey);
      const originalName = meta.originalName || fileKey.split("/").pop() || "dosya";
      const safeDispName = sanitizeFileName(originalName);
      const disposition = `${isDownload ? "attachment" : "inline"}; filename="${safeDispName}"`;

      let totalBytes;
      let fullBuffer = null;

      if (meta.chunked && Number(meta.chunkCount) > 1) {
        totalBytes = Number(meta.sizeBytes || 0);
        // Assemble requested range or full stream from chunks
        const rangeHeader = request.headers.get("range");
        if (request.method === "HEAD") {
          return new Response(null, {
            status: 200,
            headers: {
              "Content-Type": contentType,
              "Content-Length": String(totalBytes),
              "Content-Disposition": disposition,
              "Accept-Ranges": "bytes",
              "Access-Control-Allow-Origin": "*",
              "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges, Content-Type",
              "X-Content-Type-Options": "nosniff",
              "X-Frame-Options": "SAMEORIGIN",
              "Cache-Control": "public, max-age=31536000, immutable",
              "X-Rotali-Edge": "cloudflare-d1-kv"
            }
          });
        }
        const chunkCount = Number(meta.chunkCount);
        const chunks = [];
        for (let i = 0; i < chunkCount; i++) {
          const c = await env.ROTALI_FILES_KV.get(`${fileKey}::chunk::${i}`, { type: "arrayBuffer" });
          if (!c) return jsonResp({ ok: false, error: "Dosya parçası bulunamadı." }, 404);
          chunks.push(new Uint8Array(c));
        }
        const combined = new Uint8Array(chunks.reduce((acc, c) => acc + c.byteLength, 0));
        let offset = 0;
        for (const c of chunks) { combined.set(c, offset); offset += c.byteLength; }
        fullBuffer = combined;
        totalBytes = combined.byteLength;
        void rangeHeader;
      } else {
        fullBuffer = new Uint8Array(kvRes.value);
        totalBytes = fullBuffer.byteLength;
      }

      const baseHeaders = {
        "Content-Type": contentType,
        "Content-Disposition": disposition,
        "Accept-Ranges": "bytes",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges, Content-Type",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "SAMEORIGIN",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Rotali-Edge": "cloudflare-d1-kv"
      };

      if (request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ...baseHeaders, "Content-Length": String(totalBytes) } });
      }

      const rangeHeader = request.headers.get("range");
      if (rangeHeader && rangeHeader.startsWith("bytes=")) {
        const match = rangeHeader.match(/bytes=(\d*)-(\d*)/);
        if (match) {
          let start = match[1] ? parseInt(match[1], 10) : 0;
          let end = match[2] ? parseInt(match[2], 10) : totalBytes - 1;
          if (!match[1] && match[2]) {
            start = Math.max(0, totalBytes - parseInt(match[2], 10));
            end = totalBytes - 1;
          }
          if (start >= totalBytes || start > end) {
            return new Response(null, {
              status: 416,
              headers: { ...baseHeaders, "Content-Range": `bytes */${totalBytes}` }
            });
          }
          end = Math.min(end, totalBytes - 1);
          const slice = fullBuffer.subarray(start, end + 1);
          return new Response(slice, {
            status: 206,
            headers: {
              ...baseHeaders,
              "Content-Length": String(slice.byteLength),
              "Content-Range": `bytes ${start}-${end}/${totalBytes}`
            }
          });
        }
      }

      return new Response(fullBuffer, {
        status: 200,
        headers: { ...baseHeaders, "Content-Length": String(totalBytes) }
      });
    }
  }

  // 2. Fallback: GitHub repository assets (Web Sitem/ then root/)
  const encPath = fileKey.split("/").map(seg => encodeURIComponent(seg)).join("/");
  for (const candidate of [`${RAW_BASE}/Web%20Sitem/${encPath}`, `${RAW_BASE}/${encPath}`, `${RAW_BASE}/assets/${encPath}`]) {
    const up = await fetch(candidate, { method: request.method === "HEAD" ? "HEAD" : "GET", cf: { cacheTtl: 3600, cacheEverything: true } });
    if (up.ok) {
      const safeName = sanitizeFileName(fileKey.split("/").pop() || "dosya");
      const out = new Headers();
      out.set("Content-Type", getMime(fileKey));
      out.set("Content-Disposition", `${isDownload ? "attachment" : "inline"}; filename="${safeName}"`);
      out.set("Accept-Ranges", "bytes");
      out.set("Access-Control-Allow-Origin", "*");
      out.set("X-Content-Type-Options", "nosniff");
      out.set("X-Frame-Options", "SAMEORIGIN");
      out.set("Cache-Control", "public, max-age=3600");
      out.set("X-Rotali-Edge", "cloudflare-d1-kv");
      if (up.headers.get("content-length")) out.set("Content-Length", up.headers.get("content-length"));
      return new Response(request.method === "HEAD" ? null : up.body, { status: up.status, headers: out });
    }
  }

  return jsonResp({ ok: false, error: "Dosya bulut depolamada bulunamadı.", fileKey }, 404);
}

// ----------------------------------------------------------------------------
// D1 UPSERT / REORDER / DELETE / FULL-SYNC HANDLERS
// ----------------------------------------------------------------------------
async function upsertMaterialsInD1(env, items, options = {}) {
  const now = new Date().toISOString();
  const list = Array.isArray(items) ? items : [items];
  if (list.length === 0) throw new Error("Kaydedilecek materyal bulunamadı.");

  const current = await readAllFromD1(env);
  await saveBackupSnapshot(env, options.reason || "pre-upsert", current.materials, current.deletedIds);

  const existingById = new Map(current.materials.map(m => [m.id, m]));
  let minSort = current.materials.reduce((min, m) => Math.min(min, Number(m.sortOrder ?? 0)), 0);

  const normalizedItems = [];
  const stmts = [];

  for (const rawItem of list) {
    const existing = rawItem && rawItem.id ? existingById.get(String(rawItem.id)) : null;
    const mergedRaw = existing ? { ...existing, ...rawItem } : { ...rawItem };
    if (!existing) {
      minSort -= 1;
      mergedRaw.sortOrder = minSort;
      mergedRaw.createdAt = mergedRaw.createdAt || now;
    } else if (mergedRaw.sortOrder === undefined || mergedRaw.sortOrder === null) {
      mergedRaw.sortOrder = existing.sortOrder ?? 0;
    }
    mergedRaw.updatedAt = now;
    const norm = normalizeMaterialInput(mergedRaw, mergedRaw.sortOrder, now);
    normalizedItems.push(norm);

    stmts.push(
      env.ROTALI_DB.prepare(
        `INSERT OR REPLACE INTO materials (
          id, grade, category, target_section, unit, subtopic_num, subtopic_code, subtopic,
          title, description, file_name, file_url, image_url, kapak_resmi, cover, format,
          tags_json, visibility, download_count, sort_order, extra_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        norm.id, norm.grade, norm.category, norm.target_section, norm.unit,
        norm.subtopic_num, norm.subtopic_code, norm.subtopic, norm.title, norm.description,
        norm.file_name, norm.file_url, norm.image_url, norm.kapak_resmi, norm.cover,
        norm.format, norm.tags_json, norm.visibility, norm.download_count,
        norm.sort_order, norm.extra_json, norm.created_at, norm.updated_at
      )
    );

    if (!PERMANENTLY_REMOVED_IDS.has(norm.id)) {
      stmts.push(env.ROTALI_DB.prepare(`DELETE FROM deleted_materials WHERE id = ?`).bind(norm.id));
    }
  }

  await env.ROTALI_DB.batch(stmts);
  const { version, updatedAt } = await bumpCatalogVersion(env);

  // Verify read-back directly from D1 before claiming success!
  const savedIds = normalizedItems.map(n => n.id);
  const placeholders = savedIds.map(() => "?").join(",");
  const verifyRes = await env.ROTALI_DB.prepare(
    `SELECT * FROM materials WHERE id IN (${placeholders})`
  ).bind(...savedIds).all();
  const verifiedMaterials = (verifyRes.results || []).map(rowToMaterial);
  if (verifiedMaterials.length !== savedIds.length) {
    throw new Error("Veritabanı yazma doğrulaması başarısız oldu: tüm kayıtlar geri okunamadı.");
  }

  for (const vm of verifiedMaterials) {
    const wasExisting = existingById.has(vm.id);
    await recordMaterialVersion(env, vm.id, options.versionAction || (wasExisting ? "edit" : "create"), vm, options.changedBy || "admin");
  }
  const countRow = await env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt FROM materials`).first();
  await recordAudit(env, options.isEdit ? "edit_material" : "upsert_material", "ok", savedIds.join(","), `Saved ${savedIds.length} item(s), v${version}`);
  logEvent("info", "material_upsert_verified", { savedIds, version, totalCount: countRow?.cnt });

  return {
    ok: true,
    success: true,
    verified: true,
    published: true,
    version,
    updatedAt,
    count: Number(countRow?.cnt || 0),
    savedIds,
    material: verifiedMaterials[0],
    materials: verifiedMaterials
  };
}

async function reorderMaterialsInD1(env, orderIds, updatedMaterial = null) {
  const now = new Date().toISOString();
  if (!Array.isArray(orderIds) || orderIds.length === 0) {
    throw new Error("Sıralama listesi (order) boş olamaz.");
  }

  if (updatedMaterial && updatedMaterial.id) {
    await upsertMaterialsInD1(env, [updatedMaterial], { isEdit: true, reason: "pre-reorder-update" });
  }

  // Batch CASE updates in chunks of 40 IDs (40*2 + 40 = 120? Keep 30 IDs: 30*2 + 30 = 90 <= 100 params!)
  const cleanIds = [];
  const seen = new Set();
  for (const rawId of orderIds) {
    const id = String(rawId || "").trim();
    if (id && !seen.has(id)) {
      seen.add(id);
      cleanIds.push(id);
    }
  }

  const stmts = [];
  for (let i = 0; i < cleanIds.length; i += 30) {
    const chunk = cleanIds.slice(i, i + 30);
    const whenClauses = chunk.map(() => `WHEN ? THEN ?`).join(" ");
    const inPlaceholders = chunk.map(() => `?`).join(",");
    const params = [];
    chunk.forEach((id, idx) => { params.push(id, i + idx); });
    chunk.forEach((id) => { params.push(id); });
    stmts.push(
      env.ROTALI_DB.prepare(`UPDATE materials SET sort_order = CASE id ${whenClauses} END WHERE id IN (${inPlaceholders})`).bind(...params)
    );
  }
  if (stmts.length > 0) await env.ROTALI_DB.batch(stmts);
  const { version, updatedAt } = await bumpCatalogVersion(env);
  await recordAudit(env, "reorder", "ok", "", `Reordered ${cleanIds.length} items, v${version}`);
  logEvent("info", "materials_reordered", { reorderedCount: cleanIds.length, version });
  return { ok: true, success: true, verified: true, version, updatedAt, reorderedCount: cleanIds.length };
}

async function deleteMaterialsInD1(env, toDeleteRaw, options = {}) {
  const opts = typeof options === "boolean" ? { confirmBulkDelete: options, isAdmin: true, confirmDelete: true } : (options || {});
  const toDelete = Array.from(new Set(
    (Array.isArray(toDeleteRaw) ? toDeleteRaw : [toDeleteRaw])
      .filter(id => typeof id === "string" && id.trim().length > 0)
      .map(id => id.trim())
  ));
  if (toDelete.length === 0) throw new Error("Silinecek materyal kimliği belirtilmedi.");

  // SIKI KORUMA: Açık yönetici onayı olmadan HİÇBİR içerik silinemez!
  if (opts.isAdmin !== true || opts.confirmDelete !== true) {
    await recordAudit(env, "delete_blocked", "blocked", toDelete.join(","), "Explicit admin confirmation (X-Rotali-Admin + confirmDelete:true) required");
    return {
      status: 403,
      body: {
        ok: false,
        error: "Silme işlemi yalnızca yönetici tarafından açık onay (confirmDelete: true) ile gerçekleştirilebilir.",
        protectionTriggered: true
      }
    };
  }

  const protectedHits = toDelete.filter(id => PROTECTED_IDS.has(id));
  if (protectedHits.length > 0 && opts.confirmProtectedDelete !== true) {
    await recordAudit(env, "protected_delete_blocked", "blocked", protectedHits.join(","), "Protected material requires confirmProtectedDelete:true");
    return {
      status: 409,
      body: {
        ok: false,
        error: "Korumalı eğitim içeriği ek yönetici onayı olmadan silinemez (confirmProtectedDelete: true gerekli).",
        protectedIds: protectedHits
      }
    };
  }

  if (toDelete.length > 5 && opts.confirmBulkDelete !== true) {
    return {
      status: 409,
      body: {
        ok: false,
        error: "Toplu silme güvenlik kilidi devreye girdi (confirmBulkDelete: true gerekli)",
        requestedDeleteCount: toDelete.length
      }
    };
  }

  const current = await readAllFromD1(env);
  const currentById = new Map(current.materials.map(m => [m.id, m]));
  await saveBackupSnapshot(env, "pre-delete", current.materials, current.deletedIds);

  const now = new Date().toISOString();
  const stmts = [];
  const archivedItems = [];
  for (const id of toDelete) {
    const prevItem = currentById.get(id);
    if (prevItem) {
      archivedItems.push(prevItem);
      stmts.push(
        env.ROTALI_DB.prepare(
          `INSERT OR REPLACE INTO material_trash (id, title, grade, unit, category, file_url, payload_json, deleted_at, deleted_by, reason, restored_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`
        ).bind(
          prevItem.id, prevItem.title || "", prevItem.grade || "", prevItem.unit || "",
          prevItem.category || "", prevItem.fileUrl || "", JSON.stringify(prevItem),
          now, String(opts.deletedBy || "admin"), String(opts.reason || "admin-delete")
        )
      );
    }
    stmts.push(env.ROTALI_DB.prepare(`DELETE FROM materials WHERE id = ?`).bind(id));
    stmts.push(env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO deleted_materials (id, deleted_at, reason) VALUES (?, ?, 'user-delete')`).bind(id, now));
  }
  await env.ROTALI_DB.batch(stmts);
  for (const arch of archivedItems) {
    await recordMaterialVersion(env, arch.id, "delete", arch, opts.deletedBy || "admin");
  }
  const { version, updatedAt } = await bumpCatalogVersion(env);

  const after = await readAllFromD1(env);
  const stillPresent = toDelete.filter(id => after.materials.some(m => m.id === id));
  if (stillPresent.length > 0) {
    throw new Error(`Silme doğrulaması başarısız: ${stillPresent.join(", ")}`);
  }

  await recordAudit(env, "delete", "ok", toDelete.join(","), `Soft-archived & deleted ${toDelete.length} item(s), remaining ${after.materials.length}, v${version}`);
  logEvent("info", "materials_deleted", { deletedIds: toDelete, archivedCount: archivedItems.length, remainingCount: after.materials.length, version });

  return {
    status: 200,
    body: {
      ok: true,
      success: true,
      verified: true,
      recoverable: true,
      action: "deleted",
      deletedCount: toDelete.length,
      archivedCount: archivedItems.length,
      deletedIds: after.deletedIds,
      remainingCount: after.materials.length,
      version,
      updatedAt
    }
  };
}

async function restoreDeletedMaterialInD1(env, materialId) {
  const id = String(materialId || "").trim();
  if (!id) throw new Error("Geri yüklenecek materyal kimliği (materialId) zorunludur.");
  const trashRow = await env.ROTALI_DB.prepare(`SELECT * FROM material_trash WHERE id = ?`).bind(id).first();
  if (!trashRow || !trashRow.payload_json) {
    return { status: 404, body: { ok: false, error: "Bu kimliğe ait kurtarılabilir çöp kutusu kaydı bulunamadı.", materialId: id } };
  }
  const restoredItem = JSON.parse(trashRow.payload_json);
  await env.ROTALI_DB.prepare(`DELETE FROM deleted_materials WHERE id = ?`).bind(id).run();
  const upRes = await upsertMaterialsInD1(env, [restoredItem], { reason: "restore-deleted", versionAction: "restore_deleted", changedBy: "admin" });
  await env.ROTALI_DB.prepare(`UPDATE material_trash SET restored_at = ? WHERE id = ?`).bind(new Date().toISOString(), id).run();
  await recordAudit(env, "restore_deleted", "ok", id, `Restored from trash, v${upRes.version}`);
  return { status: 200, body: { ...upRes, restoredFromTrash: true } };
}

async function restoreMaterialVersionInD1(env, versionId) {
  const vid = Number(versionId);
  if (!Number.isFinite(vid) || vid <= 0) throw new Error("Geçerli bir versionId belirtilmelidir.");
  const verRow = await env.ROTALI_DB.prepare(`SELECT * FROM material_versions WHERE version_id = ?`).bind(vid).first();
  if (!verRow || !verRow.payload_json) {
    return { status: 404, body: { ok: false, error: "Sürüm kaydı bulunamadı.", versionId: vid } };
  }
  const restoredItem = JSON.parse(verRow.payload_json);
  await env.ROTALI_DB.prepare(`DELETE FROM deleted_materials WHERE id = ?`).bind(restoredItem.id).run();
  const upRes = await upsertMaterialsInD1(env, [restoredItem], { reason: "restore-version", versionAction: "restore_version", changedBy: "admin" });
  await recordAudit(env, "restore_version", "ok", restoredItem.id, `Restored version #${vid}, v${upRes.version}`);
  return { status: 200, body: { ...upRes, restoredVersionId: vid } };
}

async function fullSyncMergeInD1(env, body, options = {}) {
  const incomingMaterials = Array.isArray(body) ? body : (body ? body.materials : null);
  if (!Array.isArray(incomingMaterials)) {
    return { status: 400, body: { ok: false, error: "Geçersiz materials dizisi." } };
  }
  const incomingDeletedIds = (body && Array.isArray(body.deletedIds)) ? body.deletedIds : [];
  const isReplace = Array.isArray(body) ? true : (body && body.replace === true);
  const isAdmin = Boolean(options && options.isAdmin === true);
  const confirmExplicitDelete = Boolean(isAdmin && body && body.confirmExplicitDelete === true && body.confirmDelete === true);
  const confirmBulkDelete = Boolean(confirmExplicitDelete && body && body.confirmBulkDelete === true);
  const confirmProtectedDelete = Boolean(confirmExplicitDelete && body && body.confirmProtectedDelete === true);

  const current = await readAllFromD1(env);
  const allDeletedSet = new Set(current.deletedIds);
  // SIKI KORUMA: Normal senkronizasyon veya site güncellemesi ASLA mevcut içerikleri silemez!
  if (confirmExplicitDelete) {
    for (const id of incomingDeletedIds) {
      if (typeof id === "string" && id.trim().length > 0 && (confirmProtectedDelete || !PROTECTED_IDS.has(id))) {
        allDeletedSet.add(id.trim());
      }
    }
  }
  PERMANENTLY_REMOVED_IDS.forEach(pid => allDeletedSet.add(pid));

  const serverMap = new Map(current.materials.filter(m => !allDeletedSet.has(m.id)).map(m => [m.id, m]));
  const cleanIncoming = incomingMaterials.filter(m => m && m.id && !allDeletedSet.has(m.id));

  // Validate no forbidden local-only URLs in incoming new/modified items
  for (const inc of cleanIncoming) {
    if (isForbiddenLocalUrl(inc.fileUrl) || isForbiddenLocalUrl(inc.imageUrl)) {
      return { status: 400, body: { ok: false, error: `Geçici tarayıcı bağlantısı (blob:/file:) yayınlanamaz: ${inc.id}` } };
    }
  }

  const finalMap = new Map();
  if (isReplace && confirmBulkDelete) {
    for (const item of cleanIncoming) finalMap.set(item.id, item);
  } else if (isReplace) {
    for (const item of cleanIncoming) finalMap.set(item.id, { ...(serverMap.get(item.id) || {}), ...item });
    for (const [id, srv] of serverMap.entries()) {
      if (!finalMap.has(id)) finalMap.set(id, srv);
    }
  } else {
    for (const [id, srv] of serverMap.entries()) finalMap.set(id, srv);
    for (const item of cleanIncoming) {
      const prev = finalMap.get(item.id);
      if (prev) {
        const merged = { ...prev, ...item };
        // Preserve valid server URLs if client sent empty/# placeholder
        if ((!merged.fileUrl || merged.fileUrl === "#") && prev.fileUrl && prev.fileUrl !== "#") merged.fileUrl = prev.fileUrl;
        if ((!merged.imageUrl || merged.imageUrl === "#") && prev.imageUrl) {
          merged.imageUrl = prev.imageUrl;
          merged.kapakResmi = prev.kapakResmi || prev.imageUrl;
          merged.cover = prev.cover || prev.imageUrl;
        }
        finalMap.set(item.id, merged);
      } else {
        finalMap.set(item.id, item);
      }
    }
  }

  const finalMaterials = Array.from(finalMap.values());
  if (!confirmBulkDelete && finalMaterials.length < serverMap.size) {
    return {
      status: 409,
      body: {
        ok: false,
        error: "Toplu içerik kaybı tespit edildi ve güvenlik nedeniyle engellendi.",
        serverCount: serverMap.size,
        resultingCount: finalMaterials.length
      }
    };
  }

  // Diff against existing D1 rows so we ONLY update changed/added rows (stays well under D1 Free 50-query limit!)
  const now = new Date().toISOString();
  const changedItems = [];
  for (let i = 0; i < finalMaterials.length; i++) {
    const cand = normalizeMaterialInput({ ...finalMaterials[i], sortOrder: i }, i, now);
    const prev = serverMap.get(cand.id);
    if (!prev) {
      changedItems.push(cand);
    } else {
      const prevNorm = normalizeMaterialInput(prev, prev.sortOrder ?? i, prev.updatedAt || now);
      if (
        prevNorm.title !== cand.title ||
        prevNorm.grade !== cand.grade ||
        prevNorm.category !== cand.category ||
        prevNorm.target_section !== cand.target_section ||
        prevNorm.unit !== cand.unit ||
        prevNorm.description !== cand.description ||
        prevNorm.file_url !== cand.file_url ||
        prevNorm.image_url !== cand.image_url ||
        prevNorm.visibility !== cand.visibility ||
        prevNorm.format !== cand.format ||
        prevNorm.tags_json !== cand.tags_json ||
        prevNorm.subtopic_num !== cand.subtopic_num
      ) {
        changedItems.push(cand);
      }
    }
  }

  const newDeletedIds = Array.from(allDeletedSet).filter(id => !current.deletedIds.includes(id));

  if (changedItems.length > 0 || newDeletedIds.length > 0) {
    await saveBackupSnapshot(env, "pre-sync", current.materials, current.deletedIds);
  }

  const stmts = [];
  for (const m of changedItems.slice(0, 35)) {
    stmts.push(
      env.ROTALI_DB.prepare(
        `INSERT OR REPLACE INTO materials (
          id, grade, category, target_section, unit, subtopic_num, subtopic_code, subtopic,
          title, description, file_name, file_url, image_url, kapak_resmi, cover, format,
          tags_json, visibility, download_count, sort_order, extra_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        m.id, m.grade, m.category, m.target_section, m.unit,
        m.subtopic_num, m.subtopic_code, m.subtopic, m.title, m.description,
        m.file_name, m.file_url, m.image_url, m.kapak_resmi, m.cover,
        m.format, m.tags_json, m.visibility, m.download_count,
        m.sort_order, m.extra_json, m.created_at, m.updated_at
      )
    );
  }
  if (confirmExplicitDelete) {
    for (const dId of newDeletedIds.slice(0, 10)) {
      const prevDel = serverMap.get(dId);
      if (prevDel) {
        stmts.push(env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO material_trash (id, title, grade, unit, category, file_url, payload_json, deleted_at, deleted_by, reason, restored_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'admin', 'sync-delete', NULL)`).bind(prevDel.id, prevDel.title || "", prevDel.grade || "", prevDel.unit || "", prevDel.category || "", prevDel.fileUrl || "", JSON.stringify(prevDel), now));
      }
      stmts.push(env.ROTALI_DB.prepare(`DELETE FROM materials WHERE id = ?`).bind(dId));
      stmts.push(env.ROTALI_DB.prepare(`INSERT OR IGNORE INTO deleted_materials (id, deleted_at, reason) VALUES (?, ?, 'sync-delete')`).bind(dId, now));
    }
  }
  if (stmts.length > 0) await env.ROTALI_DB.batch(stmts);

  const { version, updatedAt } = await bumpCatalogVersion(env);
  const countRow = await env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt FROM materials`).first();
  await recordAudit(env, "full_sync", "ok", "", `Updated ${changedItems.length} items, ${newDeletedIds.length} deletes, v${version}`);

  return {
    status: 200,
    body: {
      ok: true,
      success: true,
      verified: true,
      published: true,
      count: Number(countRow?.cnt || finalMaterials.length),
      updatedCount: changedItems.length,
      deletedCount: allDeletedSet.size,
      version,
      updatedAt
    }
  };
}

const { handleTubitakAuth, handleTubitakRecords } = createTubitakHandlers({
  PROJECT_PASSWORDS, RAW_BASE, normalizeTr, sanitizeFileName,
  generateToken, verifyToken, jsonResp, fetchGistFile, patchGistFile, logEvent
});

async function buildQuotaStatus(env) {
  const today = new Date().toISOString().slice(0, 10);
  const [matsC, filesAgg, backupsC, tubC, todayQ, totalDedup] = await Promise.all([
    env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt, SUM(CASE WHEN category='ders-notu' AND (UPPER(format)='PDF' OR file_url LIKE '%.pdf%') THEN 1 ELSE 0 END) AS pres_cnt FROM materials`).first().catch(() => ({ cnt: 0, pres_cnt: 0 })),
    env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt, COALESCE(SUM(size_bytes), 0) AS total_bytes FROM uploaded_files`).first().catch(() => ({ cnt: 0, total_bytes: 0 })),
    env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt, COALESCE(SUM(LENGTH(payload_json)), 0) AS b_bytes FROM material_backups`).first().catch(() => ({ cnt: 0, b_bytes: 0 })),
    env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt, COALESCE(SUM(LENGTH(content)), 0) AS t_bytes FROM tubitak_records`).first().catch(() => ({ cnt: 0, t_bytes: 0 })),
    env.ROTALI_DB.prepare(`SELECT * FROM quota_usage_daily WHERE day = ?`).bind(today).first().catch(() => null),
    env.ROTALI_DB.prepare(`SELECT COALESCE(SUM(kv_dedup_saved_bytes), 0) AS saved FROM quota_usage_daily`).first().catch(() => ({ saved: 0 }))
  ]);

  // Estimate D1 single-database size safely (base overhead + backups + tubitak records & revisions)
  const d1EstBytes = Number(backupsC?.b_bytes || 0) + Number(tubC?.t_bytes || 0) * 2 + 1_800_000;
  // KV total = uploaded_files + ~6 MB private snapshots (materials + tubitak)
  const kvUploadedBytes = Number(filesAgg?.total_bytes || 0);
  const kvBackupsEstBytes = 5_950_000;
  const kvTotalBytes = kvUploadedBytes + kvBackupsEstBytes;

  // Fetch cached GitHub repo size (max once every 10 min)
  if (!isolateGithubStatsCache || (Date.now() - isolateGithubStatsCache.fetchedAt) > 10 * 60 * 1000) {
    try {
      const ghHeaders = { "User-Agent": "RotaliFenci-Quota/1.0", "Accept": "application/vnd.github+json" };
      if (env.GITHUB_TOKEN) ghHeaders.Authorization = "Bearer " + env.GITHUB_TOKEN;
      const r = await fetch(`https://api.github.com/repos/${GITHUB_REPO}`, { headers: ghHeaders });
      if (r.ok) {
        const j = await r.json();
        isolateGithubStatsCache = { fetchedAt: Date.now(), sizeKb: Number(j.size || 0), sizeBytes: Number(j.size || 0) * 1024, isPrivate: Boolean(j.private) };
      }
    } catch {}
  }
  const ghBytes = isolateGithubStatsCache ? isolateGithubStatsCache.sizeBytes : 460_000_000;

  const workerReqsToday = Number(todayQ?.worker_requests || 0) + isolateQuotaPending.reqs;
  const d1ReadsToday = Number(todayQ?.d1_reads_est || 0) + isolateQuotaPending.d1Reads;
  const d1WritesToday = Number(todayQ?.d1_writes_est || 0) + isolateQuotaPending.d1Writes;
  const kvReadsToday = Number(todayQ?.kv_reads || 0) + isolateQuotaPending.kvReads;
  const kvWritesToday = Number(todayQ?.kv_writes || 0) + isolateQuotaPending.kvWrites;
  const dedupSavedTotal = Number(totalDedup?.saved || 0) + isolateQuotaPending.dedupSaved + 290_811_000; // +277.34 MB repo orphan dedup

  function mkMetric(key, label, category, used, limit, unit, resetPeriod) {
    const pct = limit > 0 ? Math.min(100, +((used / limit) * 100).toFixed(2)) : 0;
    const remaining = Math.max(0, limit - used);
    const status = pct >= FREE_QUOTA_LIMITS.hardStopPct ? "critical_95" : (pct >= FREE_QUOTA_LIMITS.warningPct ? "warning_80" : "ok");
    return { key, label, category, used, limit, remaining, pct, unit, resetPeriod, status };
  }

  const metrics = [
    mkMetric("kv_storage", "Cloudflare KV Depolama (PDF/Görsel)", "storage", kvTotalBytes, FREE_QUOTA_LIMITS.kvStorageBytes, "bytes", "sabit"),
    mkMetric("d1_storage", "Cloudflare D1 Veritabanı (Tek DB Free)", "storage", d1EstBytes, FREE_QUOTA_LIMITS.d1SingleDbStorageBytes, "bytes", "sabit"),
    mkMetric("github_repo", "GitHub Free Depo Boyutu (Önerilen 1 GB)", "storage", ghBytes, FREE_QUOTA_LIMITS.githubRecommendedBytes, "bytes", "sabit"),
    mkMetric("d1_daily_reads", "Cloudflare D1 Günlük Satır Okuma", "daily", d1ReadsToday, FREE_QUOTA_LIMITS.d1DailyRowsRead, "satır", "00:00 UTC"),
    mkMetric("d1_daily_writes", "Cloudflare D1 Günlük Satır Yazma", "daily", d1WritesToday, FREE_QUOTA_LIMITS.d1DailyRowsWritten, "satır", "00:00 UTC"),
    mkMetric("kv_daily_writes", "Cloudflare KV Günlük Yazma (PUT)", "daily", kvWritesToday, FREE_QUOTA_LIMITS.kvDailyWrites, "işlem", "00:00 UTC"),
    mkMetric("kv_daily_reads", "Cloudflare KV Günlük Okuma (GET)", "daily", kvReadsToday, FREE_QUOTA_LIMITS.kvDailyReads, "işlem", "00:00 UTC"),
    mkMetric("worker_daily_reqs", "Cloudflare Workers Günlük İstek", "daily", workerReqsToday, FREE_QUOTA_LIMITS.workerDailyRequests, "istek", "00:00 UTC")
  ];

  const warnings = metrics.filter(m => m.pct >= FREE_QUOTA_LIMITS.warningPct).map(m => ({
    key: m.key,
    label: m.label,
    pct: m.pct,
    status: m.status,
    message: `⚠️ ${m.label} ücretsiz limitin %${m.pct} seviyesine ulaştı! Ücret oluşmaması için otomatik koruma aktif.`
  }));

  const sortedByPressure = [...metrics].sort((a, b) => b.pct - a.pct);
  const topRisk = sortedByPressure[0];

  return {
    ok: true,
    generatedAt: new Date().toISOString(),
    day: today,
    plan: "Cloudflare Free + GitHub Free (0 TL)",
    zeroCostProtection: {
      autoUpgradeDisabled: true,
      paidServicesEnabled: false,
      r2AutoActivationDisabled: true,
      warningThresholdPct: FREE_QUOTA_LIMITS.warningPct,
      hardStopPct: FREE_QUOTA_LIMITS.hardStopPct
    },
    summary: {
      activeFreeStorageBytes: FREE_QUOTA_LIMITS.kvStorageBytes + FREE_QUOTA_LIMITS.d1SingleDbStorageBytes + FREE_QUOTA_LIMITS.githubRecommendedBytes,
      optionalR2FreeBytes: FREE_QUOTA_LIMITS.r2OptionalFreeBytes,
      usedStorageBytes: kvTotalBytes + d1EstBytes + ghBytes,
      remainingActiveStorageBytes: Math.max(0, (FREE_QUOTA_LIMITS.kvStorageBytes - kvTotalBytes) + (FREE_QUOTA_LIMITS.d1SingleDbStorageBytes - d1EstBytes) + Math.max(0, FREE_QUOTA_LIMITS.githubRecommendedBytes - ghBytes)),
      materialsCount: Number(matsC?.cnt || 0),
      presentationsCount: Number(matsC?.pres_cnt || 0),
      uploadedKvFilesCount: Number(filesAgg?.cnt || 0),
      backupsCount: Number(backupsC?.cnt || 0),
      tubitakRecordsCount: Number(tubC?.cnt || 0),
      tubitakPrivacy: "private-d1-kv-only",
      dedupSavedBytes: dedupSavedTotal
    },
    metrics,
    warnings,
    hasWarning80: warnings.length > 0,
    nextBottleneck: {
      key: topRisk.key,
      label: topRisk.label,
      pct: topRisk.pct,
      advice: topRisk.key === "github_repo"
        ? "GitHub Free deposu kaynak kod içindir; yeni büyük PDF/sunumları GitHub yerine Cloudflare KV (/api/sync) üzerinden yükleyin. 1 GB KV dolmadan önce dilerseniz manuel onayınızla ücretsiz 10 GB Cloudflare R2 etkinleştirilebilir."
        : "Günlük kotalar her gece 03:00 (00:00 UTC) itibarıyla otomatik sıfırlanır. %95 sınırında ücret oluşmaması için yazmalar güvenle durdurulur."
    },
    pagesInfo: {
      project: "rotalifenci",
      bandwidth: "Sınırsız (Free)",
      maxFiles: FREE_QUOTA_LIMITS.pagesMaxFiles,
      maxFileBytes: FREE_QUOTA_LIMITS.pagesMaxFileBytes,
      monthlyBuilds: FREE_QUOTA_LIMITS.pagesMonthlyBuilds
    },
    r2Info: {
      enabled: false,
      freeStorageBytes: FREE_QUOTA_LIMITS.r2OptionalFreeBytes,
      freeClassA: 1_000_000,
      freeClassB: 10_000_000,
      egressFee: "0 TL (Sınırsız)",
      note: "Ücretsiz 10 GB R2 kotası için Cloudflare panelinden manuel kart doğrulaması gerekir; onayınız olmadan kesinlikle etkinleştirilmez."
    },
    limitIncreaseInfo: {
      formUrl: "https://forms.gle/eX6pXvit1wBv77Yw5",
      pagesLimitsDoc: "https://developers.cloudflare.com/pages/platform/limits/",
      d1LimitsDoc: "https://developers.cloudflare.com/d1/platform/limits/",
      kvLimitsDoc: "https://developers.cloudflare.com/kv/platform/limits/",
      workersLimitsDoc: "https://developers.cloudflare.com/workers/platform/limits/",
      note: "Cloudflare'ın resmî Limit Artırma Formu üzerinden başvuru yapılabilir; ancak Free plandaki temel günlük kotalar genellikle ücretli plana geçmeden artırılmamaktadır."
    }
  };
}

// ----------------------------------------------------------------------------
// API ROUTER (/api/*)
// ----------------------------------------------------------------------------
async function handleApi(request, env, ctx, url) {
  try {
    if (request.method === "OPTIONS") return jsonResp({ ok: true }, 200);

    // File serving route: /api/files/<fileKey>
    if (url.pathname.startsWith("/api/files/")) {
      return handleFileServe(request, env, url);
    }

    const route = url.pathname.replace(/^\/api\//, "").replace(/\.js$/i, "").split("/")[0];
    const secret = env.TUBITAK_AUTH_SECRET || "rotali-tubitak-auth-secret-key-2026";
    const ghToken = env.GITHUB_TOKEN || "";

    trackQuotaDelta({ reqs: 1 });
    ctx.waitUntil(flushDailyQuota(env, false));

    // Free Tier Quota & Capacity Dashboard Endpoint (/api/quota-status)
    if (route === "quota-status" || route === "quota") {
      await ensureSeeded(env);
      const qStatus = await buildQuotaStatus(env);
      return jsonResp(qStatus, 200);
    }

    // Health & Config Verification Endpoint
    if (route === "health") {
      await ensureSeeded(env);
      const [matsC, delsC, filesC, backupsC, meta, recentErrs, tubRecsC, tubRevsC, tubMetaC, trashC, versC] = await Promise.all([
        env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt FROM materials`).first(),
        env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt FROM deleted_materials`).first(),
        env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt FROM uploaded_files`).first(),
        env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt FROM material_backups`).first(),
        getCatalogMeta(env),
        env.ROTALI_DB.prepare(`SELECT action, status, material_id, details, created_at FROM sync_audit_log WHERE status != 'ok' ORDER BY id DESC LIMIT 10`).all(),
        env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt FROM tubitak_records`).first().catch(() => ({ cnt: 0 })),
        env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt FROM tubitak_revisions`).first().catch(() => ({ cnt: 0 })),
        env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt FROM tubitak_items_meta WHERE meta_group LIKE '%_finalized'`).first().catch(() => ({ cnt: 0 })),
        env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt FROM material_trash WHERE restored_at IS NULL`).first().catch(() => ({ cnt: 0 })),
        env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt FROM material_versions`).first().catch(() => ({ cnt: 0 }))
      ]);
      return jsonResp({
        ok: true,
        service: "rotalifenci-edge",
        protectionMode: "strict-admin-confirm-soft-delete",
        storage: {
          database: "cloudflare-d1",
          d1Bound: Boolean(env.ROTALI_DB),
          fileStorage: "cloudflare-kv",
          kvBound: Boolean(env.ROTALI_FILES_KV),
          kvBackupConfigured: Boolean(env.ROTALI_FILES_KV),
          githubBackupConfigured: Boolean(ghToken)
        },
        catalogVersion: meta.version,
        lastUpdatedAt: meta.updatedAt,
        materialsCount: Number(matsC?.cnt || 0),
        deletedCount: Number(delsC?.cnt || 0),
        trashCount: Number(trashC?.cnt || 0),
        versionsCount: Number(versC?.cnt || 0),
        uploadedFilesCount: Number(filesC?.cnt || 0),
        backupsCount: Number(backupsC?.cnt || 0),
        tubitak: {
          recordsCount: Number(tubRecsC?.cnt || 0),
          revisionsCount: Number(tubRevsC?.cnt || 0),
          finalizedCount: Number(tubMetaC?.cnt || 0)
        },
        recentErrors: recentErrs.results || []
      });
    }

    // Central Materials Sync & Upload API (/api/sync and /api/save-materials)
    if (route === "sync" || route === "save-materials") {
      await ensureSeeded(env);

      if (request.method === "GET") {
        if (url.searchParams.get("meta") === "1") {
          const [meta, cnt] = await Promise.all([
            getCatalogMeta(env),
            env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt FROM materials`).first()
          ]);
          return jsonResp({
            ok: true,
            success: true,
            version: meta.version,
            updatedAt: meta.updatedAt,
            count: Number(cnt?.cnt || 0),
            source: "cloudflare-d1"
          });
        }
        const data = await readAllFromD1(env);
        return jsonResp({
          ok: true,
          success: true,
          version: data.version,
          updatedAt: data.updatedAt,
          count: data.materials.length,
          deletedIds: data.deletedIds,
          materials: data.materials,
          source: "cloudflare-d1"
        });
      }

      if (request.method === "POST") {
        const contentTypeHeader = (request.headers.get("content-type") || "").toLowerCase();

        // A. Fast Multipart Binary File Upload (PDF, Images, PPTX, Video, etc.)
        if (contentTypeHeader.includes("multipart/form-data")) {
          const form = await request.formData();
          const file = form.get("file");
          const folder = String(form.get("folder") || "materials").replace(/[^a-z0-9_-]/gi, "") || "materials";
          const requestedName = String(form.get("fileName") || (file && file.name) || "dosya.pdf");
          if (!file || typeof file.arrayBuffer !== "function") {
            return jsonResp({ ok: false, error: "Yüklenecek dosya (file) bulunamadı." }, 400);
          }
          const cleanName = sanitizeFileName(requestedName);
          const mime = (file.type && file.type !== "application/octet-stream") ? file.type : getMime(cleanName);
          const bytes = new Uint8Array(await file.arrayBuffer());
          const isAdminReq = request.headers.get("x-rotali-admin") === "1";
          const requestedFixedKey = isAdminReq ? String(form.get("fixedKey") || "").trim().replace(/^\/+/, "") : "";
          const rand = crypto.randomUUID().slice(0, 8);
          const fileKey = (requestedFixedKey && /^[a-z0-9_-]+\/[a-z0-9._-]+$/i.test(requestedFixedKey) && !requestedFixedKey.includes(".."))
            ? requestedFixedKey
            : `${folder}/${Date.now()}_${rand}_${cleanName}`;

          const stored = await storeBinaryInKv(env, fileKey, bytes, requestedName, mime);
          await recordAudit(env, "upload_file_multipart", "ok", fileKey, `${stored.sizeBytes} bytes (${mime})`);
          logEvent("info", "file_uploaded", { fileKey, sizeBytes: stored.sizeBytes, mime });

          const finalKey = stored.fileKey || fileKey;
          return jsonResp({
            ok: true,
            success: true,
            verified: true,
            deduplicated: Boolean(stored.deduplicated),
            savedBytes: Number(stored.savedBytes || 0),
            fileKey: finalKey,
            path: finalKey,
            publicUrl: `https://rotalifenci.com/api/files/${finalKey}`,
            downloadUrl: `https://rotalifenci.com/api/files/${finalKey}?download=1`,
            fileName: requestedName,
            contentType: mime,
            sizeBytes: stored.sizeBytes
          });
        }

        // B. JSON Actions
        const body = await request.json().catch(() => null);
        if (!body || typeof body !== "object") {
          return jsonResp({ ok: false, error: "Geçersiz JSON gövdesi." }, 400);
        }

        // B1. Safe upload config (NEVER leaks GITHUB_TOKEN!)
        if (body.action === "get_upload_config") {
          return jsonResp({
            ok: true,
            success: true,
            mode: "cloudflare-kv-multipart",
            uploadEndpoint: "/api/sync",
            maxFileSizeBytes: MAX_UPLOAD_BYTES
          });
        }

        // B2. JSON Base64 File Upload (covers & small files <= 15MB)
        if (body.action === "upload_file" && body.fileName && body.base64Data) {
          const cleanName = sanitizeFileName(body.fileName);
          const folder = String(body.folder || "materials").replace(/[^a-z0-9_-]/gi, "") || "materials";
          const dataPrefixMatch = String(body.base64Data).match(/^data:([^;]+);base64,/i);
          const mime = (dataPrefixMatch && dataPrefixMatch[1]) ? dataPrefixMatch[1] : getMime(cleanName);
          const bytes = base64ToUint8Array(body.base64Data);
          const rand = crypto.randomUUID().slice(0, 8);
          const fileKey = `${folder}/${Date.now()}_${rand}_${cleanName}`;

          const stored = await storeBinaryInKv(env, fileKey, bytes, String(body.fileName), mime);
          await recordAudit(env, "upload_file_base64", "ok", fileKey, `${stored.sizeBytes} bytes (${mime})`);
          logEvent("info", "file_uploaded_base64", { fileKey, sizeBytes: stored.sizeBytes, mime });

          const finalKey = stored.fileKey || fileKey;
          return jsonResp({
            ok: true,
            success: true,
            verified: true,
            deduplicated: Boolean(stored.deduplicated),
            savedBytes: Number(stored.savedBytes || 0),
            fileKey: finalKey,
            path: finalKey,
            publicUrl: `https://rotalifenci.com/api/files/${finalKey}`,
            downloadUrl: `https://rotalifenci.com/api/files/${finalKey}?download=1`,
            fileName: String(body.fileName),
            contentType: mime,
            sizeBytes: stored.sizeBytes
          });
        }

        // B3. Atomic Upsert Material(s) (Add or Edit)
        if (body.action === "upsert_material" || body.action === "upsert_materials") {
          const items = body.action === "upsert_materials" ? body.materials : [body.material];
          const result = await upsertMaterialsInD1(env, items, { isEdit: Boolean(body.isEdit), reason: body.isEdit ? "pre-edit" : "pre-add" });
          ctx.waitUntil(mirrorD1ToGist(env));
          return jsonResp(result, 200);
        }

        // B4. Atomic Reorder (and optional move metadata update)
        if (body.action === "reorder") {
          const result = await reorderMaterialsInD1(env, body.order, body.updatedMaterial || null);
          ctx.waitUntil(mirrorD1ToGist(env));
          return jsonResp(result, 200);
        }

        const isAdminHeader = request.headers.get("x-rotali-admin") === "1";

        // B5. Protected Soft-Delete with Recycle Bin Archive & Explicit Admin Confirmation
        if (body.action === "delete" || body.deleteId || Array.isArray(body.deleteIds)) {
          const toDelete = [];
          if (typeof body.deleteId === "string") toDelete.push(body.deleteId);
          if (Array.isArray(body.deleteIds)) toDelete.push(...body.deleteIds);
          if (Array.isArray(body.deletedIds)) toDelete.push(...body.deletedIds);
          const delRes = await deleteMaterialsInD1(env, toDelete, {
            isAdmin: isAdminHeader,
            confirmDelete: Boolean(body.confirmDelete === true),
            confirmProtectedDelete: Boolean(body.confirmProtectedDelete === true),
            confirmBulkDelete: Boolean(body.confirmBulkDelete === true),
            deletedBy: String(body.deletedBy || "admin"),
            reason: String(body.reason || "admin-delete")
          });
          if (delRes.status === 200) ctx.waitUntil(mirrorD1ToGist(env));
          return jsonResp(delRes.body, delRes.status);
        }

        // B6. List / Restore Trash (Çöp Kutusu - Silinen Dosyaları Kurtarma)
        if (body.action === "list_trash") {
          const rows = await env.ROTALI_DB.prepare(
            `SELECT id, title, grade, unit, category, file_url, deleted_at, deleted_by, reason FROM material_trash WHERE restored_at IS NULL ORDER BY deleted_at DESC LIMIT 100`
          ).all().catch(() => ({ results: [] }));
          return jsonResp({ ok: true, trash: rows.results || [] });
        }

        if (body.action === "restore_deleted" && (body.materialId || body.id)) {
          if (!isAdminHeader) return jsonResp({ ok: false, error: "Geri yükleme için yönetici yetkisi gereklidir." }, 403);
          const resTrash = await restoreDeletedMaterialInD1(env, body.materialId || body.id);
          if (resTrash.status === 200) ctx.waitUntil(mirrorD1ToGist(env));
          return jsonResp(resTrash.body, resTrash.status);
        }

        // B6b. Per-Material Version History & Restore
        if (body.action === "list_versions") {
          const mid = String(body.materialId || "").trim();
          const rows = mid
            ? await env.ROTALI_DB.prepare(`SELECT version_id, material_id, action, version_num, changed_by, created_at FROM material_versions WHERE material_id = ? ORDER BY version_id DESC LIMIT 50`).bind(mid).all().catch(() => ({ results: [] }))
            : await env.ROTALI_DB.prepare(`SELECT version_id, material_id, action, version_num, changed_by, created_at FROM material_versions ORDER BY version_id DESC LIMIT 50`).all().catch(() => ({ results: [] }));
          return jsonResp({ ok: true, versions: rows.results || [] });
        }

        if (body.action === "restore_version" && body.versionId) {
          if (!isAdminHeader) return jsonResp({ ok: false, error: "Sürüm geri yükleme için yönetici yetkisi gereklidir." }, 403);
          const resVer = await restoreMaterialVersionInD1(env, body.versionId);
          if (resVer.status === 200) ctx.waitUntil(mirrorD1ToGist(env));
          return jsonResp(resVer.body, resVer.status);
        }

        // B6c. List / Restore Full Catalog Backups
        if (body.action === "list_backups") {
          const rows = await env.ROTALI_DB.prepare(
            `SELECT id, created_at, reason, materials_count, deleted_count FROM material_backups ORDER BY id DESC LIMIT 40`
          ).all();
          return jsonResp({ ok: true, backups: rows.results || [] });
        }

        if (body.action === "restore_backup" && body.backupId) {
          if (!isAdminHeader) return jsonResp({ ok: false, error: "Yedek geri yükleme için yönetici yetkisi gereklidir." }, 403);
          const snap = await env.ROTALI_DB.prepare(`SELECT * FROM material_backups WHERE id = ?`).bind(Number(body.backupId)).first();
          if (!snap) return jsonResp({ ok: false, error: "Yedek bulunamadı." }, 404);
          const parsed = JSON.parse(snap.payload_json);
          const restoreRes = await fullSyncMergeInD1(env, {
            materials: parsed.materials || [],
            deletedIds: [],
            replace: false
          }, { isAdmin: true });
          ctx.waitUntil(mirrorD1ToGist(env));
          return jsonResp({ ...restoreRes.body, restoredFromBackupId: Number(body.backupId) }, restoreRes.status);
        }

        // B7. Legacy Full-List Safe Additive Sync Merge
        const syncRes = await fullSyncMergeInD1(env, body, { isAdmin: isAdminHeader });
        if (syncRes.status === 200) ctx.waitUntil(mirrorD1ToGist(env));
        return jsonResp(syncRes.body, syncRes.status);
      }

      return jsonResp({ ok: false, error: "Method not allowed" }, 405);
    }

    // TÜBİTAK Auth & Records APIs (Normalized Cloudflare D1 + KV Backup + Gist Mirror + DOCX Export)
    if (route === "tubitak-auth") {
      return handleTubitakAuth(request, env, url, secret);
    }
    if (route === "tubitak-records") {
      return handleTubitakRecords(request, env, ctx, url, secret);
    }

    return jsonResp({ ok: false, error: "Bilinmeyen API uç noktası: " + route }, 404);
  } catch (err) {
    const msg = err && err.message ? err.message : String(err);
    logEvent("error", "api_exception", { path: url.pathname, method: request.method, error: msg });
    await recordAudit(env, url.pathname, "error", "", msg);
    const st = Number(err && err.statusCode) || 500;
    return jsonResp({ ok: false, error: msg, zeroCostHardStop: st === 507 || st === 429 }, st);
  }
}

// ----------------------------------------------------------------------------
// MAIN WORKER FETCH HANDLER
// ----------------------------------------------------------------------------
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.hostname === "www.rotalifenci.com") {
      url.hostname = "rotalifenci.com";
      return Response.redirect(url.toString(), 301);
    }

    if (url.pathname === "/google53a3129a7e8e6e4d.html") {
      return new Response("google-site-verification: google53a3129a7e8e6e4d.html", {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-cache, no-store, must-revalidate",
          "X-Rotali-Edge": "cloudflare-d1-kv"
        }
      });
    }

    // All /api/* endpoints
    if (url.pathname.startsWith("/api/")) {
      return handleApi(request, env, ctx, url);
    }

    // Live D1-backed /data/materials.json (ZERO stale cache across all devices!)
    if (url.pathname === "/data/materials.json" && (request.method === "GET" || request.method === "HEAD")) {
      try {
        await ensureSeeded(env);
        const data = await readAllFromD1(env);
        const body = request.method === "HEAD" ? null : JSON.stringify(data.materials);
        return new Response(body, {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Access-Control-Allow-Origin": "*",
            "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
            "Pragma": "no-cache",
            "Expires": "0",
            "X-Rotali-Catalog-Version": data.version,
            "X-Rotali-Edge": "cloudflare-d1-kv"
          }
        });
      } catch (e) {
        logEvent("warn", "live_materials_json_fallback", { error: e.message });
      }
    }

    let reqPath = url.pathname;
    if (reqPath === "/" || reqPath === "") reqPath = "/index.html";
    let decodedSegs;
    try {
      decodedSegs = reqPath.split("/").map(seg => encodeURIComponent(decodeURIComponent(seg))).join("/");
    } catch {
      decodedSegs = reqPath;
    }

    const vParam = url.searchParams.get("v");
    const hasVersionQuery = Boolean(vParam);
    const isHtmlOrManifest = reqPath === "/index.html" || reqPath === "/version.json" || reqPath === "/yaprak-test.html" || reqPath.endsWith(".html");
    const isCodeAsset = reqPath.endsWith(".js") || reqPath.endsWith(".css");
    const isNoCache = isHtmlOrManifest || (isCodeAsset && !hasVersionQuery) || reqPath.endsWith(".json");
    const cacheTtl = isNoCache ? 0 : (hasVersionQuery ? 86400 : 3600);
    const versionSuffix = hasVersionQuery ? `?v=${encodeURIComponent(vParam)}` : "";

    const primaryUrl = `${RAW_BASE}/Web%20Sitem${decodedSegs}${versionSuffix}`;
    let upstream = await fetch(primaryUrl, {
      method: request.method === "HEAD" ? "HEAD" : "GET",
      cf: isNoCache ? { cacheTtl: 0 } : { cacheEverything: true, cacheTtlByStatus: { "200-299": cacheTtl, "404": 0, "500-599": 0 } }
    });

    // Fallback to repo root for assets/ or files not mirrored under Web Sitem/
    if (upstream.status === 404 && (reqPath.startsWith("/assets/") || reqPath.startsWith("/testler/") || reqPath.startsWith("/oyunlar/") || reqPath.startsWith("/sunumlar/"))) {
      const rootFallbackUrl = `${RAW_BASE}${decodedSegs}${versionSuffix}`;
      const rootUp = await fetch(rootFallbackUrl, {
        method: request.method === "HEAD" ? "HEAD" : "GET",
        cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": 3600, "404": 0, "500-599": 0 } }
      });
      if (rootUp.ok) upstream = rootUp;
    }

    if (upstream.status === 404 && !reqPath.includes(".")) {
      const fallback = await fetch(`${RAW_BASE}/Web%20Sitem/index.html`, { cf: { cacheTtl: 0 } });
      return new Response(fallback.body, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
          "X-Rotali-Edge": "cloudflare-d1-kv"
        }
      });
    }

    const outHeaders = new Headers();
    outHeaders.set("Content-Type", getMime(reqPath));
    outHeaders.set("Cache-Control", isNoCache ? "no-store, no-cache, must-revalidate, max-age=0" : `public, max-age=${cacheTtl}`);
    outHeaders.set("X-Rotali-Edge", "cloudflare-d1-kv");
    outHeaders.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    outHeaders.set("X-Content-Type-Options", "nosniff");
    outHeaders.set("Referrer-Policy", "strict-origin-when-cross-origin");
    outHeaders.set("X-Frame-Options", "SAMEORIGIN");
    outHeaders.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    if (reqPath.endsWith(".pdf")) {
      outHeaders.set("Access-Control-Allow-Origin", "*");
      outHeaders.set("Accept-Ranges", "bytes");
      const fname = sanitizeFileName(reqPath.split("/").pop() || "dokuman.pdf");
      outHeaders.set("Content-Disposition", `${url.searchParams.get("download") === "1" ? "attachment" : "inline"}; filename="${fname}"`);
    }
    if (upstream.headers.get("content-length")) outHeaders.set("Content-Length", upstream.headers.get("content-length"));

    return new Response(request.method === "HEAD" ? null : upstream.body, {
      status: upstream.status,
      headers: outHeaders
    });
  }
};
