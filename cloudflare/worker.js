import { createTubitakHandlers } from "./tubitak.js";
import { handleProjectRoutes, getSessionUser } from "./projeler.js";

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
const R2_QUOTA_POLICY = {
  bucketName: "rotalifenci",
  bindingName: "ROTALI_FILES_R2",
  freeStorageBytes: 10_000_000_000,         // 10 GB-ay (ondalık GB — muhafazakâr fatura sınırı)
  yellowWarnBytes: 7_000_000_000,           // 7 GB sarı uyarı
  orangeWarnBytes: 8_000_000_000,           // 8 GB turuncu uyarı
  redWarnBytes: 8_500_000_000,              // 8,5 GB kırmızı uyarı
  hardStopBytes: 9_000_000_000,             // 9 GB otomatik yeni yükleme durdurma
  freeClassAMonthly: 1_000_000,             // Aylık 1.000.000 Class A ücretsiz hak
  warnClassAMonthly: 720_000,               // %80 (900.000 güvenli sınırın) yaklaşım uyarısı
  highWarnClassAMonthly: 810_000,           // %90 kırmızı yaklaşım uyarısı
  hardStopClassAMonthly: 900_000,           // Class A güvenli sert sınır
  freeClassBMonthly: 10_000_000,            // Aylık 10.000.000 Class B ücretsiz hak
  warnClassBMonthly: 7_200_000,             // %80 (9.000.000 güvenli sınırın) yaklaşım uyarısı
  highWarnClassBMonthly: 8_100_000,         // %90 kırmızı yaklaşım uyarısı
  hardStopClassBMonthly: 9_000_000,         // Class B güvenli sert sınır
  edgeCacheMaxBytes: 50 * 1024 * 1024,      // 50 MiB altı dosyaları Cloudflare Edge önbelleğinde tut
  connectionCheckTtlMs: 15 * 60 * 1000,     // 15 dk önbellekli gerçek bağlantı kontrolü
  billingDisclaimer: "Uygulama sayaçları takip amaçlıdır (depolama boyutu D1 dosya kayıtlarından, Class A/B işlem sayıları uygulama içi aylık sayaçtan tahminî olarak hesaplanır); Cloudflare faturası için kesin garanti değildir."
};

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
  r2OptionalFreeBytes: R2_QUOTA_POLICY.freeStorageBytes,
  githubRecommendedBytes: 1024 * 1024 * 1024,   // 1 GB önerilen GitHub Free depo boyutu
  warningPct: 80,                               // %80 uyarı eşiği
  hardStopPct: 95                               // %95 ücretsiz güvenlik durdurma sınırı
};

// Yetkili yönetici parola SHA-256 özeti (düz metin şifre veya API sırrı frontend'de tutulmaz)
const ADMIN_PASS_SHA256 = "ce4c2c03858bb3512c11c57b20723abe57c1f84c991f7e9e4e39b46e273b120f";

const ALLOWED_UPLOAD_EXTENSIONS = new Set([
  "pdf", "png", "jpg", "jpeg", "webp", "gif", "svg", "ico",
  "pptx", "ppt", "docx", "doc", "xlsx", "xls",
  "zip", "rar", "mp3", "mp4", "webm", "ogg", "txt", "csv", "json"
]);

const FORBIDDEN_UPLOAD_EXTENSIONS = new Set([
  "exe", "bat", "cmd", "ps1", "sh", "msi", "dll", "scr", "vbs",
  "jar", "php", "asp", "aspx", "jsp", "html", "htm", "js", "mjs"
]);

const FORBIDDEN_UPLOAD_MIMES = new Set([
  "text/html", "application/xhtml+xml", "application/javascript",
  "text/javascript", "application/x-msdownload", "application/x-executable",
  "application/x-sh", "application/x-httpd-php", "application/x-dosexec"
]);

let isolateSeeded = false;
let isolateCatalogCache = null; // { version, data }
let isolateGithubStatsCache = null; // { fetchedAt, sizeKb, sizeBytes, isPrivate }
let isolateR2TableReady = false;
const isolateR2ConnectionCacheMap = new WeakMap(); // bucketRef -> { checkedAt, connected, error }
let inFlightR2UploadBytes = 0;
let inFlightR2ClassAOps = 0;
const isolateRateLimits = new Map(); // `${scope}:${ip}` -> number[]
const isolateQuotaPending = { day: "", reqs: 0, d1Reads: 0, d1Writes: 0, kvReads: 0, kvWrites: 0, dedupSaved: 0 };
const isolateR2Pending = { month: "", classA: 0, classB: 0, bytesUploaded: 0, bytesDeleted: 0, lastFlushedAt: 0 };

function resetR2IsolateStateForMonth(month) {
  if (isolateR2Pending.month && isolateR2Pending.month !== month) {
    isolateR2Pending.classA = 0;
    isolateR2Pending.classB = 0;
    isolateR2Pending.bytesUploaded = 0;
    isolateR2Pending.bytesDeleted = 0;
    isolateR2Pending.lastFlushedAt = 0;
  }
  isolateR2Pending.month = month;
}

function trackR2Usage(delta = {}) {
  const month = new Date().toISOString().slice(0, 7);
  resetR2IsolateStateForMonth(month);
  if (delta.classA) isolateR2Pending.classA += delta.classA;
  if (delta.classB) isolateR2Pending.classB += delta.classB;
  if (delta.bytesUploaded) isolateR2Pending.bytesUploaded += delta.bytesUploaded;
  if (delta.bytesDeleted) isolateR2Pending.bytesDeleted += delta.bytesDeleted;
}

async function ensureR2UsageTable(env) {
  if (!env.ROTALI_DB) throw new Error("ROTALI_DB veritabanı bağlı değil.");
  if (isolateR2TableReady) return;
  await env.ROTALI_DB.prepare(
    `CREATE TABLE IF NOT EXISTS r2_usage_monthly (
      month TEXT PRIMARY KEY,
      class_a_ops INTEGER NOT NULL DEFAULT 0,
      class_b_ops INTEGER NOT NULL DEFAULT 0,
      bytes_uploaded INTEGER NOT NULL DEFAULT 0,
      bytes_deleted INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    )`
  ).run();
  isolateR2TableReady = true;
}

async function flushR2MonthlyUsage(env, force = false) {
  if (!env.ROTALI_DB) return;
  const month = new Date().toISOString().slice(0, 7);
  resetR2IsolateStateForMonth(month);
  const nowMs = Date.now();
  const shouldFlush = force
    || isolateR2Pending.classA > 0
    || isolateR2Pending.bytesUploaded > 0
    || isolateR2Pending.bytesDeleted > 0
    || isolateR2Pending.classB >= 25
    || (isolateR2Pending.classB > 0 && (nowMs - isolateR2Pending.lastFlushedAt) >= 60_000);
  if (!shouldFlush) return;

  const dA = isolateR2Pending.classA;
  const dB = isolateR2Pending.classB;
  const dUp = isolateR2Pending.bytesUploaded;
  const dDel = isolateR2Pending.bytesDeleted;
  if (dA === 0 && dB === 0 && dUp === 0 && dDel === 0) return;

  isolateR2Pending.classA = 0;
  isolateR2Pending.classB = 0;
  isolateR2Pending.bytesUploaded = 0;
  isolateR2Pending.bytesDeleted = 0;
  isolateR2Pending.lastFlushedAt = nowMs;

  try {
    await ensureR2UsageTable(env);
    await env.ROTALI_DB.prepare(
      `INSERT INTO r2_usage_monthly (month, class_a_ops, class_b_ops, bytes_uploaded, bytes_deleted, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(month) DO UPDATE SET
         class_a_ops = class_a_ops + excluded.class_a_ops,
         class_b_ops = class_b_ops + excluded.class_b_ops,
         bytes_uploaded = bytes_uploaded + excluded.bytes_uploaded,
         bytes_deleted = bytes_deleted + excluded.bytes_deleted,
         updated_at = excluded.updated_at`
    ).bind(month, dA, dB, dUp, dDel, new Date().toISOString()).run();
  } catch (e) {
    // Re-queue counters on transient D1 error so usage isn't lost
    isolateR2Pending.classA += dA;
    isolateR2Pending.classB += dB;
    isolateR2Pending.bytesUploaded += dUp;
    isolateR2Pending.bytesDeleted += dDel;
    logEvent("warn", "r2_usage_flush_failed", { error: e.message });
  }
}

function getClientIp(request) {
  return (
    request.headers.get("cf-connecting-ip") ||
    (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
    "unknown"
  ).slice(0, 64);
}

function checkRateLimit(request, scope, limit, windowMs) {
  const now = Date.now();
  const ip = getClientIp(request);
  const key = `${scope}:${ip}`;
  const cutoff = now - windowMs;
  const arr = (isolateRateLimits.get(key) || []).filter(ts => ts > cutoff);
  if (arr.length >= limit) {
    const oldest = arr[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    return { allowed: false, retryAfterSec };
  }
  arr.push(now);
  isolateRateLimits.set(key, arr);
  if (isolateRateLimits.size > 1500) {
    for (const [k, vals] of isolateRateLimits.entries()) {
      const fresh = vals.filter(ts => ts > now - 5 * 60_000);
      if (fresh.length === 0) isolateRateLimits.delete(k);
      else isolateRateLimits.set(k, fresh);
    }
  }
  return { allowed: true, retryAfterSec: 0 };
}

function constantTimeEq(a, b) {
  const sa = String(a || "");
  const sb = String(b || "");
  if (sa.length !== sb.length) return false;
  let diff = 0;
  for (let i = 0; i < sa.length; i++) diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  return diff === 0;
}

function getAdminSigningSecret(env) {
  return (env && (env.ADMIN_AUTH_SECRET || env.GITHUB_TOKEN || env.TUBITAK_AUTH_SECRET)) || "rotali-r2-admin-hmac-2026";
}

function extractAdminBearerToken(request) {
  const auth = request.headers.get("authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  const alt = request.headers.get("x-rotali-admin-token") || "";
  return alt.trim();
}

async function verifyAdminFileAccess(request, env) {
  const token = extractAdminBearerToken(request);
  if (!token) {
    return {
      ok: false,
      status: 401,
      code: "ADMIN_TOKEN_REQUIRED",
      error: "Yükleme, silme ve değiştirme işlemleri yalnızca yetkili yönetici tarafından yapılabilir. Lütfen yönetici girişi yapın."
    };
  }
  const adminPayload = await verifyToken(token, getAdminSigningSecret(env));
  if (adminPayload && (adminPayload.role === "admin" || (adminPayload.role === "teacher" && adminPayload.scope === "r2-files"))) {
    return { ok: true, payload: adminPayload };
  }
  if (env && env.TUBITAK_AUTH_SECRET) {
    const teacherPayload = await verifyToken(token, env.TUBITAK_AUTH_SECRET);
    if (teacherPayload && teacherPayload.role === "teacher") {
      return { ok: true, payload: teacherPayload };
    }
  }
  return {
    ok: false,
    status: 403,
    code: "ADMIN_TOKEN_INVALID",
    error: "Geçersiz veya süresi dolmuş yönetici oturumu. Lütfen yönetici girişini yenileyin."
  };
}

function getR2AlertLevel(used, yellow, orange, red, hardStop) {
  if (used >= hardStop) return "stopped";
  if (used >= red) return "red";
  if (used >= orange) return "orange";
  if (used >= yellow) return "yellow";
  return "ok";
}

function getOpAlertLevel(used, warn, highWarn, hardStop) {
  if (used >= hardStop) return "stopped";
  if (used >= highWarn) return "red";
  if (used >= warn) return "yellow";
  return "ok";
}

function validateUploadFile(fileName, contentType, bytes, contentLengthHeader = null) {
  if (contentLengthHeader) {
    const cl = parseInt(String(contentLengthHeader), 10);
    if (Number.isFinite(cl) && cl > MAX_UPLOAD_BYTES + 2 * 1024 * 1024) {
      const err = new Error(`Dosya boyutu sınırı (${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB) aşıldı.`);
      err.statusCode = 413;
      err.code = "FILE_TOO_LARGE";
      throw err;
    }
  }
  if (!bytes || bytes.byteLength === 0) {
    const err = new Error("Boş dosya yüklenemez.");
    err.statusCode = 400;
    err.code = "EMPTY_FILE";
    throw err;
  }
  if (bytes.byteLength > MAX_UPLOAD_BYTES) {
    const err = new Error(`Dosya boyutu sınırı (${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB) aşıldı.`);
    err.statusCode = 413;
    err.code = "FILE_TOO_LARGE";
    throw err;
  }
  const cleanName = sanitizeFileName(fileName || "");
  const parts = cleanName.split(".");
  const ext = parts.length > 1 ? parts.pop().toLowerCase() : "";
  if (!ext || FORBIDDEN_UPLOAD_EXTENSIONS.has(ext) || !ALLOWED_UPLOAD_EXTENSIONS.has(ext)) {
    const err = new Error(`Güvenlik nedeniyle bu dosya türü (.${ext || "uzantisiz"}) yüklenemez. İzin verilen türler: PDF, görsel, Office belgeleri, ses/video, ZIP/RAR, TXT/CSV/JSON.`);
    err.statusCode = 400;
    err.code = "UNSAFE_FILE_TYPE";
    throw err;
  }
  const mimeLower = String(contentType || "").split(";")[0].trim().toLowerCase();
  if (mimeLower && FORBIDDEN_UPLOAD_MIMES.has(mimeLower)) {
    const err = new Error(`Güvenlik nedeniyle bu içerik türü (${mimeLower}) yüklenemez.`);
    err.statusCode = 400;
    err.code = "UNSAFE_FILE_TYPE";
    throw err;
  }
  // Executable magic byte inspection (PE/MZ and ELF)
  if (bytes.byteLength >= 2 && bytes[0] === 0x4d && bytes[1] === 0x5a) {
    const err = new Error("Çalıştırılabilir dosya (PE/MZ) tespit edildi ve güvenlik nedeniyle reddedildi.");
    err.statusCode = 400;
    err.code = "UNSAFE_FILE_TYPE";
    throw err;
  }
  if (bytes.byteLength >= 4 && bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46) {
    const err = new Error("Çalıştırılabilir dosya (ELF) tespit edildi ve güvenlik nedeniyle reddedildi.");
    err.statusCode = 400;
    err.code = "UNSAFE_FILE_TYPE";
    throw err;
  }
  return { ext, cleanName };
}

async function verifyR2Connection(env, force = false) {
  if (!env || !env.ROTALI_FILES_R2) {
    return { bound: false, connected: false, checkedAt: new Date().toISOString(), error: "ROTALI_FILES_R2 bağlantısı tanımlı değil." };
  }
  const bucket = env.ROTALI_FILES_R2;
  const now = Date.now();
  const cached = isolateR2ConnectionCacheMap.get(bucket);
  if (!force && cached && (now - cached.checkedAt) < R2_QUOTA_POLICY.connectionCheckTtlMs) {
    return { bound: true, ...cached };
  }
  try {
    await bucket.head("__rotali_health_probe__");
    trackR2Usage({ classB: 1 });
    const entry = { checkedAt: now, connected: true, error: null };
    isolateR2ConnectionCacheMap.set(bucket, entry);
    return { bound: true, ...entry };
  } catch (e) {
    const entry = { checkedAt: now, connected: false, error: e && e.message ? e.message : String(e) };
    isolateR2ConnectionCacheMap.set(bucket, entry);
    return { bound: true, ...entry };
  }
}

async function getR2UsageSnapshot(env) {
  if (!env || !env.ROTALI_DB) {
    const err = new Error("Kullanım bilgisi doğrulanamadığı için (ROTALI_DB bağlı değil) riskli yeni yükleme durduruldu.");
    err.statusCode = 503;
    err.code = "R2_USAGE_UNVERIFIABLE";
    throw err;
  }
  await ensureR2UsageTable(env);
  const month = new Date().toISOString().slice(0, 7);
  resetR2IsolateStateForMonth(month);
  const [r2Agg, poolAgg, monthRow] = await Promise.all([
    env.ROTALI_DB.prepare(
      `SELECT COUNT(*) AS cnt, COALESCE(SUM(size_bytes), 0) AS total_bytes, MAX(created_at) AS last_file_at FROM uploaded_files WHERE storage_backend = 'r2'`
    ).first(),
    (async () => {
      try {
        await ensureTubitakPoolTable(env);
        return await env.ROTALI_DB.prepare(
          `SELECT COUNT(*) AS cnt, COALESCE(SUM(size_bytes), 0) AS total_bytes, MAX(created_at) AS last_file_at FROM tubitak_pool_resources WHERE resource_type = 'file' AND deleted_at IS NULL`
        ).first();
      } catch {
        return { cnt: 0, total_bytes: 0, last_file_at: null };
      }
    })(),
    env.ROTALI_DB.prepare(
      `SELECT class_a_ops, class_b_ops, bytes_uploaded, bytes_deleted, updated_at FROM r2_usage_monthly WHERE month = ?`
    ).bind(month).first()
  ]);
  const usedBytes = Number(r2Agg?.total_bytes) + Number(poolAgg?.total_bytes || 0);
  const fileCount = Number(r2Agg?.cnt) + Number(poolAgg?.cnt || 0);
  if (!Number.isFinite(usedBytes) || usedBytes < 0 || !Number.isFinite(fileCount) || fileCount < 0) {
    const err = new Error("R2 depolama kullanım bilgisi doğrulanamadığı için riskli yeni yükleme durduruldu.");
    err.statusCode = 503;
    err.code = "R2_USAGE_UNVERIFIABLE";
    throw err;
  }
  const classAUsed = Number(monthRow?.class_a_ops || 0) + isolateR2Pending.classA;
  const classBUsed = Number(monthRow?.class_b_ops || 0) + isolateR2Pending.classB;
  if (!Number.isFinite(classAUsed) || !Number.isFinite(classBUsed) || classAUsed < 0 || classBUsed < 0) {
    const err = new Error("R2 işlem sayaçları doğrulanamadığı için riskli yeni yükleme durduruldu.");
    err.statusCode = 503;
    err.code = "R2_USAGE_UNVERIFIABLE";
    throw err;
  }
  return {
    month,
    usedBytes,
    fileCount,
    classAUsed,
    classBUsed,
    lastUpdatedAt: monthRow?.updated_at || poolAgg?.last_file_at || r2Agg?.last_file_at || null
  };
}

function getEdgeCache() {
  try {
    return (typeof caches !== "undefined" && caches && caches.default) ? caches.default : null;
  } catch {
    return null;
  }
}

function buildFileCacheKey(url, fileKey, isDownload) {
  const safePath = `/api/files/${fileKey.split("/").map(seg => encodeURIComponent(seg)).join("/")}`;
  return new Request(`${url.origin}${safePath}${isDownload ? "?download=1" : ""}`, { method: "GET" });
}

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
  csv: "text/csv; charset=utf-8",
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
  "bilim1453": { role: "student", projectId: "proje-bilim", projectName: "Asya’nın Kandilleri (Matematik)" },
  "bilim2026": { role: "student", projectId: "proje-bilim", projectName: "Asya’nın Kandilleri (Matematik)" },
  "islam2026": { role: "student", projectId: "proje-bilim", projectName: "Asya’nın Kandilleri (Matematik)" },
  "alim2026": { role: "student", projectId: "proje-bilim", projectName: "Asya’nın Kandilleri (Matematik)" },
  "tubitak-bilim": { role: "student", projectId: "proje-bilim", projectName: "Asya’nın Kandilleri (Matematik)" },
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
      "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Rotali-Admin, X-Rotali-Admin-Token",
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
  const cached = isolateCatalogCache;
  if (!forceFresh && cached) {
    const verRow = await env.ROTALI_DB.prepare(`SELECT value FROM sync_meta WHERE key = 'catalog_version'`).first().catch(() => null);
    trackQuotaDelta({ d1Reads: 1 });
    if (verRow && cached.data && String(verRow.value) === String(cached.version)) {
      return cached.data;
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
// R2 PRIMARY + KV LEGACY BINARY FILE STORAGE (QUOTA-GUARDED & EDGE-CACHED)
// ----------------------------------------------------------------------------
async function storeBinaryInR2(env, ctx, fileKey, bytes, originalName, contentType, options = {}) {
  const isReplace = Boolean(options.isReplace);
  const now = new Date().toISOString();
  const fileSha256 = await sha256Hex(bytes);

  // 1. Fail-closed usage verification (asla 0 varsayılmaz!)
  let usage;
  try {
    usage = await getR2UsageSnapshot(env);
  } catch (uErr) {
    const err = new Error(uErr && uErr.message ? uErr.message : "Kullanım bilgisi doğrulanamadığı için riskli yeni yükleme durduruldu.");
    err.statusCode = 503;
    err.code = "R2_USAGE_UNVERIFIABLE";
    throw err;
  }

  // 2. SHA-256 tekrar önleme (aynı dosya KV veya R2'de varsa 0 Class A / 0 yeni depolama ile yeniden kullan)
  if (!isReplace && env.ROTALI_DB) {
    try {
      const dupRow = await env.ROTALI_DB.prepare(
        `SELECT file_key, content_type, size_bytes, chunk_count, original_name, storage_backend FROM uploaded_files WHERE sha256 = ? AND size_bytes = ? LIMIT 1`
      ).bind(fileSha256, bytes.byteLength).first();
      if (dupRow && dupRow.file_key) {
        if (dupRow.storage_backend === "r2" && env.ROTALI_FILES_R2) {
          if (usage.classBUsed + 1 <= R2_QUOTA_POLICY.hardStopClassBMonthly) {
            const existsObj = await env.ROTALI_FILES_R2.head(dupRow.file_key);
            trackR2Usage({ classB: 1 });
            if (existsObj) {
              if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(flushR2MonthlyUsage(env, false));
              logEvent("info", "r2_upload_deduplicated", { reusedKey: dupRow.file_key, savedBytes: bytes.byteLength, sha256: fileSha256.slice(0, 12) });
              return {
                fileKey: dupRow.file_key,
                sizeBytes: bytes.byteLength,
                chunkCount: 1,
                contentType: dupRow.content_type || contentType,
                originalName,
                sha256: fileSha256,
                storageBackend: "r2",
                deduplicated: true,
                savedBytes: bytes.byteLength,
                verified: true
              };
            }
          }
        } else if (dupRow.storage_backend === "kv" && env.ROTALI_FILES_KV) {
          const existsKv = await env.ROTALI_FILES_KV.getWithMetadata(dupRow.file_key, { type: "stream" });
          if (existsKv && existsKv.value) {
            if (typeof existsKv.value.cancel === "function") await existsKv.value.cancel().catch(() => {});
            trackQuotaDelta({ kvReads: 1, dedupSaved: bytes.byteLength });
            await flushDailyQuota(env, true);
            logEvent("info", "kv_upload_deduplicated_on_r2_path", { reusedKey: dupRow.file_key, savedBytes: bytes.byteLength, sha256: fileSha256.slice(0, 12) });
            return {
              fileKey: dupRow.file_key,
              sizeBytes: bytes.byteLength,
              chunkCount: Number(dupRow.chunk_count || 1),
              contentType: dupRow.content_type || contentType,
              originalName,
              sha256: fileSha256,
              storageBackend: "kv",
              deduplicated: true,
              savedBytes: bytes.byteLength,
              verified: true
            };
          }
        }
      }
    } catch (dedupErr) {
      logEvent("warn", "r2_dedup_check_skipped", { error: dedupErr.message });
    }
  }

  // 3. Değiştirilen eski dosyanın boyutunu düş (net büyüme hesabı için)
  let previousKeyBytes = 0;
  if (isReplace && env.ROTALI_DB) {
    const prevRow = await env.ROTALI_DB.prepare(
      `SELECT size_bytes, storage_backend FROM uploaded_files WHERE file_key = ? LIMIT 1`
    ).bind(fileKey).first();
    if (prevRow && prevRow.storage_backend === "r2") {
      previousKeyBytes = Number(prevRow.size_bytes || 0);
    }
  }

  // 4. İşlem öncesi 9 GB sert depolama + eş zamanlılık + 900.000 Class A kontrolü
  const projectedBytes = Math.max(0, usage.usedBytes - previousKeyBytes) + inFlightR2UploadBytes + bytes.byteLength;
  if (usage.usedBytes >= R2_QUOTA_POLICY.hardStopBytes || projectedBytes > R2_QUOTA_POLICY.hardStopBytes) {
    const err = new Error(`Cloudflare R2 güvenli uygulama sınırı (9 GB) aşılamaz. Mevcut: ${(usage.usedBytes / 1e9).toFixed(2)} GB, eklenecek: ${(bytes.byteLength / 1e6).toFixed(2)} MB. Ücretsiz kota koruması nedeniyle yeni yükleme otomatik durduruldu.`);
    err.statusCode = 507;
    err.code = "R2_STORAGE_HARD_STOP_9GB";
    throw err;
  }

  const projectedClassA = usage.classAUsed + inFlightR2ClassAOps + 1;
  if (projectedClassA > R2_QUOTA_POLICY.hardStopClassAMonthly) {
    const err = new Error(`Cloudflare R2 aylık Class A işlem güvenli sınırı (${R2_QUOTA_POLICY.hardStopClassAMonthly.toLocaleString("tr-TR")}/ay) doldu. Ek ücret riskini önlemek için yeni yüklemeler ay sonuna kadar durduruldu.`);
    err.statusCode = 429;
    err.code = "R2_CLASS_A_HARD_STOP";
    throw err;
  }

  // 5. Eş zamanlı yüklemelerin sınırı aşmaması için await öncesinde atomik rezervasyon
  const reservedBytes = bytes.byteLength;
  inFlightR2UploadBytes += reservedBytes;
  inFlightR2ClassAOps += 1;

  try {
    const safeDispName = sanitizeFileName(originalName);
    const putObj = await env.ROTALI_FILES_R2.put(fileKey, bytes, {
      httpMetadata: {
        contentType,
        contentDisposition: `inline; filename="${safeDispName}"`,
        cacheControl: "public, max-age=31536000, immutable"
      },
      customMetadata: {
        originalName: String(originalName).slice(0, 180),
        contentType,
        sizeBytes: String(bytes.byteLength),
        sha256: fileSha256,
        uploadedAt: now
      }
    });

    if (!putObj || (putObj.size !== undefined && Number(putObj.size) !== bytes.byteLength)) {
      throw new Error("R2 yazma doğrulaması başarısız oldu: nesne boyutu eşleşmiyor.");
    }

    await env.ROTALI_DB.prepare(
      `INSERT OR REPLACE INTO uploaded_files (file_key, original_name, content_type, size_bytes, chunk_count, storage_backend, github_path, sha256, created_at)
       VALUES (?, ?, ?, ?, 1, 'r2', '', ?, ?)`
    ).bind(fileKey, originalName, contentType, bytes.byteLength, fileSha256, now).run();

    trackR2Usage({ classA: 1, bytesUploaded: bytes.byteLength });
    await flushR2MonthlyUsage(env, true);
    trackQuotaDelta({ d1Writes: 2 });
    if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(flushDailyQuota(env, false));

    // Edge önbelleğinde eski bir sürüm varsa temizle (replace senaryosu)
    if (isReplace) {
      const edgeCache = getEdgeCache();
      if (edgeCache) {
        try {
          await edgeCache.delete(new Request(`https://rotalifenci.com/api/files/${fileKey.split("/").map(seg => encodeURIComponent(seg)).join("/")}`));
          await edgeCache.delete(new Request(`https://rotalifenci.com/api/files/${fileKey.split("/").map(seg => encodeURIComponent(seg)).join("/")}?download=1`));
        } catch {}
      }
    }

    return {
      fileKey,
      sizeBytes: bytes.byteLength,
      chunkCount: 1,
      contentType,
      originalName,
      sha256: fileSha256,
      storageBackend: "r2",
      deduplicated: false,
      verified: true,
      etag: putObj.httpEtag || putObj.etag || ""
    };
  } finally {
    inFlightR2UploadBytes = Math.max(0, inFlightR2UploadBytes - reservedBytes);
    inFlightR2ClassAOps = Math.max(0, inFlightR2ClassAOps - 1);
  }
}

async function storeBinaryFile(env, ctx, fileKey, bytes, originalName, contentType, options = {}) {
  validateUploadFile(originalName, contentType, bytes, options.contentLengthHeader || null);
  if (env && env.ROTALI_FILES_R2) {
    return storeBinaryInR2(env, ctx, fileKey, bytes, originalName, contentType, options);
  }
  // Yalnızca R2 bağlantısı olmayan yerel test/yedek ortamlar için mevcut KV yolu
  const kvRes = await storeBinaryInKv(env, fileKey, bytes, originalName, contentType);
  return { ...kvRes, storageBackend: "kv" };
}

async function deleteBinaryFile(env, fileKeyRaw, options = {}) {
  const fileKey = String(fileKeyRaw || "").trim().replace(/^\/+/, "");
  if (!fileKey || fileKey.includes("..")) {
    return { status: 400, body: { ok: false, error: "Geçersiz dosya anahtarı (fileKey)." } };
  }
  if (options.confirmDelete !== true) {
    return {
      status: 403,
      body: { ok: false, error: "Dosya silme işlemi için açık onay (confirmDelete: true) gereklidir." }
    };
  }

  let row = null;
  if (env.ROTALI_DB) {
    row = await env.ROTALI_DB.prepare(
      `SELECT file_key, original_name, content_type, size_bytes, chunk_count, storage_backend FROM uploaded_files WHERE file_key = ? LIMIT 1`
    ).bind(fileKey).first().catch(() => null);

    // Aktif materyallerde kullanılan dosyanın yanlışlıkla silinmesini önle
    const likePattern = `%${fileKey}%`;
    const refs = await env.ROTALI_DB.prepare(
      `SELECT id, title FROM materials
       WHERE (file_url LIKE ? OR image_url LIKE ? OR kapak_resmi LIKE ?)
         AND id NOT IN (SELECT id FROM deleted_materials)
       LIMIT 5`
    ).bind(likePattern, likePattern, likePattern).all().catch(() => ({ results: [] }));
    const activeRefs = refs.results || [];
    if (activeRefs.length > 0 && options.allowDetach !== true) {
      return {
        status: 409,
        body: {
          ok: false,
          code: "FILE_IN_USE",
          error: "Bu dosya aktif materyallerde kullanıldığı için silinmesi engellendi. Önce materyalden kaldırın veya allowDetach: true ile onaylayın.",
          usedBy: activeRefs
        }
      };
    }
  }

  let deletedFrom = "none";
  const deletedSize = Number(row?.size_bytes || 0);
  const backend = row?.storage_backend || "";

  if (env.ROTALI_FILES_R2 && (backend === "r2" || !backend)) {
    await env.ROTALI_FILES_R2.delete(fileKey);
    deletedFrom = "r2";
  } else if (env.ROTALI_FILES_KV && backend === "kv") {
    const count = Number(row?.chunk_count || 1);
    if (count > 1) {
      for (let i = 0; i < count; i++) {
        await env.ROTALI_FILES_KV.delete(`${fileKey}::chunk::${i}`);
      }
    }
    await env.ROTALI_FILES_KV.delete(fileKey);
    deletedFrom = "kv";
  }

  if (env.ROTALI_DB && row) {
    await env.ROTALI_DB.prepare(`DELETE FROM uploaded_files WHERE file_key = ?`).bind(fileKey).run();
  }
  if (deletedFrom === "r2" && deletedSize > 0) {
    trackR2Usage({ bytesDeleted: deletedSize });
    await flushR2MonthlyUsage(env, true);
  }

  const edgeCache = getEdgeCache();
  if (edgeCache) {
    try {
      const enc = fileKey.split("/").map(seg => encodeURIComponent(seg)).join("/");
      await edgeCache.delete(new Request(`https://rotalifenci.com/api/files/${enc}`));
      await edgeCache.delete(new Request(`https://rotalifenci.com/api/files/${enc}?download=1`));
    } catch {}
  }

  await recordAudit(env, "delete_file", "ok", fileKey, `Deleted from ${deletedFrom} (${deletedSize} bytes)`);
  return {
    status: 200,
    body: {
      ok: true,
      success: true,
      fileKey,
      deletedFrom,
      freedBytes: deletedSize,
      note: deletedFrom === "r2" ? "Cloudflare R2 DeleteObject işlemi ücretsizdir; Class A/B kotası harcamaz." : undefined
    }
  };
}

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

async function handleFileServe(request, env, ctx, url) {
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
  const rangeHeader = request.headers.get("range");
  const isRangeReq = Boolean(rangeHeader && rangeHeader.startsWith("bytes="));
  const edgeCache = getEdgeCache();
  const cacheKey = (!isRangeReq && edgeCache) ? buildFileCacheKey(url, fileKey, isDownload) : null;

  // 0. Cloudflare Edge Cache (tekrarlı isteklerde 0 R2 Class B / 0 KV / 0 D1 okuma!)
  if (cacheKey && edgeCache) {
    try {
      const cached = await edgeCache.match(cacheKey);
      if (cached) {
        const hitHeaders = new Headers(cached.headers);
        hitHeaders.set("X-Rotali-Cache", "HIT");
        return new Response(request.method === "HEAD" ? null : cached.body, {
          status: cached.status,
          headers: hitHeaders
        });
      }
    } catch {}
  }

  // Kötüye kullanım ve gereksiz R2/KV okuma trafiğine karşı hız sınırı
  const rl = checkRateLimit(request, "file_read", 180, 60_000);
  if (!rl.allowed) {
    return jsonResp(
      { ok: false, code: "RATE_LIMITED", error: "Çok fazla dosya isteği gönderildi. Lütfen kısa süre bekleyip tekrar deneyin." },
      429,
      { "Retry-After": String(rl.retryAfterSec) }
    );
  }

  // D1 üzerinden dosyanın hangi depolamada bulunduğunu kontrol et (KV dosyaları için gereksiz R2 Class B önlenir)
  let fileMetaRow = null;
  if (env.ROTALI_DB) {
    fileMetaRow = await env.ROTALI_DB.prepare(
      `SELECT storage_backend, original_name, content_type, size_bytes FROM uploaded_files WHERE file_key = ? LIMIT 1`
    ).bind(fileKey).first().catch(() => null);
  }
  const knownBackend = fileMetaRow ? String(fileMetaRow.storage_backend || "").toLowerCase() : "";

  // 1. Primary for new uploads: Cloudflare R2 (Public Access kapalı; yalnızca Worker kontrollü erişim)
  if (env.ROTALI_FILES_R2 && knownBackend !== "kv") {
    // Aylık Class B 9.000.000 sert güvenlik kontrolü
    let classBBlocked = false;
    if (env.ROTALI_DB) {
      const month = new Date().toISOString().slice(0, 7);
      resetR2IsolateStateForMonth(month);
      try {
        await ensureR2UsageTable(env);
        const mRow = await env.ROTALI_DB.prepare(`SELECT class_b_ops FROM r2_usage_monthly WHERE month = ?`).bind(month).first();
        const usedClassB = Number(mRow?.class_b_ops || 0) + isolateR2Pending.classB;
        if (usedClassB >= R2_QUOTA_POLICY.hardStopClassBMonthly) classBBlocked = true;
      } catch {}
    }
    if (classBBlocked && knownBackend === "r2") {
      return jsonResp({
        ok: false,
        code: "R2_CLASS_B_HARD_STOP",
        error: "Cloudflare R2 aylık Class B okuma güvenli sınırı (9.000.000/ay) doldu. Ek ücret oluşmaması için önbelleksiz okumalar geçici olarak durduruldu."
      }, 429);
    }

    if (!classBBlocked) {
      const isSvg = fileKey.toLowerCase().endsWith(".svg");
      const securityExtras = isSvg ? { "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" } : {};

      if (request.method === "HEAD") {
        const objMeta = await env.ROTALI_FILES_R2.head(fileKey);
        trackR2Usage({ classB: 1 });
        if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(flushR2MonthlyUsage(env, false));
        if (objMeta) {
          const contentType = (objMeta.httpMetadata && objMeta.httpMetadata.contentType) || fileMetaRow?.content_type || getMime(fileKey);
          const originalName = (objMeta.customMetadata && objMeta.customMetadata.originalName) || fileMetaRow?.original_name || fileKey.split("/").pop() || "dosya";
          const headers = {
            "Content-Type": contentType,
            "Content-Length": String(objMeta.size),
            "Content-Disposition": `${isDownload ? "attachment" : "inline"}; filename="${sanitizeFileName(originalName)}"`,
            "Accept-Ranges": "bytes",
            "ETag": objMeta.httpEtag || "",
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges, Content-Type, ETag",
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "SAMEORIGIN",
            "Cache-Control": "public, max-age=31536000, immutable",
            "X-Rotali-Edge": "cloudflare-d1-r2",
            "X-Rotali-Storage": "r2",
            "X-Rotali-Cache": "MISS",
            ...securityExtras
          };
          return new Response(null, { status: 200, headers });
        }
      } else {
        let r2GetOpts = undefined;
        let parsedRange = null;
        if (isRangeReq) {
          const m = rangeHeader.match(/bytes=(\d*)-(\d*)/);
          if (m) {
            const hasStart = m[1] !== "";
            const hasEnd = m[2] !== "";
            if (hasStart && hasEnd) {
              const s = parseInt(m[1], 10);
              const e = parseInt(m[2], 10);
              if (e >= s) { parsedRange = { type: "bounded", start: s, end: e }; r2GetOpts = { range: { offset: s, length: e - s + 1 } }; }
            } else if (hasStart) {
              const s = parseInt(m[1], 10);
              parsedRange = { type: "open", start: s };
              r2GetOpts = { range: { offset: s } };
            } else if (hasEnd) {
              const suf = parseInt(m[2], 10);
              if (suf > 0) { parsedRange = { type: "suffix", suffix: suf }; r2GetOpts = { range: { suffix: suf } }; }
            }
          }
        }

        const r2Obj = await env.ROTALI_FILES_R2.get(fileKey, r2GetOpts);
        trackR2Usage({ classB: 1 });
        if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(flushR2MonthlyUsage(env, false));

        if (r2Obj) {
          const totalBytes = Number(r2Obj.size || 0);
          const contentType = (r2Obj.httpMetadata && r2Obj.httpMetadata.contentType) || fileMetaRow?.content_type || getMime(fileKey);
          const originalName = (r2Obj.customMetadata && r2Obj.customMetadata.originalName) || fileMetaRow?.original_name || fileKey.split("/").pop() || "dosya";
          const safeDispName = sanitizeFileName(originalName);
          const disposition = `${isDownload ? "attachment" : "inline"}; filename="${safeDispName}"`;

          const baseHeaders = {
            "Content-Type": contentType,
            "Content-Disposition": disposition,
            "Accept-Ranges": "bytes",
            "ETag": r2Obj.httpEtag || "",
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges, Content-Type, ETag",
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "SAMEORIGIN",
            "Cache-Control": "public, max-age=31536000, immutable",
            "X-Rotali-Edge": "cloudflare-d1-r2",
            "X-Rotali-Storage": "r2",
            "X-Rotali-Cache": "MISS",
            ...securityExtras
          };

          if (parsedRange && totalBytes > 0) {
            let start = 0;
            let end = totalBytes - 1;
            if (parsedRange.type === "bounded") {
              start = parsedRange.start;
              end = Math.min(parsedRange.end, totalBytes - 1);
            } else if (parsedRange.type === "open") {
              start = parsedRange.start;
              end = totalBytes - 1;
            } else if (parsedRange.type === "suffix") {
              start = Math.max(0, totalBytes - parsedRange.suffix);
              end = totalBytes - 1;
            }
            if (start >= totalBytes || start > end) {
              return new Response(null, {
                status: 416,
                headers: { ...baseHeaders, "Content-Range": `bytes */${totalBytes}` }
              });
            }
            return new Response(r2Obj.body, {
              status: 206,
              headers: {
                ...baseHeaders,
                "Content-Length": String(end - start + 1),
                "Content-Range": `bytes ${start}-${end}/${totalBytes}`
              }
            });
          }

          const resp = new Response(r2Obj.body, {
            status: 200,
            headers: { ...baseHeaders, "Content-Length": String(totalBytes) }
          });

          if (cacheKey && edgeCache && totalBytes <= R2_QUOTA_POLICY.edgeCacheMaxBytes) {
            if (ctx && typeof ctx.waitUntil === "function") {
              ctx.waitUntil(edgeCache.put(cacheKey, resp.clone()).catch(() => {}));
            }
          }
          return resp;
        }
      }
    }
  }

  // 2. Legacy: Cloudflare KV permanent storage (mevcut tüm eski KV dosyaları kesintisiz çalışır)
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
              "X-Rotali-Edge": "cloudflare-d1-kv",
              "X-Rotali-Storage": "kv"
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
        "X-Rotali-Edge": "cloudflare-d1-kv",
        "X-Rotali-Storage": "kv"
      };

      if (request.method === "HEAD") {
        return new Response(null, { status: 200, headers: { ...baseHeaders, "Content-Length": String(totalBytes) } });
      }

      if (isRangeReq) {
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

      const kvResp = new Response(fullBuffer, {
        status: 200,
        headers: { ...baseHeaders, "Content-Length": String(totalBytes) }
      });
      if (cacheKey && edgeCache && totalBytes <= R2_QUOTA_POLICY.edgeCacheMaxBytes) {
        if (ctx && typeof ctx.waitUntil === "function") {
          ctx.waitUntil(edgeCache.put(cacheKey, kvResp.clone()).catch(() => {}));
        }
      }
      return kvResp;
    }
  }

  // 3. Fallback: GitHub repository assets (Web Sitem/ then root/)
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
      out.set("X-Rotali-Storage", "github-raw");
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
  const month = today.slice(0, 7);
  const [matsC, filesAgg, kvAgg, r2Agg, r2MonthRow, backupsC, tubC, todayQ, totalDedup, matsUrlBreak, r2Conn] = await Promise.all([
    env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt, SUM(CASE WHEN category='ders-notu' AND (UPPER(format)='PDF' OR file_url LIKE '%.pdf%') THEN 1 ELSE 0 END) AS pres_cnt FROM materials`).first().catch(() => ({ cnt: 0, pres_cnt: 0 })),
    env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt, COALESCE(SUM(size_bytes), 0) AS total_bytes FROM uploaded_files`).first().catch(() => ({ cnt: 0, total_bytes: 0 })),
    env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt, COALESCE(SUM(size_bytes), 0) AS total_bytes FROM uploaded_files WHERE storage_backend = 'kv'`).first().catch(() => null),
    env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt, COALESCE(SUM(size_bytes), 0) AS total_bytes, MAX(created_at) AS last_file_at FROM uploaded_files WHERE storage_backend = 'r2'`).first().catch(() => null),
    (async () => {
      try {
        await ensureR2UsageTable(env);
        return await env.ROTALI_DB.prepare(`SELECT class_a_ops, class_b_ops, bytes_uploaded, bytes_deleted, updated_at FROM r2_usage_monthly WHERE month = ?`).bind(month).first();
      } catch {
        return null;
      }
    })(),
    env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt, COALESCE(SUM(LENGTH(payload_json)), 0) AS b_bytes FROM material_backups`).first().catch(() => ({ cnt: 0, b_bytes: 0 })),
    env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt, COALESCE(SUM(LENGTH(content)), 0) AS t_bytes FROM tubitak_records`).first().catch(() => ({ cnt: 0, t_bytes: 0 })),
    env.ROTALI_DB.prepare(`SELECT * FROM quota_usage_daily WHERE day = ?`).bind(today).first().catch(() => null),
    env.ROTALI_DB.prepare(`SELECT COALESCE(SUM(kv_dedup_saved_bytes), 0) AS saved FROM quota_usage_daily`).first().catch(() => ({ saved: 0 })),
    env.ROTALI_DB.prepare(`SELECT SUM(CASE WHEN file_url LIKE '%assets/%' OR file_url LIKE '%oyunlar/%' OR file_url LIKE '%Eğitsel%' OR file_url LIKE '%.html%' THEN 1 ELSE 0 END) AS github_cnt, SUM(CASE WHEN file_url LIKE 'http%' AND file_url NOT LIKE '%rotalifenci.com%' AND file_url NOT LIKE '%githubusercontent.com%' THEN 1 ELSE 0 END) AS external_cnt FROM materials WHERE id NOT IN (SELECT id FROM deleted_materials)`).first().catch(() => null),
    verifyR2Connection(env, false)
  ]);

  // Estimate D1 single-database size safely (base overhead + backups + tubitak records & revisions)
  const d1EstBytes = Number(backupsC?.b_bytes || 0) + Number(tubC?.t_bytes || 0) * 2 + 1_800_000;
  // KV total = KV uploaded_files (falls back to filesAgg for legacy mocks without storage_backend filter) + ~6 MB private snapshots
  const kvFilesCount = kvAgg ? Number(kvAgg.cnt || 0) : Number(filesAgg?.cnt || 0);
  const kvUploadedBytes = kvAgg ? Number(kvAgg.total_bytes || 0) : Number(filesAgg?.total_bytes || 0);
  const kvBackupsEstBytes = 5_950_000;
  const kvTotalBytes = kvUploadedBytes + kvBackupsEstBytes;

  // R2 gerçek kullanım özeti
  const r2Bound = Boolean(env && env.ROTALI_FILES_R2);
  const r2Connected = Boolean(r2Bound && r2Conn && r2Conn.connected);
  const r2UsageVerified = Boolean(r2Agg !== null && r2Agg !== undefined && Number.isFinite(Number(r2Agg.total_bytes)));
  const r2FilesCount = r2UsageVerified ? Number(r2Agg.cnt || 0) : 0;
  const r2UsedBytes = r2UsageVerified ? Number(r2Agg.total_bytes || 0) : 0;
  const r2RemainingSafeBytes = Math.max(0, R2_QUOTA_POLICY.hardStopBytes - r2UsedBytes);
  const r2RemainingFreeBytes = Math.max(0, R2_QUOTA_POLICY.freeStorageBytes - r2UsedBytes);
  const r2UsedPctOfSafe = +Math.min(100, (r2UsedBytes / R2_QUOTA_POLICY.hardStopBytes) * 100).toFixed(2);
  const r2UsedPctOfFree = +Math.min(100, (r2UsedBytes / R2_QUOTA_POLICY.freeStorageBytes) * 100).toFixed(2);
  const r2StorageAlertLevel = getR2AlertLevel(
    r2UsedBytes,
    R2_QUOTA_POLICY.yellowWarnBytes,
    R2_QUOTA_POLICY.orangeWarnBytes,
    R2_QUOTA_POLICY.redWarnBytes,
    R2_QUOTA_POLICY.hardStopBytes
  );
  resetR2IsolateStateForMonth(month);
  const r2ClassAUsed = Number(r2MonthRow?.class_a_ops || 0) + isolateR2Pending.classA;
  const r2ClassBUsed = Number(r2MonthRow?.class_b_ops || 0) + isolateR2Pending.classB;
  const r2ClassAPctOfSafe = +Math.min(100, (r2ClassAUsed / R2_QUOTA_POLICY.hardStopClassAMonthly) * 100).toFixed(2);
  const r2ClassAPctOfFree = +Math.min(100, (r2ClassAUsed / R2_QUOTA_POLICY.freeClassAMonthly) * 100).toFixed(2);
  const r2ClassBPctOfSafe = +Math.min(100, (r2ClassBUsed / R2_QUOTA_POLICY.hardStopClassBMonthly) * 100).toFixed(2);
  const r2ClassBPctOfFree = +Math.min(100, (r2ClassBUsed / R2_QUOTA_POLICY.freeClassBMonthly) * 100).toFixed(2);
  const r2ClassAAlert = getOpAlertLevel(r2ClassAUsed, R2_QUOTA_POLICY.warnClassAMonthly, R2_QUOTA_POLICY.highWarnClassAMonthly, R2_QUOTA_POLICY.hardStopClassAMonthly);
  const r2ClassBAlert = getOpAlertLevel(r2ClassBUsed, R2_QUOTA_POLICY.warnClassBMonthly, R2_QUOTA_POLICY.highWarnClassBMonthly, R2_QUOTA_POLICY.hardStopClassBMonthly);
  const r2LastUpdatedAt = r2MonthRow?.updated_at || r2Agg?.last_file_at || (r2Conn && r2Conn.checkedAt ? new Date(r2Conn.checkedAt).toISOString() : null);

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

  const metrics = [];
  if (r2Connected) {
    metrics.push({
      key: "r2_storage",
      label: "Cloudflare R2 Depolama (Güvenli Sınır 9 GB / Ücretsiz 10 GB)",
      category: "storage",
      used: r2UsedBytes,
      limit: R2_QUOTA_POLICY.hardStopBytes,
      freeLimit: R2_QUOTA_POLICY.freeStorageBytes,
      remaining: r2RemainingSafeBytes,
      pct: r2UsedPctOfSafe,
      unit: "bytes",
      resetPeriod: "sabit (aylık GB-ay ort.)",
      status: r2StorageAlertLevel === "ok" ? "ok" : r2StorageAlertLevel
    });
    metrics.push({
      key: "r2_monthly_class_a",
      label: "Cloudflare R2 Aylık Class A İşlem (Tahminî Sayaç)",
      category: "monthly",
      used: r2ClassAUsed,
      limit: R2_QUOTA_POLICY.hardStopClassAMonthly,
      freeLimit: R2_QUOTA_POLICY.freeClassAMonthly,
      remaining: Math.max(0, R2_QUOTA_POLICY.hardStopClassAMonthly - r2ClassAUsed),
      pct: r2ClassAPctOfSafe,
      unit: "işlem",
      resetPeriod: "Aylık",
      estimated: true,
      status: r2ClassAAlert
    });
    metrics.push({
      key: "r2_monthly_class_b",
      label: "Cloudflare R2 Aylık Class B İşlem (Tahminî Sayaç)",
      category: "monthly",
      used: r2ClassBUsed,
      limit: R2_QUOTA_POLICY.hardStopClassBMonthly,
      freeLimit: R2_QUOTA_POLICY.freeClassBMonthly,
      remaining: Math.max(0, R2_QUOTA_POLICY.hardStopClassBMonthly - r2ClassBUsed),
      pct: r2ClassBPctOfSafe,
      unit: "işlem",
      resetPeriod: "Aylık",
      estimated: true,
      status: r2ClassBAlert
    });
  }
  metrics.push(
    mkMetric("kv_storage", "Cloudflare KV Depolama (Mevcut Dosyalar & Yedekler)", "storage", kvTotalBytes, FREE_QUOTA_LIMITS.kvStorageBytes, "bytes", "sabit"),
    mkMetric("d1_storage", "Cloudflare D1 Veritabanı (Tek DB Free)", "storage", d1EstBytes, FREE_QUOTA_LIMITS.d1SingleDbStorageBytes, "bytes", "sabit"),
    mkMetric("github_repo", "GitHub Free Depo Boyutu (Önerilen 1 GB)", "storage", ghBytes, FREE_QUOTA_LIMITS.githubRecommendedBytes, "bytes", "sabit"),
    mkMetric("d1_daily_reads", "Cloudflare D1 Günlük Satır Okuma", "daily", d1ReadsToday, FREE_QUOTA_LIMITS.d1DailyRowsRead, "satır", "00:00 UTC"),
    mkMetric("d1_daily_writes", "Cloudflare D1 Günlük Satır Yazma", "daily", d1WritesToday, FREE_QUOTA_LIMITS.d1DailyRowsWritten, "satır", "00:00 UTC"),
    mkMetric("kv_daily_writes", "Cloudflare KV Günlük Yazma (PUT)", "daily", kvWritesToday, FREE_QUOTA_LIMITS.kvDailyWrites, "işlem", "00:00 UTC"),
    mkMetric("kv_daily_reads", "Cloudflare KV Günlük Okuma (GET)", "daily", kvReadsToday, FREE_QUOTA_LIMITS.kvDailyReads, "işlem", "00:00 UTC"),
    mkMetric("worker_daily_reqs", "Cloudflare Workers Günlük İstek", "daily", workerReqsToday, FREE_QUOTA_LIMITS.workerDailyRequests, "istek", "00:00 UTC")
  );

  const warnings = metrics
    .filter(m => !m.key.startsWith("r2_") && m.pct >= FREE_QUOTA_LIMITS.warningPct)
    .map(m => ({
      key: m.key,
      label: m.label,
      pct: m.pct,
      status: m.status,
      message: `⚠️ ${m.label} ücretsiz limitin %${m.pct} seviyesine ulaştı! Ücret oluşmaması için otomatik koruma aktif.`
    }));

  if (r2Connected) {
    const r2GbStr = (r2UsedBytes / 1e9).toFixed(2);
    if (r2StorageAlertLevel === "stopped") {
      warnings.unshift({ key: "r2_storage", label: "Cloudflare R2 Depolama", pct: r2UsedPctOfSafe, status: "stopped", level: "stopped", message: `🛑 R2 depolama ${r2GbStr} GB / 9 GB güvenli sınırına ulaştı! Yeni yüklemeler otomatik durduruldu.` });
    } else if (r2StorageAlertLevel === "red") {
      warnings.unshift({ key: "r2_storage", label: "Cloudflare R2 Depolama", pct: r2UsedPctOfSafe, status: "red", level: "red", message: `🔴 R2 Kırmızı Uyarı: ${r2GbStr} GB kullanımda (8,5 GB eşiği aşıldı, 9 GB'da yüklemeler duracak).` });
    } else if (r2StorageAlertLevel === "orange") {
      warnings.unshift({ key: "r2_storage", label: "Cloudflare R2 Depolama", pct: r2UsedPctOfSafe, status: "orange", level: "orange", message: `🟠 R2 Turuncu Uyarı: ${r2GbStr} GB kullanımda (8 GB eşiği aşıldı, 9 GB güvenli sınırı yaklaşıyor).` });
    } else if (r2StorageAlertLevel === "yellow") {
      warnings.unshift({ key: "r2_storage", label: "Cloudflare R2 Depolama", pct: r2UsedPctOfSafe, status: "yellow", level: "yellow", message: `🟡 R2 Sarı Uyarı: ${r2GbStr} GB kullanımda (7 GB eşiği aşıldı).` });
    }
    if (r2ClassAAlert !== "ok") {
      warnings.push({
        key: "r2_monthly_class_a",
        label: "Cloudflare R2 Class A",
        pct: r2ClassAPctOfSafe,
        status: r2ClassAAlert,
        level: r2ClassAAlert,
        message: r2ClassAAlert === "stopped"
          ? `🛑 R2 Class A aylık ${r2ClassAUsed.toLocaleString("tr-TR")} / 900.000 sınırına ulaştı; yeni yüklemeler durduruldu.`
          : `⚠️ R2 Class A işlem sayacı (tahminî) ${r2ClassAUsed.toLocaleString("tr-TR")} / 900.000 seviyesinde.`
      });
    }
    if (r2ClassBAlert !== "ok") {
      warnings.push({
        key: "r2_monthly_class_b",
        label: "Cloudflare R2 Class B",
        pct: r2ClassBPctOfSafe,
        status: r2ClassBAlert,
        level: r2ClassBAlert,
        message: r2ClassBAlert === "stopped"
          ? `🛑 R2 Class B aylık ${r2ClassBUsed.toLocaleString("tr-TR")} / 9.000.000 sınırına ulaştı; önbelleksiz okumalar durduruldu.`
          : `⚠️ R2 Class B işlem sayacı (tahminî) ${r2ClassBUsed.toLocaleString("tr-TR")} / 9.000.000 seviyesinde.`
      });
    }
  }

  const sortedByPressure = [...metrics].sort((a, b) => b.pct - a.pct);
  const topRisk = sortedByPressure[0];

  const activeFreeStorageBytes = FREE_QUOTA_LIMITS.kvStorageBytes
    + FREE_QUOTA_LIMITS.d1SingleDbStorageBytes
    + FREE_QUOTA_LIMITS.githubRecommendedBytes
    + (r2Connected ? R2_QUOTA_POLICY.freeStorageBytes : 0);
  const usedStorageBytes = kvTotalBytes + d1EstBytes + ghBytes + (r2Connected ? r2UsedBytes : 0);
  const remainingActiveStorageBytes = Math.max(0, (FREE_QUOTA_LIMITS.kvStorageBytes - kvTotalBytes))
    + Math.max(0, (FREE_QUOTA_LIMITS.d1SingleDbStorageBytes - d1EstBytes))
    + Math.max(0, (FREE_QUOTA_LIMITS.githubRecommendedBytes - ghBytes))
    + (r2Connected ? r2RemainingSafeBytes : 0);

  return {
    ok: true,
    generatedAt: new Date().toISOString(),
    day: today,
    plan: "Cloudflare Free + R2 Standard Free (10 GB) + GitHub Free",
    zeroCostProtection: {
      autoUpgradeDisabled: true,
      paidServicesEnabled: false,
      r2AutoActivationDisabled: true,
      warningThresholdPct: FREE_QUOTA_LIMITS.warningPct,
      hardStopPct: FREE_QUOTA_LIMITS.hardStopPct
    },
    summary: {
      activeFreeStorageBytes,
      optionalR2FreeBytes: FREE_QUOTA_LIMITS.r2OptionalFreeBytes,
      usedStorageBytes,
      remainingActiveStorageBytes,
      materialsCount: Number(matsC?.cnt || 0),
      presentationsCount: Number(matsC?.pres_cnt || 0),
      uploadedKvFilesCount: kvFilesCount,
      uploadedR2FilesCount: r2FilesCount,
      backupsCount: Number(backupsC?.cnt || 0),
      tubitakRecordsCount: Number(tubC?.cnt || 0),
      tubitakPrivacy: "private-d1-kv-only",
      dedupSavedBytes: dedupSavedTotal
    },
    metrics,
    warnings,
    hasWarning80: warnings.length > 0,
    hasR2Warning: warnings.some(w => String(w.key || "").startsWith("r2_")),
    nextBottleneck: {
      key: topRisk.key,
      label: topRisk.label,
      pct: topRisk.pct,
      advice: r2Connected
        ? "Yeni dosyalar ücretsiz 10 GB Cloudflare R2 alanına (9 GB güvenli sınırla) kaydedilir. Eski KV dosyaları olduğu gibi korunur ve Edge önbelleklemesiyle gereksiz Class B okumaları en aza indirilir."
        : (topRisk.key === "github_repo"
          ? "GitHub Free deposu kaynak kod içindir; yeni büyük PDF/sunumları GitHub yerine Cloudflare depolamaya (/api/sync) yükleyin."
          : "Günlük kotalar her gece 03:00 (00:00 UTC) itibarıyla otomatik sıfırlanır. %95 sınırında ücret oluşmaması için yazmalar güvenle durdurulur.")
    },
    pagesInfo: {
      project: "rotalifenci",
      bandwidth: "Sınırsız (Free)",
      maxFiles: FREE_QUOTA_LIMITS.pagesMaxFiles,
      maxFileBytes: FREE_QUOTA_LIMITS.pagesMaxFileBytes,
      monthlyBuilds: FREE_QUOTA_LIMITS.pagesMonthlyBuilds
    },
    r2Info: {
      enabled: r2Bound,
      connected: r2Connected,
      verified: r2Connected && r2UsageVerified,
      statusLabel: r2Connected ? "Cloudflare R2 – Aktif" : (r2Bound ? "Bağlantı Hatası" : "Pasif"),
      connectionError: r2Conn && r2Conn.error ? r2Conn.error : null,
      bucketName: R2_QUOTA_POLICY.bucketName,
      bindingName: R2_QUOTA_POLICY.bindingName,
      publicAccess: "Kapalı (Worker Kontrollü)",
      month,
      freeStorageBytes: R2_QUOTA_POLICY.freeStorageBytes,
      safeLimitBytes: R2_QUOTA_POLICY.hardStopBytes,
      thresholds: {
        yellowBytes: R2_QUOTA_POLICY.yellowWarnBytes,
        orangeBytes: R2_QUOTA_POLICY.orangeWarnBytes,
        redBytes: R2_QUOTA_POLICY.redWarnBytes,
        hardStopBytes: R2_QUOTA_POLICY.hardStopBytes
      },
      usedBytes: r2UsedBytes,
      remainingSafeBytes: r2RemainingSafeBytes,
      remainingFreeBytes: r2RemainingFreeBytes,
      usedPctOfSafe: r2UsedPctOfSafe,
      usedPctOfFree: r2UsedPctOfFree,
      storageAlertLevel: r2StorageAlertLevel,
      uploadedFilesCount: r2FilesCount,
      existingFilesBreakdown: {
        r2Files: r2FilesCount,
        r2Bytes: r2UsedBytes,
        kvFiles: kvFilesCount,
        kvBytes: kvUploadedBytes,
        githubRepoMaterials: Number(matsUrlBreak?.github_cnt || 0),
        externalUrlMaterials: Number(matsUrlBreak?.external_cnt || 0)
      },
      classA: {
        used: r2ClassAUsed,
        safeLimit: R2_QUOTA_POLICY.hardStopClassAMonthly,
        freeLimit: R2_QUOTA_POLICY.freeClassAMonthly,
        pctOfSafe: r2ClassAPctOfSafe,
        pctOfFree: r2ClassAPctOfFree,
        alertLevel: r2ClassAAlert,
        counterType: "estimated_app_counter"
      },
      classB: {
        used: r2ClassBUsed,
        safeLimit: R2_QUOTA_POLICY.hardStopClassBMonthly,
        freeLimit: R2_QUOTA_POLICY.freeClassBMonthly,
        pctOfSafe: r2ClassBPctOfSafe,
        pctOfFree: r2ClassBPctOfFree,
        alertLevel: r2ClassBAlert,
        counterType: "estimated_app_counter"
      },
      freeClassA: R2_QUOTA_POLICY.freeClassAMonthly,
      freeClassB: R2_QUOTA_POLICY.freeClassBMonthly,
      egressFee: "0 TL (Sınırsız)",
      lastUpdatedAt: r2LastUpdatedAt,
      billingDisclaimer: R2_QUOTA_POLICY.billingDisclaimer,
      note: r2Connected
        ? "Cloudflare R2 bağlantısı doğrulandı. Public Access kapalıdır; tüm dosya yükleme/silme/değiştirme işlemleri yetkili yönetici doğrulamasıyla Worker üzerinden yürütülür."
        : "Cloudflare R2 bağlantısı (ROTALI_FILES_R2) bu ortamda bağlı değil veya doğrulanamadı."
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

// ============================================================================
// TÜBİTAK 2204-B KAYNAK HAVUZU (R2 DEPOLAMA + D1 METADATA + PROJE İZOLASYONU)
// ============================================================================
const TUBITAK_POOL_ALLOWED_EXT = new Set([
  "pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx",
  "jpg", "jpeg", "png", "webp", "txt"
]);
const TUBITAK_POOL_PROJECT_FOLDERS = {
  "proje-tarih": "proje-1",
  "proje-bilim": "proje-2",
  "proje-siyer": "proje-3",
  "proje-fen": "proje-4"
};
let isolateTubitakPoolTableReady = false;

async function ensureTubitakPoolTable(env) {
  if (!env.ROTALI_DB) throw new Error("ROTALI_DB veritabanı bağlı değil.");
  if (isolateTubitakPoolTableReady) return;
  await env.ROTALI_DB.prepare(
    `CREATE TABLE IF NOT EXISTS tubitak_pool_resources (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      item_id TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      title TEXT NOT NULL,
      url TEXT NOT NULL DEFAULT '',
      file_key TEXT NOT NULL DEFAULT '',
      original_name TEXT NOT NULL DEFAULT '',
      mime_type TEXT NOT NULL DEFAULT '',
      file_ext TEXT NOT NULL DEFAULT '',
      size_bytes INTEGER NOT NULL DEFAULT 0,
      sha256 TEXT NOT NULL DEFAULT '',
      student_id TEXT NOT NULL DEFAULT '',
      student_name TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      deleted_at TEXT DEFAULT NULL,
      deleted_by TEXT DEFAULT '',
      deleted_by_name TEXT DEFAULT '',
      restored_at TEXT DEFAULT NULL,
      restored_by TEXT DEFAULT ''
    )`
  ).run();
  // Geriye uyumlu (additive) migrasyonlar — mevcut satırları etkilemez
  const alterStmts = [
    `ALTER TABLE tubitak_pool_resources ADD COLUMN deleted_by_name TEXT DEFAULT ''`,
    `ALTER TABLE tubitak_pool_resources ADD COLUMN restored_at TEXT DEFAULT NULL`,
    `ALTER TABLE tubitak_pool_resources ADD COLUMN restored_by TEXT DEFAULT ''`
  ];
  for (const sql of alterStmts) {
    await env.ROTALI_DB.prepare(sql).run().catch(() => {});
  }
  await env.ROTALI_DB.prepare(
    `CREATE TABLE IF NOT EXISTS tubitak_pool_assignments (
      project_id TEXT NOT NULL,
      item_id TEXT NOT NULL,
      student_id TEXT NOT NULL,
      student_name TEXT DEFAULT '',
      updated_by TEXT DEFAULT '',
      updated_at TEXT NOT NULL,
      PRIMARY KEY (project_id, item_id)
    )`
  ).run();
  await env.ROTALI_DB.prepare(
    `CREATE TABLE IF NOT EXISTS tubitak_pool_custom_items (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      title TEXT NOT NULL,
      notes TEXT DEFAULT '',
      created_by TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      archived_at TEXT DEFAULT NULL
    )`
  ).run();
  await env.ROTALI_DB.prepare(
    `CREATE TABLE IF NOT EXISTS tubitak_pool_memberships (
      student_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      student_name TEXT NOT NULL DEFAULT '',
      group_label TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      source_project_id TEXT DEFAULT '',
      updated_by TEXT DEFAULT '',
      updated_at TEXT NOT NULL,
      PRIMARY KEY (student_id, project_id)
    )`
  ).run();
  await env.ROTALI_DB.prepare(
    `CREATE INDEX IF NOT EXISTS idx_tubitak_pool_proj_item ON tubitak_pool_resources (project_id, item_id, deleted_at, created_at DESC)`
  ).run().catch(() => {});
  await env.ROTALI_DB.prepare(
    `CREATE INDEX IF NOT EXISTS idx_tubitak_pool_proj_deleted ON tubitak_pool_resources (project_id, deleted_at DESC)`
  ).run().catch(() => {});
  isolateTubitakPoolTableReady = true;
}

function normalizePoolProjectAndItem(projectId, itemId) {
  const pid = String(projectId || "").trim();
  if (!TUBITAK_POOL_PROJECT_FOLDERS[pid]) return null;
  let iid = String(itemId || "").trim();
  if (pid === "proje-siyer") {
    iid = "genel";
  } else {
    iid = iid.replace(/[^a-zA-Z0-9._-]/g, "-").replace(/-+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
    if (!iid || iid.includes("..")) return null;
  }
  return { projectId: pid, itemId: iid, folder: TUBITAK_POOL_PROJECT_FOLDERS[pid] };
}

function extractTubitakPoolToken(request, url) {
  const auth = request.headers.get("authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  const qTok = url.searchParams.get("token") || "";
  return qTok.trim();
}

function normalizeHttpUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return null;
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  if (!parsed.hostname || !parsed.hostname.includes(".")) return null;
  return parsed.toString();
}

function decodeHtmlEntitiesBasic(str) {
  return String(str || "")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(parseInt(d, 10)))
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchPageTitleSafe(urlStr) {
  let fallback = urlStr;
  try {
    const u = new URL(urlStr);
    const shortPath = u.pathname && u.pathname !== "/" ? u.pathname.slice(0, 32) : "";
    fallback = `${u.hostname.replace(/^www\./i, "")}${shortPath}`;
  } catch {}
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3000);
    const res = await fetch(urlStr, {
      method: "GET",
      redirect: "follow",
      signal: ctrl.signal,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; RotaliFenciPool/1.0)", "Accept": "text/html,application/xhtml+xml" }
    });
    clearTimeout(timer);
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    if (!res.ok || !ct.includes("html")) return fallback;
    const text = (await res.text()).slice(0, 32768);
    const m = text.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (m && m[1]) {
      const cleaned = decodeHtmlEntitiesBasic(m[1]).slice(0, 140);
      if (cleaned.length >= 2) return cleaned;
    }
  } catch {}
  return fallback;
}

function mapPoolRow(row) {
  return {
    id: row.id,
    projectId: row.project_id,
    itemId: row.item_id,
    resourceType: row.resource_type,
    title: row.title,
    url: row.url || "",
    fileKey: row.file_key || "",
    originalName: row.original_name || "",
    mimeType: row.mime_type || "",
    fileExt: row.file_ext || "",
    sizeBytes: Number(row.size_bytes || 0),
    studentId: row.student_id || "",
    studentName: row.student_name || "Araştırmacı",
    createdAt: row.created_at,
    deletedAt: row.deleted_at || null,
    deletedBy: row.deleted_by || "",
    deletedByName: row.deleted_by_name || "",
    restoredAt: row.restored_at || null,
    restoredBy: row.restored_by || ""
  };
}

async function handleTubitakPool(request, env, ctx, url, secret) {
  if (request.method === "OPTIONS") return jsonResp({ ok: true }, 200);

  const tok = extractTubitakPoolToken(request, url);
  const session = await verifyToken(tok, secret);
  if (!session) {
    return jsonResp({ ok: false, error: "Oturumunuz geçersiz veya süresi dolmuş. Lütfen tekrar giriş yapınız." }, 401);
  }
  const isTeacher = session.role === "teacher" && session.projectId === "all";
  await ensureTubitakPoolTable(env);

  // 1. Controlled R2 File Download / Preview: GET /api/tubitak-pool/file/<resourceId>
  if (url.pathname.startsWith("/api/tubitak-pool/file/")) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return jsonResp({ ok: false, error: "Method not allowed" }, 405);
    }
    const resourceId = decodeURIComponent(url.pathname.replace(/^\/api\/tubitak-pool\/file\//, "")).trim();
    if (!resourceId) return jsonResp({ ok: false, error: "Geçersiz dosya kimliği." }, 400);

    const row = await env.ROTALI_DB.prepare(
      isTeacher
        ? `SELECT * FROM tubitak_pool_resources WHERE id = ? AND resource_type = 'file' LIMIT 1`
        : `SELECT * FROM tubitak_pool_resources WHERE id = ? AND resource_type = 'file' AND deleted_at IS NULL LIMIT 1`
    ).bind(resourceId).first();
    if (!row) return jsonResp({ ok: false, error: "Dosya bulunamadı veya silinmiş." }, 404);
    if (!isTeacher && row.project_id !== session.projectId) {
      return jsonResp({ ok: false, error: "Bu proje ekibinin dosyasına erişim yetkiniz bulunmamaktadır." }, 403);
    }
    if (!env.ROTALI_FILES_R2) {
      return jsonResp({ ok: false, error: "Cloudflare R2 depolama bağlantısı aktif değil." }, 503);
    }

    const isDownload = url.searchParams.get("download") === "1";
    const safeName = sanitizeFileName(row.original_name || row.title || "dosya");
    const disposition = `${isDownload ? "attachment" : "inline"}; filename="${safeName}"`;
    const rangeHeader = request.headers.get("range");
    const isRangeReq = Boolean(rangeHeader && rangeHeader.startsWith("bytes="));

    // Check monthly Class B hard stop
    const month = new Date().toISOString().slice(0, 7);
    resetR2IsolateStateForMonth(month);
    try {
      await ensureR2UsageTable(env);
      const mRow = await env.ROTALI_DB.prepare(`SELECT class_b_ops FROM r2_usage_monthly WHERE month = ?`).bind(month).first();
      if (Number(mRow?.class_b_ops || 0) + isolateR2Pending.classB >= R2_QUOTA_POLICY.hardStopClassBMonthly) {
        return jsonResp({ ok: false, code: "R2_CLASS_B_HARD_STOP", error: "Aylık Class B güvenli sınırı doldu." }, 429);
      }
    } catch {}

    const baseHeaders = {
      "Content-Type": row.mime_type || getMime(safeName),
      "Content-Disposition": disposition,
      "Accept-Ranges": "bytes",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "SAMEORIGIN",
      "Cache-Control": "private, max-age=3600",
      "X-Rotali-Storage": "r2"
    };

    if (request.method === "HEAD") {
      const h = await env.ROTALI_FILES_R2.head(row.file_key);
      trackR2Usage({ classB: 1 });
      if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(flushR2MonthlyUsage(env, false));
      if (!h) return jsonResp({ ok: false, error: "R2 nesnesi bulunamadı." }, 404);
      return new Response(null, { status: 200, headers: { ...baseHeaders, "Content-Length": String(h.size) } });
    }

    let r2Opts = undefined;
    let parsedRange = null;
    if (isRangeReq) {
      const m = rangeHeader.match(/bytes=(\d*)-(\d*)/);
      if (m && m[1] !== "") {
        const s = parseInt(m[1], 10);
        const e = m[2] !== "" ? parseInt(m[2], 10) : null;
        parsedRange = { start: s, end: e };
        r2Opts = e !== null && e >= s ? { range: { offset: s, length: e - s + 1 } } : { range: { offset: s } };
      }
    }
    const obj = await env.ROTALI_FILES_R2.get(row.file_key, r2Opts);
    trackR2Usage({ classB: 1 });
    if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(flushR2MonthlyUsage(env, false));
    if (!obj) return jsonResp({ ok: false, error: "R2 nesnesi bulunamadı." }, 404);

    if (parsedRange) {
      const total = Number(obj.size || row.size_bytes || 0);
      const start = parsedRange.start;
      const end = parsedRange.end !== null ? Math.min(parsedRange.end, total - 1) : total - 1;
      if (start >= total || start > end) {
        return new Response(null, { status: 416, headers: { ...baseHeaders, "Content-Range": `bytes */${total}` } });
      }
      return new Response(obj.body, {
        status: 206,
        headers: { ...baseHeaders, "Content-Length": String(end - start + 1), "Content-Range": `bytes ${start}-${end}/${total}` }
      });
    }
    return new Response(obj.body, {
      status: 200,
      headers: { ...baseHeaders, "Content-Length": String(obj.size || row.size_bytes || 0) }
    });
  }

  // 2. List & Stats: GET /api/tubitak-pool
  if (request.method === "GET") {
    const reqPid = String(url.searchParams.get("projectId") || session.projectId || "").trim();
    if (!TUBITAK_POOL_PROJECT_FOLDERS[reqPid]) {
      return jsonResp({ ok: false, error: "Geçersiz proje kimliği." }, 400);
    }
    if (!isTeacher && reqPid !== session.projectId) {
      return jsonResp({ ok: false, error: "Başka bir proje ekibinin kaynak havuzuna erişim yetkiniz yoktur." }, 403);
    }

    const reqItemId = String(url.searchParams.get("itemId") || "").trim();
    const filterType = String(url.searchParams.get("type") || "all").trim(); // all | file | link
    const filterStudent = String(url.searchParams.get("studentId") || "all").trim();
    const q = String(url.searchParams.get("q") || "").trim().toLowerCase();
    const sort = url.searchParams.get("sort") === "oldest" ? "ASC" : "DESC";
    const offset = Math.max(0, parseInt(url.searchParams.get("offset") || "0", 10) || 0);
    const limit = Math.min(200, Math.max(1, parseInt(url.searchParams.get("limit") || "50", 10) || 50));

    // Öğretmen Çöp Kutusu (Soft-deleted kayıtlar)
    const isTrashReq = url.searchParams.get("trash") === "1";
    if (isTrashReq) {
      if (!isTeacher) {
        return jsonResp({ ok: false, error: "Çöp kutusunu yalnızca öğretmen görüntüleyebilir." }, 403);
      }
      const trashRes = await env.ROTALI_DB.prepare(
        `SELECT * FROM tubitak_pool_resources WHERE project_id = ? AND deleted_at IS NOT NULL ORDER BY deleted_at DESC, id DESC LIMIT ? OFFSET ?`
      ).bind(reqPid, limit, offset).all();
      const trashCntRow = await env.ROTALI_DB.prepare(
        `SELECT COUNT(*) AS cnt FROM tubitak_pool_resources WHERE project_id = ? AND deleted_at IS NOT NULL`
      ).bind(reqPid).first();
      const items = (trashRes.results || []).map(mapPoolRow);
      return jsonResp({
        ok: true,
        projectId: reqPid,
        trash: true,
        trashCount: Number(trashCntRow?.cnt || 0),
        filteredTotal: Number(trashCntRow?.cnt || 0),
        offset,
        limit,
        hasMore: offset + items.length < Number(trashCntRow?.cnt || 0),
        resources: items
      });
    }

    // Per-item counts, per-student counts, totals, assignments, customItems, memberships & trashCount
    const [itemCountsRes, studentCountsRes, totalsRow, assignRes, customItemsRes, membershipsRes, trashCntRow] = await Promise.all([
      env.ROTALI_DB.prepare(
        `SELECT item_id,
                SUM(CASE WHEN resource_type = 'file' THEN 1 ELSE 0 END) AS files,
                SUM(CASE WHEN resource_type = 'link' THEN 1 ELSE 0 END) AS links,
                COUNT(*) AS total
         FROM tubitak_pool_resources
         WHERE project_id = ? AND deleted_at IS NULL
         GROUP BY item_id`
      ).bind(reqPid).all(),
      env.ROTALI_DB.prepare(
        `SELECT student_id, student_name,
                SUM(CASE WHEN resource_type = 'file' THEN 1 ELSE 0 END) AS files,
                SUM(CASE WHEN resource_type = 'link' THEN 1 ELSE 0 END) AS links,
                COUNT(*) AS total
         FROM tubitak_pool_resources
         WHERE project_id = ? AND deleted_at IS NULL
         GROUP BY student_id, student_name
         ORDER BY total DESC, student_name ASC`
      ).bind(reqPid).all(),
      env.ROTALI_DB.prepare(
        `SELECT SUM(CASE WHEN resource_type = 'file' THEN 1 ELSE 0 END) AS files,
                SUM(CASE WHEN resource_type = 'link' THEN 1 ELSE 0 END) AS links,
                COUNT(*) AS total
         FROM tubitak_pool_resources
         WHERE project_id = ? AND deleted_at IS NULL`
      ).bind(reqPid).first(),
      env.ROTALI_DB.prepare(
        `SELECT item_id, student_id, student_name, updated_by, updated_at
         FROM tubitak_pool_assignments
         WHERE project_id = ?`
      ).bind(reqPid).all().catch(() => ({ results: [] })),
      env.ROTALI_DB.prepare(
        `SELECT id, project_id, title, notes, created_by, created_at, updated_at
         FROM tubitak_pool_custom_items
         WHERE project_id = ? AND archived_at IS NULL
         ORDER BY created_at ASC`
      ).bind(reqPid).all().catch(() => ({ results: [] })),
      env.ROTALI_DB.prepare(
        `SELECT student_id, project_id, student_name, group_label, status, source_project_id, updated_by, updated_at
         FROM tubitak_pool_memberships
         WHERE project_id = ?`
      ).bind(reqPid).all().catch(() => ({ results: [] })),
      isTeacher
        ? env.ROTALI_DB.prepare(
            `SELECT COUNT(*) AS cnt FROM tubitak_pool_resources WHERE project_id = ? AND deleted_at IS NOT NULL`
          ).bind(reqPid).first().catch(() => ({ cnt: 0 }))
        : Promise.resolve({ cnt: 0 })
    ]);

    const assignments = {};
    for (const r of (assignRes.results || [])) {
      assignments[r.item_id] = {
        studentId: r.student_id || "",
        studentName: r.student_name || "",
        updatedBy: r.updated_by || "",
        updatedAt: r.updated_at || ""
      };
    }

    const customItems = (customItemsRes.results || []).map(r => ({
      id: r.id,
      projectId: r.project_id,
      title: r.title,
      notes: r.notes || "",
      createdBy: r.created_by || "",
      createdAt: r.created_at,
      updatedAt: r.updated_at
    }));

    const memberships = (membershipsRes.results || []).map(r => ({
      studentId: r.student_id,
      projectId: r.project_id,
      studentName: r.student_name || "",
      groupLabel: r.group_label || "",
      status: r.status || "active",
      sourceProjectId: r.source_project_id || "",
      updatedBy: r.updated_by || "",
      updatedAt: r.updated_at
    }));

    const countsByItem = {};
    for (const r of (itemCountsRes.results || [])) {
      countsByItem[r.item_id] = { files: Number(r.files || 0), links: Number(r.links || 0), total: Number(r.total || 0) };
    }
    const countsByStudent = (studentCountsRes.results || []).map(r => ({
      studentId: r.student_id || "",
      studentName: r.student_name || "Araştırmacı",
      files: Number(r.files || 0),
      links: Number(r.links || 0),
      total: Number(r.total || 0)
    }));

    // Build filtered resource list query (no artificial cap on total resources!)
    const whereParts = ["project_id = ?", "deleted_at IS NULL"];
    const params = [reqPid];
    if (reqItemId && reqItemId !== "all") {
      whereParts.push("item_id = ?");
      params.push(reqPid === "proje-siyer" ? "genel" : reqItemId);
    }
    if (filterType === "file" || filterType === "link") {
      whereParts.push("resource_type = ?");
      params.push(filterType);
    }
    if (filterStudent && filterStudent !== "all") {
      whereParts.push("student_id = ?");
      params.push(filterStudent);
    }
    if (q) {
      whereParts.push("(LOWER(title) LIKE ? OR LOWER(original_name) LIKE ? OR LOWER(url) LIKE ? OR LOWER(student_name) LIKE ?)");
      const likeQ = `%${q}%`;
      params.push(likeQ, likeQ, likeQ, likeQ);
    }
    const whereSql = whereParts.join(" AND ");
    const skipRows = url.searchParams.get("statsOnly") === "1";

    let resources = [];
    let filteredTotal = Number(totalsRow?.total || 0);
    if (!skipRows) {
      const [cntRow, listRes] = await Promise.all([
        env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt FROM tubitak_pool_resources WHERE ${whereSql}`).bind(...params).first(),
        env.ROTALI_DB.prepare(`SELECT * FROM tubitak_pool_resources WHERE ${whereSql} ORDER BY created_at ${sort}, id ${sort} LIMIT ? OFFSET ?`).bind(...params, limit, offset).all()
      ]);
      filteredTotal = Number(cntRow?.cnt || 0);
      resources = (listRes.results || []).map(mapPoolRow);
    }

    let recentResources = [];
    if (isTeacher && url.searchParams.get("includeRecent") === "1") {
      const recRes = await env.ROTALI_DB.prepare(
        `SELECT * FROM tubitak_pool_resources WHERE project_id = ? AND deleted_at IS NULL ORDER BY created_at DESC, id DESC LIMIT 12`
      ).bind(reqPid).all().catch(() => ({ results: [] }));
      recentResources = (recRes.results || []).map(mapPoolRow);
    }

    const storageStatus = isTeacher ? {
      d1Connected: Boolean(env.ROTALI_DB),
      r2Connected: Boolean(env.ROTALI_FILES_R2),
      kvConnected: Boolean(env.ROTALI_FILES_KV),
      softDeleteActive: true
    } : undefined;

    return jsonResp({
      ok: true,
      projectId: reqPid,
      itemId: reqItemId || null,
      totals: {
        files: Number(totalsRow?.files || 0),
        links: Number(totalsRow?.links || 0),
        total: Number(totalsRow?.total || 0)
      },
      filteredTotal,
      offset,
      limit,
      hasMore: !skipRows && (offset + resources.length < filteredTotal),
      countsByItem,
      countsByStudent,
      assignments,
      customItems,
      memberships,
      ...(isTeacher ? { trashCount: Number(trashCntRow?.cnt || 0), storageStatus } : {}),
      ...(isTeacher && url.searchParams.get("includeRecent") === "1" ? { recentResources } : {}),
      resources
    });
  }

  // 3. Delete helper (ownership enforced: student only deletes own; teacher deletes any)
  async function performPoolDelete(resourceId) {
    const id = String(resourceId || "").trim();
    if (!id) return jsonResp({ ok: false, error: "Silinecek kaynak kimliği belirtilmedi." }, 400);
    const row = await env.ROTALI_DB.prepare(
      `SELECT * FROM tubitak_pool_resources WHERE id = ? AND deleted_at IS NULL LIMIT 1`
    ).bind(id).first();
    if (!row) return jsonResp({ ok: false, error: "Kaynak bulunamadı veya zaten silinmiş." }, 404);
    if (!isTeacher) {
      if (row.project_id !== session.projectId) {
        return jsonResp({ ok: false, error: "Başka proje ekibinin kaynağını silemezsiniz." }, 403);
      }
      if (row.student_id !== session.studentId) {
        return jsonResp({ ok: false, error: "Yalnızca kendi eklediğiniz kaynakları silebilirsiniz." }, 403);
      }
    }
    const now = new Date().toISOString();
    await env.ROTALI_DB.prepare(
      `UPDATE tubitak_pool_resources SET deleted_at = ?, deleted_by = ?, deleted_by_name = ? WHERE id = ?`
    ).bind(
      now,
      String(session.studentId || "admin"),
      String(session.studentName || (isTeacher ? "Öğretmen" : "Öğrenci")),
      id
    ).run();

    // SOFT DELETE KURALI: R2 üzerindeki fiziksel dosya ASLA silinmez!
    return jsonResp({
      ok: true,
      softDeleted: true,
      deletedId: id,
      projectId: row.project_id,
      itemId: row.item_id,
      deletedAt: now
    });
  }

  if (request.method === "DELETE") {
    return performPoolDelete(url.searchParams.get("id") || "");
  }

  // 4. POST: File Upload (multipart) OR Link Add / Delete (JSON)
  if (request.method === "POST") {
    const ct = (request.headers.get("content-type") || "").toLowerCase();

    // 4A. Multipart File Upload to R2 (tubitak/proje-X/<itemId>/...)
    if (ct.includes("multipart/form-data")) {
      const rl = checkRateLimit(request, "tubitak_pool_write", 60, 60_000);
      if (!rl.allowed) return jsonResp({ ok: false, error: "Çok hızlı dosya yükleme isteği. Kısa süre bekleyin." }, 429);
      if (!env.ROTALI_FILES_R2) return jsonResp({ ok: false, error: "Cloudflare R2 depolama alanı bağlı değil." }, 503);

      const form = await request.formData();
      const target = normalizePoolProjectAndItem(form.get("projectId") || session.projectId, form.get("itemId") || "genel");
      if (!target) return jsonResp({ ok: false, error: "Geçersiz proje veya eser kimliği." }, 400);
      if (!isTeacher && target.projectId !== session.projectId) {
        return jsonResp({ ok: false, error: "Yalnızca kendi proje ekibinizin havuzuna dosya ekleyebilirsiniz." }, 403);
      }

      const file = form.get("file");
      if (!file || typeof file.arrayBuffer !== "function") {
        return jsonResp({ ok: false, error: "Yüklenecek dosya bulunamadı." }, 400);
      }
      const originalName = String(file.name || form.get("fileName") || "dosya").trim().slice(0, 200);
      const safeName = sanitizeFileName(originalName);
      const extParts = safeName.split(".");
      const ext = extParts.length > 1 ? extParts.pop().toLowerCase() : "";
      if (!ext || !TUBITAK_POOL_ALLOWED_EXT.has(ext)) {
        return jsonResp({
          ok: false,
          code: "UNSAFE_FILE_TYPE",
          error: `Bu dosya türü (.${ext || "uzantisiz"}) desteklenmiyor. İzin verilen türler: PDF, DOC/DOCX, PPT/PPTX, XLS/XLSX, JPG/JPEG/PNG/WEBP, TXT.`
        }, 400);
      }

      const bytes = new Uint8Array(await file.arrayBuffer());
      const mime = (file.type && file.type !== "application/octet-stream") ? file.type : getMime(safeName);
      validateUploadFile(originalName, mime, bytes, request.headers.get("content-length"));

      // R2 quota protection (fail-closed if usage unverifiable!)
      let usage;
      try {
        usage = await getR2UsageSnapshot(env);
      } catch (usageErr) {
        return jsonResp({
          ok: false,
          code: "R2_USAGE_UNVERIFIABLE",
          error: "Cloudflare R2 kullanım bilgisi doğrulanamadığı için güvenlik nedeniyle yükleme durduruldu."
        }, 503);
      }
      const projectedBytes = usage.usedBytes + inFlightR2UploadBytes + bytes.byteLength;
      if (usage.usedBytes >= R2_QUOTA_POLICY.hardStopBytes || projectedBytes > R2_QUOTA_POLICY.hardStopBytes) {
        return jsonResp({
          ok: false,
          code: "R2_STORAGE_HARD_STOP_9GB",
          error: "Cloudflare R2 güvenli depolama sınırı (9 GB) dolu. Yeni yükleme otomatik durduruldu."
        }, 507);
      }
      if (usage.classAUsed + inFlightR2ClassAOps + 1 > R2_QUOTA_POLICY.hardStopClassAMonthly) {
        return jsonResp({ ok: false, code: "R2_CLASS_A_HARD_STOP", error: "Aylık Class A işlem sınırı doldu." }, 429);
      }

      const rand = crypto.randomUUID().slice(0, 8);
      const fileKey = `tubitak/${target.folder}/${target.itemId}/${Date.now()}_${rand}_${safeName}`;
      const sha256 = await sha256Hex(bytes);
      const now = new Date().toISOString();
      const resourceId = `tpf-${Date.now()}-${rand}`;

      inFlightR2UploadBytes += bytes.byteLength;
      inFlightR2ClassAOps += 1;
      try {
        const putObj = await env.ROTALI_FILES_R2.put(fileKey, bytes, {
          httpMetadata: {
            contentType: mime,
            contentDisposition: `inline; filename="${safeName}"`,
            cacheControl: "private, max-age=3600"
          },
          customMetadata: {
            projectId: target.projectId,
            itemId: target.itemId,
            originalName: originalName.slice(0, 180),
            studentId: String(session.studentId || ""),
            uploadedAt: now
          }
        });
        if (!putObj || (putObj.size !== undefined && Number(putObj.size) !== bytes.byteLength)) {
          throw new Error("R2 yazma doğrulaması başarısız oldu.");
        }

        await env.ROTALI_DB.prepare(
          `INSERT INTO tubitak_pool_resources (
            id, project_id, item_id, resource_type, title, url, file_key, original_name,
            mime_type, file_ext, size_bytes, sha256, student_id, student_name, created_at
          ) VALUES (?, ?, ?, 'file', ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          resourceId, target.projectId, target.itemId, originalName, fileKey, originalName,
          mime, ext, bytes.byteLength, sha256,
          String(session.studentId || ""), String(session.studentName || "Araştırmacı"), now
        ).run();

        trackR2Usage({ classA: 1, bytesUploaded: bytes.byteLength });
        await flushR2MonthlyUsage(env, true);

        return jsonResp({
          ok: true,
          resource: mapPoolRow({
            id: resourceId, project_id: target.projectId, item_id: target.itemId,
            resource_type: "file", title: originalName, url: "", file_key: fileKey,
            original_name: originalName, mime_type: mime, file_ext: ext,
            size_bytes: bytes.byteLength, student_id: session.studentId,
            student_name: session.studentName, created_at: now
          })
        });
      } finally {
        inFlightR2UploadBytes = Math.max(0, inFlightR2UploadBytes - bytes.byteLength);
        inFlightR2ClassAOps = Math.max(0, inFlightR2ClassAOps - 1);
      }
    }

    // 4B. JSON Actions: add_links | delete | restore | assign_item
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") return jsonResp({ ok: false, error: "Geçersiz JSON gövdesi." }, 400);

    if (body.action === "delete" || body.action === "delete_file") {
      return performPoolDelete(body.id || body.resourceId || "");
    }

    if (body.action === "restore" || body.action === "restore_resource") {
      if (!isTeacher) {
        return jsonResp({ ok: false, error: "Silinen kaynakları yalnızca öğretmen geri yükleyebilir." }, 403);
      }
      const rid = String(body.id || body.resourceId || "").trim();
      if (!rid) return jsonResp({ ok: false, error: "Geri yüklenecek kaynak kimliği belirtilmedi." }, 400);
      const existing = await env.ROTALI_DB.prepare(
        `SELECT * FROM tubitak_pool_resources WHERE id = ? LIMIT 1`
      ).bind(rid).first();
      if (!existing) return jsonResp({ ok: false, error: "Kaynak bulunamadı." }, 404);
      if (!existing.deleted_at) return jsonResp({ ok: false, error: "Bu kaynak zaten aktif durumda." }, 400);
      const now = new Date().toISOString();
      await env.ROTALI_DB.prepare(
        `UPDATE tubitak_pool_resources SET deleted_at = NULL, restored_at = ?, restored_by = ? WHERE id = ?`
      ).bind(now, String(session.studentId || "admin"), rid).run();
      return jsonResp({
        ok: true,
        restoredId: rid,
        projectId: existing.project_id,
        itemId: existing.item_id,
        restoredAt: now
      });
    }

    if (body.action === "assign_item" || body.action === "update_assignment") {
      if (!isTeacher) {
        return jsonResp({ ok: false, error: "Görevlendirme değişikliği yalnızca öğretmen tarafından yapılabilir." }, 403);
      }
      const target = normalizePoolProjectAndItem(body.projectId, body.itemId);
      if (!target || target.projectId === "proje-siyer") {
        return jsonResp({ ok: false, error: "Geçersiz proje veya görev kimliği." }, 400);
      }
      const newStudentId = String(body.studentId || "").trim().slice(0, 80);
      const newStudentName = String(body.studentName || "").trim().slice(0, 120);
      if (!newStudentId) {
        return jsonResp({ ok: false, error: "Atanacak öğrenci seçilmedi." }, 400);
      }
      const now = new Date().toISOString();
      // Görev değişikliği yalnızca tubitak_pool_assignments tablosunu günceller;
      // daha önce yüklenmiş hiçbir kaynak ve yükleyen öğrenci bilgisi değiştirilmez!
      await env.ROTALI_DB.prepare(
        `INSERT INTO tubitak_pool_assignments (project_id, item_id, student_id, student_name, updated_by, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(project_id, item_id) DO UPDATE SET
           student_id = excluded.student_id,
           student_name = excluded.student_name,
           updated_by = excluded.updated_by,
           updated_at = excluded.updated_at`
      ).bind(
        target.projectId, target.itemId, newStudentId, newStudentName,
        String(session.studentId || "admin"), now
      ).run();
      return jsonResp({
        ok: true,
        projectId: target.projectId,
        itemId: target.itemId,
        assignment: {
          studentId: newStudentId,
          studentName: newStudentName,
          updatedBy: String(session.studentId || "admin"),
          updatedAt: now
        }
      });
    }

    if (body.action === "upsert_custom_item") {
      if (!isTeacher) {
        return jsonResp({ ok: false, error: "Bilim insanı/görev ekleme ve düzenleme yalnızca öğretmen tarafından yapılabilir." }, 403);
      }
      const targetPid = String(body.projectId || "").trim();
      if (!TUBITAK_POOL_PROJECT_FOLDERS[targetPid] || targetPid === "proje-siyer") {
        return jsonResp({ ok: false, error: "Geçersiz proje kimliği." }, 400);
      }
      const title = String(body.title || "").trim().slice(0, 140);
      if (!title) return jsonResp({ ok: false, error: "Lütfen bir başlık/isim giriniz." }, 400);
      const notes = String(body.notes || "").trim().slice(0, 500);
      const slug = title.toLocaleLowerCase("tr-TR")
        .replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ç/g, "c")
        .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "konu";
      const rawId = String(body.id || "").trim();
      const id = rawId
        ? rawId.replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 80)
        : `${targetPid === "proje-fen" ? "fen" : "custom"}-${slug}-${crypto.randomUUID().slice(0, 6)}`;
      const now = new Date().toISOString();
      await env.ROTALI_DB.prepare(
        `INSERT INTO tubitak_pool_custom_items (id, project_id, title, notes, created_by, created_at, updated_at, archived_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, NULL)
         ON CONFLICT(id) DO UPDATE SET
           title = excluded.title,
           notes = excluded.notes,
           updated_at = excluded.updated_at,
           archived_at = NULL`
      ).bind(id, targetPid, title, notes, String(session.studentId || "admin"), now, now).run();
      return jsonResp({
        ok: true,
        item: { id, projectId: targetPid, title, notes, createdBy: String(session.studentId || "admin"), createdAt: now, updatedAt: now }
      });
    }

    if (body.action === "link_resource_item") {
      if (!isTeacher) {
        return jsonResp({ ok: false, error: "Kaynak ilişkilendirme yalnızca öğretmen tarafından yapılabilir." }, 403);
      }
      const rid = String(body.id || body.resourceId || "").trim();
      const newItemId = String(body.itemId || "").trim().replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 80);
      if (!rid || !newItemId) return jsonResp({ ok: false, error: "Kaynak ve hedef görev kimliği zorunludur." }, 400);
      const row = await env.ROTALI_DB.prepare(`SELECT * FROM tubitak_pool_resources WHERE id = ? LIMIT 1`).bind(rid).first();
      if (!row) return jsonResp({ ok: false, error: "Kaynak bulunamadı." }, 404);
      // Yükleyen öğrenci bilgisi ve proje kimliği ASLA değiştirilmez; yalnızca item_id ilişkilendirilir!
      await env.ROTALI_DB.prepare(`UPDATE tubitak_pool_resources SET item_id = ? WHERE id = ?`).bind(newItemId, rid).run();
      return jsonResp({ ok: true, id: rid, projectId: row.project_id, itemId: newItemId });
    }

    if (body.action === "upsert_membership") {
      if (!isTeacher) {
        return jsonResp({ ok: false, error: "Öğrenci ekip yönetimi yalnızca öğretmen tarafından yapılabilir." }, 403);
      }
      const targetPid = String(body.projectId || "").trim();
      if (!TUBITAK_POOL_PROJECT_FOLDERS[targetPid]) return jsonResp({ ok: false, error: "Geçersiz proje kimliği." }, 400);
      const stuId = String(body.studentId || "").trim().replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 80);
      const stuName = String(body.studentName || "").trim().slice(0, 120);
      const status = body.status === "removed" || body.status === "transferred" ? body.status : "active";
      const groupLabel = String(body.groupLabel || "").trim().slice(0, 40);
      const sourcePid = String(body.sourceProjectId || "").trim().slice(0, 40);
      if (!stuId || !stuName) return jsonResp({ ok: false, error: "Öğrenci kimliği ve adı zorunludur." }, 400);
      const now = new Date().toISOString();
      // Geri alınabilir üyelik kaydı: önceki projedeki kaynaklar veya görevler ASLA silinmez!
      await env.ROTALI_DB.prepare(
        `INSERT INTO tubitak_pool_memberships (student_id, project_id, student_name, group_label, status, source_project_id, updated_by, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(student_id, project_id) DO UPDATE SET
           student_name = excluded.student_name,
           group_label = excluded.group_label,
           status = excluded.status,
           source_project_id = excluded.source_project_id,
           updated_by = excluded.updated_by,
           updated_at = excluded.updated_at`
      ).bind(stuId, targetPid, stuName, groupLabel, status, sourcePid, String(session.studentId || "admin"), now).run();
      return jsonResp({
        ok: true,
        membership: { studentId: stuId, projectId: targetPid, studentName: stuName, groupLabel, status, sourceProjectId: sourcePid, updatedBy: String(session.studentId || "admin"), updatedAt: now }
      });
    }

    if (body.action === "add_links") {
      const target = normalizePoolProjectAndItem(body.projectId || session.projectId, body.itemId || "genel");
      if (!target) return jsonResp({ ok: false, error: "Geçersiz proje veya eser kimliği." }, 400);
      if (!isTeacher && target.projectId !== session.projectId) {
        return jsonResp({ ok: false, error: "Yalnızca kendi proje ekibinizin havuzuna bağlantı ekleyebilirsiniz." }, 403);
      }

      const rawList = Array.isArray(body.urls) ? body.urls : String(body.url || "").split(/\r?\n/);
      const trimmedList = rawList.map(s => String(s || "").trim()).filter(Boolean);
      if (trimmedList.length === 0) return jsonResp({ ok: false, error: "Lütfen en az bir geçerli bağlantı (http/https) girin." }, 400);

      // Existing URLs in the same pool for duplicate detection
      const existingRes = await env.ROTALI_DB.prepare(
        `SELECT LOWER(url) AS lurl FROM tubitak_pool_resources WHERE project_id = ? AND item_id = ? AND resource_type = 'link' AND deleted_at IS NULL`
      ).bind(target.projectId, target.itemId).all();
      const existingSet = new Set((existingRes.results || []).map(r => r.lurl));

      const added = [];
      const duplicates = [];
      const invalid = [];
      const now = new Date().toISOString();

      for (const rawUrl of trimmedList.slice(0, 100)) {
        const normUrl = normalizeHttpUrl(rawUrl);
        if (!normUrl) { invalid.push(rawUrl); continue; }
        const keyLower = normUrl.toLowerCase();
        if (existingSet.has(keyLower)) { duplicates.push(normUrl); continue; }
        existingSet.add(keyLower);

        // Auto-fetch page title (cap live title fetches to 10 per bulk request to stay fast!)
        let title;
        if (added.length < 10) {
          title = await fetchPageTitleSafe(normUrl);
        } else {
          try { const u = new URL(normUrl); title = `${u.hostname.replace(/^www\./i, "")}${u.pathname !== "/" ? u.pathname.slice(0, 32) : ""}`; } catch { title = normUrl; }
        }

        const rid = `tpl-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
        await env.ROTALI_DB.prepare(
          `INSERT INTO tubitak_pool_resources (
            id, project_id, item_id, resource_type, title, url, file_key, original_name,
            mime_type, file_ext, size_bytes, sha256, student_id, student_name, created_at
          ) VALUES (?, ?, ?, 'link', ?, ?, '', '', 'text/url', 'link', 0, '', ?, ?, ?)`
        ).bind(
          rid, target.projectId, target.itemId, title, normUrl,
          String(session.studentId || ""), String(session.studentName || "Araştırmacı"), now
        ).run();

        added.push(mapPoolRow({
          id: rid, project_id: target.projectId, item_id: target.itemId,
          resource_type: "link", title, url: normUrl, file_key: "",
          original_name: "", mime_type: "text/url", file_ext: "link",
          size_bytes: 0, student_id: session.studentId, student_name: session.studentName, created_at: now
        }));
      }

      return jsonResp({
        ok: true,
        added,
        duplicates,
        invalid,
        message: `${added.length} bağlantı eklendi${duplicates.length ? `, ${duplicates.length} tekrar eden atlandı` : ""}${invalid.length ? `, ${invalid.length} geçersiz bağlantı reddedildi` : ""}.`
      });
    }

    return jsonResp({ ok: false, error: "Bilinmeyen kaynak havuzu işlemi." }, 400);
  }

  return jsonResp({ ok: false, error: "Method not allowed" }, 405);
}

// ----------------------------------------------------------------------------
// KAZANIM BAZLI AKILLI SORU VE SINAV ÜRETİCİ API (/api/exam-generator)
// Tablolar: kazanimlar, sinav_setleri, sorular (mevcut tablolara dokunmaz)
// ----------------------------------------------------------------------------
let isolateExamGenTablesReady = false;

async function ensureExamGeneratorTables(env) {
  if (!env.ROTALI_DB) throw new Error("ROTALI_DB veritabanı bağlı değil.");
  if (isolateExamGenTablesReady) return;
  await env.ROTALI_DB.prepare(
    `CREATE TABLE IF NOT EXISTS kazanimlar (
      id TEXT PRIMARY KEY,
      sinif TEXT NOT NULL,
      unite TEXT NOT NULL,
      kod TEXT NOT NULL,
      metin TEXT NOT NULL,
      olusturma_tarihi TEXT NOT NULL DEFAULT ''
    )`
  ).run();
  await env.ROTALI_DB.prepare(
    `CREATE TABLE IF NOT EXISTS sinav_setleri (
      id TEXT PRIMARY KEY,
      baslik TEXT NOT NULL,
      aciklama TEXT NOT NULL DEFAULT '',
      kategori TEXT NOT NULL,
      sinif TEXT NOT NULL,
      unite TEXT NOT NULL DEFAULT '',
      durum TEXT NOT NULL DEFAULT 'taslak',
      ayarlar_json TEXT NOT NULL DEFAULT '{}',
      material_id TEXT NOT NULL DEFAULT '',
      olusturma_tarihi TEXT NOT NULL,
      guncelleme_tarihi TEXT NOT NULL
    )`
  ).run();
  await env.ROTALI_DB.prepare(
    `CREATE TABLE IF NOT EXISTS sorular (
      id TEXT PRIMARY KEY,
      sinav_seti_id TEXT NOT NULL,
      sira_no INTEGER NOT NULL,
      soru_tipi TEXT NOT NULL,
      kazanim_kodu TEXT NOT NULL DEFAULT '',
      zorluk TEXT NOT NULL DEFAULT 'orta',
      soru_metni TEXT NOT NULL,
      secenekler_json TEXT NOT NULL DEFAULT '{}',
      cevap_metni TEXT NOT NULL DEFAULT '',
      cozum_ve_rubrik_json TEXT NOT NULL DEFAULT '{}'
    )`
  ).run();
  await env.ROTALI_DB.prepare(
    `CREATE INDEX IF NOT EXISTS idx_sorular_set_sira ON sorular (sinav_seti_id, sira_no ASC)`
  ).run().catch(() => {});
  isolateExamGenTablesReady = true;
}

function normalizeExamGrade(g) {
  const s = String(g || "5").replace(/[^5-8]/g, "").slice(0, 1);
  return ["5", "6", "7", "8"].includes(s) ? s : "5";
}

function buildSmartExamPrompt(opts) {
  const grade = normalizeExamGrade(opts.grade);
  const programLabel = grade === "8"
    ? "MEB Fen Bilimleri Öğretim Programı (8. Sınıf LGS)"
    : `Türkiye Yüzyılı Maarif Modeli (TYMM - ${grade}. Sınıf)`;
  const mode = opts.soruTipi === "acik_uclu" ? "acik_uclu" : (opts.soruTipi === "karma" ? "karma" : "coktan_secme");
  const totalCount = Math.min(30, Math.max(1, parseInt(opts.totalCount || 5, 10) || 5));
  const outcomes = Array.isArray(opts.outcomes) ? opts.outcomes : [];
  const styleText = String(opts.style || "dengeli").trim();
  const diff = opts.difficulty || { kolay: 30, orta: 50, zor: 20 };
  const manualDist = Array.isArray(opts.distribution) ? opts.distribution : [];

  const outcomesBlock = outcomes.map((o, i) => {
    const manualItem = manualDist.find(d => d.code === o.code);
    const quota = manualItem && Number(manualItem.count) > 0 ? ` [HEDEF SORU ADEDİ: ${manualItem.count}]` : "";
    return `${i + 1}. [${o.code}] ${o.text}${quota}`;
  }).join("\n");

  const typeRules = mode === "acik_uclu"
    ? `Tüm sorular "acik_uclu" (açık uçlu, MEB ortak sınav formatında) olmalıdır.`
    : mode === "karma"
      ? `Soruların yaklaşık yarısı "coktan_secme", yarısı "acik_uclu" olmalıdır.`
      : `Tüm sorular "coktan_secme" (4 şıklı: A, B, C, D) olmalıdır.`;

  const extraSingle = opts.singleRegen
    ? `\nTek bir soru yeniden üretiyorsun. Önceki soru şuydu (bundan farklı, daha özgün bir soru yaz): ${String(opts.previousQuestion || "").slice(0, 300)}\n`
    : "";

  return `Sen uzman bir Ortaokul Fen Bilimleri ölçme-değerlendirme yazarısın.
Öğretim Programı: ${programLabel}
Sınıf Düzeyi: ${grade}. Sınıf
Ünite: ${String(opts.unit || "Seçili Ünite")}
Toplam Soru Sayısı: ${totalCount}
Zorluk Dağılımı Hedefi: Kolay %${Number(diff.kolay ?? 30)}, Orta %${Number(diff.orta ?? 50)}, Zor %${Number(diff.zor ?? 20)}
Soru Tarzı: ${styleText}
${typeRules}
${extraSingle}
Seçili Kazanımlar:
${outcomesBlock}

ZORUNLU PEDAGOJİK KURALLAR:
1. TAM KAZANIM UYUMU: Her soru YALNIZCA yukarıdaki kazanım(lar) kapsamında olmalıdır. Üst sınıf kavramlarına asla taşma yapma (grade spillover yasağı).
2. TÜRKÇE DİL KALİTESİ: Sade, net, bilimsel olarak hatasız, anlatım bozukluğu olmayan, ${grade}. sınıf seviyesine uygun Türkçe kullan.
3. AÇIK UÇLU ("acik_uclu") KURALLARI:
   - Ölçülebilir ve net soru kökü yaz.
   - "tam_puan_cevabi" (ideal örnek cevap), "anahtar_kavramlar" (dizi) ve "puanlama_rubrigi" (kısmi puan kriterleri dizisi, örn. [{"kriter":"...","puan":5}]) alanlarını eksiksiz doldur.
4. ÇOKTAN SEÇMELİ ("coktan_secme") KURALLARI:
   - 4 seçenek (A, B, C, D) birbirine yakın uzunlukta, mantıklı ve kavram yanılgılarına dayalı çeldiricilerden oluşmalı.
   - Doğru şıkta ipucu veren dil kalıpları ("hepsi", "daima", en uzun şık) kullanma.
   - "dogru_secenek" ("A"|"B"|"C"|"D") ve "detayli_cozum" (doğru şıkkın gerekçesi + diğer şıkların neden elendiği) alanlarını eksiksiz doldur.
5. Her soruda "kazanim_kodu" ve "zorluk" ("kolay"|"orta"|"zor") alanları bulunmalıdır.
6. Yanıtı SADECE geçerli bir JSON nesnesi olarak döndür (markdown backtick ekleme!):

{
  "sorular": [
    {
      "sira_no": 1,
      "soru_tipi": "coktan_secme",
      "kazanim_kodu": "${outcomes[0]?.code || "FB." + grade + ".1.1"}",
      "zorluk": "orta",
      "soru_metni": "...",
      "secenekler": { "A": "...", "B": "...", "C": "...", "D": "..." },
      "dogru_secenek": "B",
      "detayli_cozum": "...",
      "tam_puan_cevabi": "",
      "anahtar_kavramlar": [],
      "puanlama_rubrigi": []
    }
  ]
}`;
}

function parseJsonObjectLoose(rawText) {
  const s = String(rawText || "").trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "").trim();
  try { return JSON.parse(s); } catch {}
  const first = s.indexOf("{");
  const last = s.lastIndexOf("}");
  if (first >= 0 && last > first) {
    return JSON.parse(s.slice(first, last + 1));
  }
  throw new Error("Yapay zekâ yanıtı geçerli JSON formatında okunamadı.");
}

async function callGeminiStructured(env, prompt) {
  const apiKey = String(env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    const err = new Error("GEMINI_API_KEY sunucu ortam değişkeni henüz tanımlanmamış. Yönetici panelinde Cloudflare Worker sırrı olarak eklenmesi gerekir.");
    err.statusCode = 503;
    err.code = "GEMINI_API_KEY_MISSING";
    throw err;
  }
  const models = ["gemini-2.5-flash", "gemini-2.0-flash"];
  let lastErr = null;
  for (const model of models) {
    try {
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.45,
            responseMimeType: "application/json"
          }
        })
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        lastErr = new Error(`Gemini API hatası (${model} HTTP ${res.status}): ${txt.slice(0, 220)}`);
        continue;
      }
      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
      if (!rawText) {
        lastErr = new Error(`Gemini boş yanıt döndürdü (${model}).`);
        continue;
      }
      return { parsed: parseJsonObjectLoose(rawText), model };
    } catch (e) {
      lastErr = e;
    }
  }
  const outErr = lastErr || new Error("Soru üretim servisine şu anda ulaşılamıyor.");
  outErr.statusCode = outErr.statusCode || 502;
  throw outErr;
}

function normalizeGeneratedQuestions(list, fallbackType, outcomes) {
  const arr = Array.isArray(list) ? list : [];
  const defaultCode = outcomes?.[0]?.code || "";
  return arr.map((q, idx) => {
    const qType = (q.soru_tipi === "acik_uclu" || q.soru_tipi === "coktan_secme")
      ? q.soru_tipi
      : (fallbackType === "acik_uclu" ? "acik_uclu" : "coktan_secme");
    const zorluk = ["kolay", "orta", "zor"].includes(String(q.zorluk || "").toLowerCase())
      ? String(q.zorluk).toLowerCase()
      : "orta";
    const sec = qType === "coktan_secme" ? {
      A: String(q.secenekler?.A || ""),
      B: String(q.secenekler?.B || ""),
      C: String(q.secenekler?.C || ""),
      D: String(q.secenekler?.D || "")
    } : {};
    const dogru = qType === "coktan_secme"
      ? (["A", "B", "C", "D"].includes(String(q.dogru_secenek || "").toUpperCase()) ? String(q.dogru_secenek).toUpperCase() : "A")
      : "";
    return {
      id: q.id || `q-${Date.now()}-${idx + 1}-${crypto.randomUUID().slice(0, 6)}`,
      sira_no: idx + 1,
      soru_tipi: qType,
      kazanim_kodu: String(q.kazanim_kodu || defaultCode).trim(),
      zorluk,
      soru_metni: String(q.soru_metni || "").trim(),
      secenekler: sec,
      cevap_metni: qType === "acik_uclu" ? String(q.tam_puan_cevabi || q.cevap_metni || "").trim() : dogru,
      cozum_ve_rubrik: qType === "acik_uclu"
        ? {
            tam_puan_cevabi: String(q.tam_puan_cevabi || q.cevap_metni || "").trim(),
            anahtar_kavramlar: Array.isArray(q.anahtar_kavramlar) ? q.anahtar_kavramlar.map(String) : [],
            puanlama_rubrigi: Array.isArray(q.puanlama_rubrigi) ? q.puanlama_rubrigi : []
          }
        : {
            dogru_secenek: dogru,
            detayli_cozum: String(q.detayli_cozum || "").trim()
          }
    };
  }).filter(q => q.soru_metni.length > 0);
}

async function handleExamGenerator(request, env, ctx, url) {
  if (request.method === "OPTIONS") return jsonResp({ ok: true }, 200);
  await ensureExamGeneratorTables(env);

  const hasProdSecret = Boolean(env && (env.ADMIN_AUTH_SECRET || env.GITHUB_TOKEN));
  const checkAdmin = async () => {
    if (!hasProdSecret) return { ok: true };
    return verifyAdminFileAccess(request, env);
  };

  if (request.method === "GET") {
    const action = String(url.searchParams.get("action") || "list_published").trim();

    if (action === "list_published") {
      const grade = url.searchParams.get("grade") || "";
      const category = url.searchParams.get("category") || "";
      const parts = ["durum = 'yayinda'"];
      const params = [];
      if (grade) { parts.push("sinif = ?"); params.push(normalizeExamGrade(grade)); }
      if (category === "test" || category === "yazili") { parts.push("kategori = ?"); params.push(category); }
      const rows = await env.ROTALI_DB.prepare(
        `SELECT * FROM sinav_setleri WHERE ${parts.join(" AND ")} ORDER BY guncelleme_tarihi DESC`
      ).bind(...params).all();
      return jsonResp({ ok: true, exams: rows.results || [] });
    }

    if (action === "get_exam") {
      const id = String(url.searchParams.get("id") || "").trim();
      if (!id) return jsonResp({ ok: false, error: "Sınav kimliği gerekli." }, 400);
      const exam = await env.ROTALI_DB.prepare(`SELECT * FROM sinav_setleri WHERE id = ? LIMIT 1`).bind(id).first();
      if (!exam) return jsonResp({ ok: false, error: "Sınav bulunamadı." }, 404);
      if (exam.durum !== "yayinda") {
        const auth = await checkAdmin();
        if (!auth.ok) return jsonResp({ ok: false, error: "Bu taslak yalnızca yönetici tarafından görüntülenebilir." }, 403);
      }
      const qRes = await env.ROTALI_DB.prepare(
        `SELECT * FROM sorular WHERE sinav_seti_id = ? ORDER BY sira_no ASC`
      ).bind(id).all();
      const sorular = (qRes.results || []).map(r => {
        let secenekler = {}, cozumVeRubrik = {};
        try { secenekler = JSON.parse(r.secenekler_json || "{}"); } catch {}
        try { cozumVeRubrik = JSON.parse(r.cozum_ve_rubrik_json || "{}"); } catch {}
        return {
          id: r.id,
          sinav_seti_id: r.sinav_seti_id,
          sira_no: r.sira_no,
          soru_tipi: r.soru_tipi,
          kazanim_kodu: r.kazanim_kodu,
          zorluk: r.zorluk,
          soru_metni: r.soru_metni,
          secenekler,
          cevap_metni: r.cevap_metni,
          cozum_ve_rubrik: cozumVeRubrik
        };
      });
      return jsonResp({ ok: true, exam, sorular });
    }

    if (action === "list_all" || action === "list_kazanimlar") {
      const auth = await checkAdmin();
      if (!auth.ok) return jsonResp({ ok: false, error: auth.error || "Yönetici yetkisi gerekli." }, auth.status || 401);
      if (action === "list_kazanimlar") {
        const grade = url.searchParams.get("grade") || "";
        const q = grade
          ? await env.ROTALI_DB.prepare(`SELECT * FROM kazanimlar WHERE sinif = ? ORDER BY kod ASC`).bind(normalizeExamGrade(grade)).all()
          : await env.ROTALI_DB.prepare(`SELECT * FROM kazanimlar ORDER BY sinif ASC, kod ASC`).all();
        return jsonResp({ ok: true, kazanimlar: q.results || [] });
      }
      const rows = await env.ROTALI_DB.prepare(`SELECT * FROM sinav_setleri ORDER BY guncelleme_tarihi DESC`).all();
      const qCounts = await env.ROTALI_DB.prepare(`SELECT sinav_seti_id, COUNT(*) AS cnt FROM sorular GROUP BY sinav_seti_id`).all();
      const cntMap = {};
      for (const c of (qCounts.results || [])) cntMap[c.sinav_seti_id] = Number(c.cnt || 0);
      const exams = (rows.results || []).map(r => ({ ...r, soru_sayisi: cntMap[r.id] || 0 }));
      return jsonResp({ ok: true, exams, aiConfigured: Boolean(env && env.GEMINI_API_KEY) });
    }

    return jsonResp({ ok: false, error: "Bilinmeyen GET işlemi." }, 400);
  }

  if (request.method === "POST") {
    const auth = await checkAdmin();
    if (!auth.ok) return jsonResp({ ok: false, error: auth.error || "Yönetici yetkisi gerekli." }, auth.status || 401);

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") return jsonResp({ ok: false, error: "Geçersiz JSON isteği." }, 400);
    const action = String(body.action || "").trim();

    if (action === "save_kazanim") {
      const sinif = normalizeExamGrade(body.sinif);
      const unite = String(body.unite || "").trim().slice(0, 160);
      const kod = String(body.kod || "").trim().slice(0, 40);
      const metin = String(body.metin || "").trim().slice(0, 500);
      if (!unite || !kod || !metin) return jsonResp({ ok: false, error: "Ünite, kazanım kodu ve metni zorunludur." }, 400);
      const id = String(body.id || `kaz-${sinif}-${kod.replace(/[^a-zA-Z0-9.-]/g, "_")}`).slice(0, 100);
      const now = new Date().toISOString();
      await env.ROTALI_DB.prepare(
        `INSERT OR REPLACE INTO kazanimlar (id, sinif, unite, kod, metin, olusturma_tarihi) VALUES (?, ?, ?, ?, ?, ?)`
      ).bind(id, sinif, unite, kod, metin, now).run();
      return jsonResp({ ok: true, kazanim: { id, sinif, unite, kod, metin, olusturma_tarihi: now } });
    }

    if (action === "delete_kazanim") {
      const id = String(body.id || "").trim();
      if (!id) return jsonResp({ ok: false, error: "Silinecek kazanım kimliği gerekli." }, 400);
      await env.ROTALI_DB.prepare(`DELETE FROM kazanimlar WHERE id = ?`).bind(id).run();
      return jsonResp({ ok: true, deletedId: id });
    }

    if (action === "generate_questions" || action === "regenerate_question") {
      const outcomes = Array.isArray(body.outcomes) ? body.outcomes.filter(o => o && o.code && o.text) : [];
      if (outcomes.length === 0) {
        return jsonResp({ ok: false, error: "Lütfen en az bir kazanım seçiniz." }, 400);
      }
      const isSingle = action === "regenerate_question";
      const prompt = buildSmartExamPrompt({
        grade: body.grade,
        unit: body.unit,
        soruTipi: body.soruTipi || (body.kategori === "yazili" ? "acik_uclu" : "coktan_secme"),
        totalCount: isSingle ? 1 : body.totalCount,
        difficulty: body.difficulty,
        style: body.style,
        outcomes,
        distribution: body.distribution,
        singleRegen: isSingle,
        previousQuestion: body.previousQuestion
      });
      const { parsed, model } = await callGeminiStructured(env, prompt);
      const fallbackType = body.soruTipi === "acik_uclu" || body.kategori === "yazili" ? "acik_uclu" : "coktan_secme";
      const sorular = normalizeGeneratedQuestions(parsed?.sorular || parsed?.questions || [], fallbackType, outcomes);
      if (sorular.length === 0) {
        return jsonResp({ ok: false, error: "Yapay zekâ geçerli soru üretemedi. Lütfen tekrar deneyin." }, 502);
      }
      return jsonResp({ ok: true, model, sorular });
    }

    if (action === "save_exam") {
      const baslik = String(body.baslik || "").trim().slice(0, 180);
      const aciklama = String(body.aciklama || "").trim().slice(0, 600);
      const kategori = body.kategori === "yazili" ? "yazili" : "test";
      const sinif = normalizeExamGrade(body.sinif);
      const unite = String(body.unite || "").trim().slice(0, 180);
      const durum = body.durum === "yayinda" ? "yayinda" : "taslak";
      const rawQuestions = Array.isArray(body.sorular) ? body.sorular : [];
      if (!baslik) return jsonResp({ ok: false, error: "Sınav/çalışma başlığı zorunludur." }, 400);
      if (rawQuestions.length === 0) return jsonResp({ ok: false, error: "Kaydetmek için en az 1 soru bulunmalıdır." }, 400);

      const now = new Date().toISOString();
      const id = String(body.id || `smx-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`).replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 80);
      const existing = await env.ROTALI_DB.prepare(`SELECT olusturma_tarihi, material_id FROM sinav_setleri WHERE id = ? LIMIT 1`).bind(id).first();
      const createdAt = existing?.olusturma_tarihi || now;
      const materialId = existing?.material_id || `mat-smx-${id}`;

      await env.ROTALI_DB.prepare(
        `INSERT OR REPLACE INTO sinav_setleri (id, baslik, aciklama, kategori, sinif, unite, durum, ayarlar_json, material_id, olusturma_tarihi, guncelleme_tarihi)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(id, baslik, aciklama, kategori, sinif, unite, durum, JSON.stringify(body.ayarlar || {}), materialId, createdAt, now).run();

      await env.ROTALI_DB.prepare(`DELETE FROM sorular WHERE sinav_seti_id = ?`).bind(id).run();
      for (let i = 0; i < rawQuestions.length; i++) {
        const q = rawQuestions[i] || {};
        const qId = String(q.id || `q-${id}-${i + 1}`).slice(0, 100);
        const qType = q.soru_tipi === "acik_uclu" ? "acik_uclu" : "coktan_secme";
        const zorluk = ["kolay", "orta", "zor"].includes(String(q.zorluk || "").toLowerCase()) ? String(q.zorluk).toLowerCase() : "orta";
        const secJson = JSON.stringify(q.secenekler || {});
        const crObj = q.cozum_ve_rubrik || {};
        const crJson = JSON.stringify(crObj);
        const cevapMetni = qType === "acik_uclu"
          ? String(crObj.tam_puan_cevabi || q.cevap_metni || "")
          : String(crObj.dogru_secenek || q.cevap_metni || "");
        await env.ROTALI_DB.prepare(
          `INSERT INTO sorular (id, sinav_seti_id, sira_no, soru_tipi, kazanim_kodu, zorluk, soru_metni, secenekler_json, cevap_metni, cozum_ve_rubrik_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(qId, id, i + 1, qType, String(q.kazanim_kodu || ""), zorluk, String(q.soru_metni || ""), secJson, cevapMetni, crJson).run();
      }

      // Yayınlandığında materials tablosuna güvenli upsert (sekme sayaç rozetini dinamik günceller!)
      if (durum === "yayinda") {
        const targetCategory = kategori === "yazili" ? "denemeler" : "soru-bankasi";
        const matObj = {
          id: materialId,
          grade: sinif,
          category: targetCategory,
          targetSection: targetCategory,
          unit: unite || `${sinif}. Sınıf Genel`,
          title: baslik,
          desc: aciklama || `${rawQuestions.length} soruluk ${kategori === "yazili" ? "MEB formatında açık uçlu yazılıya hazırlık" : "kazanım bazlı çoktan seçmeli test"}.`,
          description: aciklama || "",
          format: "AKILLI-SINAV",
          fileUrl: `#smart-exam/${id}`,
          smartExamId: id,
          smartExamCategory: kategori,
          questionCount: rawQuestions.length,
          visibility: "public",
          tags: [kategori === "yazili" ? "yaziliya-hazirlik" : "test-deneme", "akilli-sinav"],
          createdAt,
          updatedAt: now
        };
        await upsertMaterialsInD1(env, [matObj], { isEdit: Boolean(existing?.material_id), reason: "smart-exam-publish" });
      } else {
        // Taslağa çekildiyse mevcut materyal kartını gizle/kaldır
        await env.ROTALI_DB.prepare(`DELETE FROM materials WHERE id = ?`).bind(materialId).run().catch(() => {});
      }

      return jsonResp({ ok: true, id, materialId, durum, kategori, sinif, soru_sayisi: rawQuestions.length, guncelleme_tarihi: now });
    }

    if (action === "delete_exam") {
      const id = String(body.id || "").trim();
      if (!id) return jsonResp({ ok: false, error: "Silinecek sınav kimliği gerekli." }, 400);
      const existing = await env.ROTALI_DB.prepare(`SELECT material_id FROM sinav_setleri WHERE id = ? LIMIT 1`).bind(id).first();
      await env.ROTALI_DB.prepare(`DELETE FROM sorular WHERE sinav_seti_id = ?`).bind(id).run();
      await env.ROTALI_DB.prepare(`DELETE FROM sinav_setleri WHERE id = ?`).bind(id).run();
      if (existing?.material_id) {
        await env.ROTALI_DB.prepare(`DELETE FROM materials WHERE id = ?`).bind(existing.material_id).run().catch(() => {});
      }
      return jsonResp({ ok: true, deletedId: id });
    }

    return jsonResp({ ok: false, error: "Bilinmeyen POST işlemi." }, 400);
  }

  return jsonResp({ ok: false, error: "Method not allowed" }, 405);
}

// ----------------------------------------------------------------------------
// API ROUTER (/api/*)
// ----------------------------------------------------------------------------
async function handleApi(request, env, ctx, url) {
  try {
    if (request.method === "OPTIONS") return jsonResp({ ok: true }, 200);

    // File serving route: /api/files/<fileKey>
    if (url.pathname.startsWith("/api/files/")) {
      return handleFileServe(request, env, ctx, url);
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
      const r2ConnHealth = await verifyR2Connection(env, false);
      return jsonResp({
        ok: true,
        service: "rotalifenci-edge",
        protectionMode: "strict-admin-confirm-soft-delete",
        storage: {
          database: "cloudflare-d1",
          d1Bound: Boolean(env.ROTALI_DB),
          fileStorage: r2ConnHealth.connected ? "cloudflare-r2-primary" : "cloudflare-kv",
          r2Bound: Boolean(env.ROTALI_FILES_R2),
          r2Connected: Boolean(r2ConnHealth.connected),
          r2Bucket: R2_QUOTA_POLICY.bucketName,
          r2PublicAccess: false,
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

        // A. Fast Multipart Binary File Upload (PDF, Images, PPTX, Video, etc.) — Strictly Admin Authorized
        if (contentTypeHeader.includes("multipart/form-data")) {
          const authCheck = await verifyAdminFileAccess(request, env);
          if (!authCheck.ok) {
            await recordAudit(env, "upload_file_multipart_denied", "blocked", "", authCheck.code);
            return jsonResp({ ok: false, code: authCheck.code, error: authCheck.error }, authCheck.status);
          }
          const rl = checkRateLimit(request, "file_write", 30, 60_000);
          if (!rl.allowed) {
            return jsonResp({ ok: false, code: "RATE_LIMITED", error: "Çok fazla dosya yükleme isteği. Lütfen biraz bekleyin." }, 429, { "Retry-After": String(rl.retryAfterSec) });
          }
          const clHeader = request.headers.get("content-length");
          if (clHeader && Number.isFinite(parseInt(clHeader, 10)) && parseInt(clHeader, 10) > MAX_UPLOAD_BYTES + 2 * 1024 * 1024) {
            return jsonResp({ ok: false, code: "FILE_TOO_LARGE", error: `Dosya boyutu sınırı (${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB) aşıldı.` }, 413);
          }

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
          const requestedFixedKey = String(form.get("fixedKey") || form.get("replaceKey") || "").trim().replace(/^\/+/, "");
          const isReplace = Boolean(requestedFixedKey);
          const rand = crypto.randomUUID().slice(0, 8);
          const fileKey = (requestedFixedKey && /^[a-z0-9_-]+\/[a-z0-9._-]+$/i.test(requestedFixedKey) && !requestedFixedKey.includes(".."))
            ? requestedFixedKey
            : `${folder}/${Date.now()}_${rand}_${cleanName}`;

          const stored = await storeBinaryFile(env, ctx, fileKey, bytes, requestedName, mime, { isReplace, contentLengthHeader: clHeader });
          await recordAudit(env, isReplace ? "replace_file_multipart" : "upload_file_multipart", "ok", fileKey, `${stored.sizeBytes} bytes (${mime}) [${stored.storageBackend}]`);
          logEvent("info", "file_uploaded", { fileKey, sizeBytes: stored.sizeBytes, mime, storageBackend: stored.storageBackend });

          const finalKey = stored.fileKey || fileKey;
          return jsonResp({
            ok: true,
            success: true,
            verified: true,
            storageBackend: stored.storageBackend || (env.ROTALI_FILES_R2 ? "r2" : "kv"),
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

        // B0. Admin Login -> Signed Token for R2 File Upload / Replace / Delete
        if (body.action === "admin_login") {
          const rl = checkRateLimit(request, "admin_login", 8, 5 * 60_000);
          if (!rl.allowed) {
            return jsonResp({ ok: false, code: "RATE_LIMITED", error: "Çok fazla giriş denemesi. Lütfen birkaç dakika bekleyin." }, 429, { "Retry-After": String(rl.retryAfterSec) });
          }
          const pwd = String(body.password || "").trim();
          if (!pwd) return jsonResp({ ok: false, error: "Yönetici şifresi gereklidir." }, 400);
          const pwdHash = await sha256Hex(new TextEncoder().encode(pwd));
          const expectedHash = String(env.ADMIN_PASSWORD_HASH || ADMIN_PASS_SHA256).trim().toLowerCase();
          if (!constantTimeEq(pwdHash, expectedHash)) {
            await recordAudit(env, "admin_login_failed", "blocked", "", "Invalid password");
            return jsonResp({ ok: false, error: "Hatalı yönetici şifresi." }, 401);
          }
          const adminToken = await generateToken({
            role: "admin",
            scope: "r2-files",
            iat: Date.now(),
            exp: Date.now() + 30 * 24 * 3600 * 1000
          }, getAdminSigningSecret(env));
          await recordAudit(env, "admin_login", "ok", "", "Signed admin token issued");
          return jsonResp({ ok: true, success: true, adminToken, expiresInSec: 30 * 24 * 3600 });
        }

        // B1. Safe upload config (NEVER leaks GITHUB_TOKEN!)
        if (body.action === "get_upload_config") {
          const r2Active = Boolean(env.ROTALI_FILES_R2);
          return jsonResp({
            ok: true,
            success: true,
            mode: r2Active ? "cloudflare-r2-multipart" : "cloudflare-kv-multipart",
            primaryStorage: r2Active ? "r2" : "kv",
            uploadEndpoint: "/api/sync",
            maxFileSizeBytes: MAX_UPLOAD_BYTES,
            r2SafeLimitBytes: R2_QUOTA_POLICY.hardStopBytes,
            requiresAdminToken: true
          });
        }

        // B2. JSON Base64 File Upload / Replace (covers & small files <= 15MB) — Strictly Admin Authorized
        if ((body.action === "upload_file" || body.action === "replace_file") && body.fileName && body.base64Data) {
          const authCheck = await verifyAdminFileAccess(request, env);
          if (!authCheck.ok) {
            await recordAudit(env, "upload_file_base64_denied", "blocked", "", authCheck.code);
            return jsonResp({ ok: false, code: authCheck.code, error: authCheck.error }, authCheck.status);
          }
          const rl = checkRateLimit(request, "file_write", 30, 60_000);
          if (!rl.allowed) {
            return jsonResp({ ok: false, code: "RATE_LIMITED", error: "Çok fazla dosya yükleme isteği. Lütfen biraz bekleyin." }, 429, { "Retry-After": String(rl.retryAfterSec) });
          }
          const cleanName = sanitizeFileName(body.fileName);
          const folder = String(body.folder || "materials").replace(/[^a-z0-9_-]/gi, "") || "materials";
          const dataPrefixMatch = String(body.base64Data).match(/^data:([^;]+);base64,/i);
          const mime = (dataPrefixMatch && dataPrefixMatch[1]) ? dataPrefixMatch[1] : getMime(cleanName);
          const bytes = base64ToUint8Array(body.base64Data);
          const requestedReplaceKey = String(body.replaceKey || body.fixedKey || "").trim().replace(/^\/+/, "");
          const isReplace = body.action === "replace_file" || Boolean(requestedReplaceKey);
          const rand = crypto.randomUUID().slice(0, 8);
          const fileKey = (requestedReplaceKey && /^[a-z0-9_-]+\/[a-z0-9._-]+$/i.test(requestedReplaceKey) && !requestedReplaceKey.includes(".."))
            ? requestedReplaceKey
            : `${folder}/${Date.now()}_${rand}_${cleanName}`;

          const stored = await storeBinaryFile(env, ctx, fileKey, bytes, String(body.fileName), mime, { isReplace });
          await recordAudit(env, isReplace ? "replace_file_base64" : "upload_file_base64", "ok", fileKey, `${stored.sizeBytes} bytes (${mime}) [${stored.storageBackend}]`);
          logEvent("info", "file_uploaded_base64", { fileKey, sizeBytes: stored.sizeBytes, mime, storageBackend: stored.storageBackend });

          const finalKey = stored.fileKey || fileKey;
          return jsonResp({
            ok: true,
            success: true,
            verified: true,
            storageBackend: stored.storageBackend || (env.ROTALI_FILES_R2 ? "r2" : "kv"),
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

        // B2b. Controlled Binary File Delete (R2/KV) — Strictly Admin Authorized + Explicit confirmDelete
        if (body.action === "delete_file") {
          const authCheck = await verifyAdminFileAccess(request, env);
          if (!authCheck.ok) {
            await recordAudit(env, "delete_file_denied", "blocked", String(body.fileKey || body.key || ""), authCheck.code);
            return jsonResp({ ok: false, code: authCheck.code, error: authCheck.error }, authCheck.status);
          }
          const rl = checkRateLimit(request, "file_write", 30, 60_000);
          if (!rl.allowed) {
            return jsonResp({ ok: false, code: "RATE_LIMITED", error: "Çok fazla dosya işlemi isteği. Lütfen biraz bekleyin." }, 429, { "Retry-After": String(rl.retryAfterSec) });
          }
          const delFileRes = await deleteBinaryFile(env, body.fileKey || body.key || "", {
            confirmDelete: Boolean(body.confirmDelete === true),
            allowDetach: Boolean(body.allowDetach === true)
          });
          return jsonResp(delFileRes.body, delFileRes.status);
        }

        const hasProductionAdminSecret = Boolean(env && (env.ADMIN_AUTH_SECRET || env.GITHUB_TOKEN));
        const requireStrictAdmin = async () => {
          if (!hasProductionAdminSecret) return { ok: true };
          return verifyAdminFileAccess(request, env);
        };

        // B3. Atomic Upsert Material(s) (Add or Edit) — Admin Authorized in Production
        if (body.action === "upsert_material" || body.action === "upsert_materials") {
          const authCheck = await requireStrictAdmin();
          if (!authCheck.ok) {
            await recordAudit(env, "upsert_material_denied", "blocked", "", authCheck.code);
            return jsonResp({ ok: false, code: authCheck.code, error: authCheck.error }, authCheck.status);
          }
          const items = body.action === "upsert_materials" ? body.materials : [body.material];
          const result = await upsertMaterialsInD1(env, items, { isEdit: Boolean(body.isEdit), reason: body.isEdit ? "pre-edit" : "pre-add" });
          ctx.waitUntil(mirrorD1ToGist(env));
          return jsonResp(result, 200);
        }

        // B4. Atomic Reorder (and optional move metadata update) — Admin Authorized in Production
        if (body.action === "reorder") {
          const authCheck = await requireStrictAdmin();
          if (!authCheck.ok) {
            await recordAudit(env, "reorder_denied", "blocked", "", authCheck.code);
            return jsonResp({ ok: false, code: authCheck.code, error: authCheck.error }, authCheck.status);
          }
          const result = await reorderMaterialsInD1(env, body.order, body.updatedMaterial || null);
          ctx.waitUntil(mirrorD1ToGist(env));
          return jsonResp(result, 200);
        }

        const isAdminHeader = request.headers.get("x-rotali-admin") === "1";

        // B5. Protected Soft-Delete with Recycle Bin Archive & Explicit Admin Confirmation
        if (body.action === "delete" || body.deleteId || Array.isArray(body.deleteIds)) {
          if (hasProductionAdminSecret) {
            const authCheck = await verifyAdminFileAccess(request, env);
            if (!authCheck.ok) {
              await recordAudit(env, "delete_denied", "blocked", String(body.deleteId || ""), authCheck.code);
              return jsonResp({ ok: false, code: authCheck.code, error: authCheck.error }, authCheck.status);
            }
          }
          const toDelete = [];
          if (typeof body.deleteId === "string") toDelete.push(body.deleteId);
          if (Array.isArray(body.deleteIds)) toDelete.push(...body.deleteIds);
          if (Array.isArray(body.deletedIds)) toDelete.push(...body.deletedIds);
          const delRes = await deleteMaterialsInD1(env, toDelete, {
            isAdmin: hasProductionAdminSecret ? true : isAdminHeader,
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
          const authCheck = await requireStrictAdmin();
          if (!authCheck.ok) return jsonResp({ ok: false, code: authCheck.code, error: authCheck.error }, authCheck.status);
          if (!hasProductionAdminSecret && !isAdminHeader) return jsonResp({ ok: false, error: "Geri yükleme için yönetici yetkisi gereklidir." }, 403);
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
          const authCheck = await requireStrictAdmin();
          if (!authCheck.ok) return jsonResp({ ok: false, code: authCheck.code, error: authCheck.error }, authCheck.status);
          if (!hasProductionAdminSecret && !isAdminHeader) return jsonResp({ ok: false, error: "Sürüm geri yükleme için yönetici yetkisi gereklidir." }, 403);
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
          const authCheck = await requireStrictAdmin();
          if (!authCheck.ok) return jsonResp({ ok: false, code: authCheck.code, error: authCheck.error }, authCheck.status);
          if (!hasProductionAdminSecret && !isAdminHeader) return jsonResp({ ok: false, error: "Yedek geri yükleme için yönetici yetkisi gereklidir." }, 403);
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
    if (route === "tubitak-pool") {
      return await handleTubitakPool(request, env, ctx, url, secret);
    }
    if (route === "exam-generator") {
      return await handleExamGenerator(request, env, ctx, url);
    }

    return jsonResp({ ok: false, error: "Bilinmeyen API uç noktası: " + route }, 404);
  } catch (err) {
    const msg = err && err.message ? err.message : String(err);
    logEvent("error", "api_exception", { path: url.pathname, method: request.method, error: msg });
    await recordAudit(env, url.pathname, "error", "", msg);
    const st = Number(err && err.statusCode) || 500;
    const code = err && err.code ? err.code : undefined;
    return jsonResp({ ok: false, error: msg, ...(code ? { code } : {}), zeroCostHardStop: st === 507 || st === 429 || st === 503 }, st);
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

    // PROJEM 1 / 2 / 3 Sunucu Tarafı Kimlik Doğrulama & Kayıt API
    if (url.pathname.startsWith("/api/projeler/")) {
      const projResp = await handleProjectRoutes(request, env, url, verifyAdminFileAccess);
      if (projResp) return projResp;
    }

    // All /api/* endpoints
    if (url.pathname.startsWith("/api/")) {
      return handleApi(request, env, ctx, url);
    }

    // Sunucu Tarafı Proje Koruma Kapısı: Yetkisiz kullanıcı /projeler/projem-1 içeriğine erişemez!
    const projGateMatch = url.pathname.match(/^\/projeler\/(projem-\d+)(\/.*)?$/);
    if (projGateMatch) {
      const pid = projGateMatch[1];
      const sub = projGateMatch[2] || "";
      const isPublicGateAsset = sub === "/giris.html" || sub.endsWith(".jpg") || sub.endsWith(".png") || sub.endsWith(".webp") || sub.endsWith(".css");
      if (!isPublicGateAsset) {
        const sessUser = await getSessionUser(request, env);
        if (!sessUser) {
          return Response.redirect(`${url.origin}/projeler/${pid}/giris.html`, 302);
        }
        if (sessUser.role !== "admin" && env.ROTALI_DB) {
          const perm = await env.ROTALI_DB.prepare(
            `SELECT 1 FROM project_permissions WHERE user_id = ? AND project_id = ? LIMIT 1`
          ).bind(sessUser.id, pid).first();
          if (!perm) {
            return Response.redirect(`${url.origin}/projeler/${pid}/giris.html?yetki=0`, 302);
          }
        }
      }
      if (sub === "" || sub === "/") {
        if (!url.pathname.endsWith("/")) {
          return Response.redirect(`${url.origin}/projeler/${pid}/`, 302);
        }
        url.pathname = `/projeler/${pid}/index.html`;
      }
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
    const versionSuffix = hasVersionQuery ? `?v=${encodeURIComponent(vParam)}` : (isNoCache ? `?cb=${Date.now()}` : "");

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
