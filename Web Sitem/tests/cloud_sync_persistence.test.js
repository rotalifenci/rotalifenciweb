const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const { resolveRepoDirs } = require("../scripts/pre_deploy_guard.js");
const { rootDir, webDir } = resolveRepoDirs();

const appJsRoot = fs.readFileSync(path.join(rootDir, "js", "app.js"), "utf8");
const appJsWeb = fs.readFileSync(path.join(webDir, "js", "app.js"), "utf8");
const cloudCfgRoot = fs.readFileSync(path.join(rootDir, "js", "cloud-config.js"), "utf8");
const cloudCfgWeb = fs.readFileSync(path.join(webDir, "js", "cloud-config.js"), "utf8");
const syncApiRoot = fs.readFileSync(path.join(rootDir, "api", "sync.js"), "utf8");
const syncApiWeb = fs.readFileSync(path.join(webDir, "api", "sync.js"), "utf8");
const workerJs = fs.readFileSync(path.join(rootDir, "cloudflare", "worker.js"), "utf8");

test("1. Kök ve Web Sitem senkronizasyon dosyaları birebir eşit olmalı", () => {
  assert.equal(appJsRoot, appJsWeb, "js/app.js kök ve Web Sitem arasında eşit olmalı");
  assert.equal(cloudCfgRoot, cloudCfgWeb, "js/cloud-config.js kök ve Web Sitem arasında eşit olmalı");
  assert.equal(syncApiRoot, syncApiWeb, "api/sync.js kök ve Web Sitem arasında eşit olmalı");
});

test("2. Yönetici paneli yerel-only (blob:/IndexedDB) sahte yayınlama yapmamalı", () => {
  // handleAdvMaterialSubmit içinde kesin sunucu doğrulaması (upsertMaterials + saveResult.verified) bulunmalı
  assert.ok(appJsWeb.includes("CloudSyncManager.upsertMaterials"), "handleAdvMaterialSubmit merkezi upsertMaterials kullanmalı");
  assert.ok(appJsWeb.includes("!saveResult || !saveResult.ok || !saveResult.verified"), "Sunucu doğrulaması başarısız olursa hata fırlatılmalı");
  assert.ok(appJsWeb.includes("showPublishStatusBanner"), "Yönetici panelinde Kaydediliyor / Yayınlandı / Yayınlama Hatası göstergesi bulunmalı");
  assert.ok(appJsWeb.includes("Yayınlama Hatası"), "Başarısız kayıtlar kullanıcıya açıkça Yayınlama Hatası olarak bildirilmeli");

  // processFileList içinde sessiz URL.createObjectURL local fallback kaldırılmış olmalı
  const procStart = appJsWeb.indexOf("async processFileList(fileList)");
  const procEnd = appJsWeb.indexOf("async addWebLink()", procStart);
  assert.ok(procStart > 0 && procEnd > procStart, "processFileList bloğu bulunmalı");
  const procSlice = appJsWeb.slice(procStart, procEnd);
  assert.equal(procSlice.includes("URL.createObjectURL"), false, "processFileList yerel blob: URL oluşturup yayınlanmış gibi göstermemeli");

  // handleCrossDevicePdfUpload içinde sessiz blobUrl fallback kaldırılmış olmalı
  const crossStart = appJsWeb.indexOf("async function handleCrossDevicePdfUpload");
  const crossEnd = appJsWeb.indexOf("if (DigitalBookState && DigitalBookState.bookInfo)", crossStart);
  assert.ok(crossStart > 0 && crossEnd > crossStart, "handleCrossDevicePdfUpload bloğu bulunmalı");
  const crossSlice = appJsWeb.slice(crossStart, crossEnd);
  assert.equal(crossSlice.includes("URL.createObjectURL"), false, "handleCrossDevicePdfUpload yerel blob: URL ile sahte eşitleme yapmamalı");
});

test("3. notifyAllTabsAndDevices sonsuz özyineleme içermemeli ve sürüm tabanlı otomatik yenileme aktif olmalı", () => {
  const fnStart = appJsWeb.indexOf("function notifyAllTabsAndDevices");
  const fnEnd = appJsWeb.indexOf("window.notifyAllTabsAndDevices", fnStart);
  const fnBody = appJsWeb.slice(fnStart, fnEnd);
  assert.equal((fnBody.match(/notifyAllTabsAndDevices\(/g) || []).length, 1, "notifyAllTabsAndDevices kendi kendini çağırmamalı");
  assert.ok(appJsWeb.includes("checkRemoteVersionAndSync"), "Otomatik sürüm tabanlı yenileme (meta=1 poll) bulunmalı");
});

test("4. GitHub token istemci tarayıcıya ASLA sızdırılmamalı", () => {
  assert.equal(syncApiRoot.includes("token: GITHUB_TOKEN"), false, "api/sync.js get_upload_config GITHUB_TOKEN döndürmemeli");
  assert.equal(workerJs.includes("token: ghToken"), false, "cloudflare/worker.js GITHUB_TOKEN döndürmemeli");
  assert.equal(cloudCfgWeb.includes("action: \"get_upload_config\""), false, "js/cloud-config.js istemciden doğrudan GitHub token istememeli");
  assert.ok(cloudCfgWeb.includes("new FormData()"), "js/cloud-config.js dosya yüklemede multipart FormData kullanmalı");
});

test("5. Cloudflare Worker (cloudflare/worker.js) kalıcı D1 + KV + PDF MIME/Range + no-store kurallarını sağlamalı", () => {
  assert.ok(workerJs.includes("env.ROTALI_DB"), "Worker merkezi Cloudflare D1 (ROTALI_DB) kullanmalı");
  assert.ok(workerJs.includes("env.ROTALI_FILES_KV"), "Worker kalıcı Cloudflare KV (ROTALI_FILES_KV) kullanmalı");
  assert.ok(workerJs.includes("application/pdf"), "PDF MIME türü doğru ayarlanmalı");
  assert.ok(workerJs.includes("Accept-Ranges"), "PDF streaming için HTTP Range desteği bulunmalı");
  assert.ok(workerJs.includes("material_backups"), "Otomatik yedekleme ve kurtarma tablosu bulunmalı");
  assert.ok(workerJs.includes("sync_audit_log"), "Sunucu ve dosya yükleme hata kayıt mekanizması bulunmalı");
  assert.ok(workerJs.includes("isForbiddenLocalUrl"), "blob:/file: yerel adresler sunucuda reddedilmeli");
  assert.ok(workerJs.includes("no-store, no-cache, must-revalidate"), "Canlı veri uç noktaları önbelleksiz (no-store) sunulmalı");
});

test("6. api/sync.js yerel blob:/file: URL yayınlamasını HTTP 400 ile reddetmeli", async () => {
  const syncHandler = require(path.join(rootDir, "api", "sync.js"));
  let statusCode = 0;
  let payload = null;
  const mockRes = {
    setHeader() {},
    status(c) { statusCode = c; return this; },
    json(d) { payload = d; return d; },
    end() {}
  };
  await syncHandler({
    method: "POST",
    body: {
      materials: [{ id: "mat-blob-test", title: "Test", fileUrl: "blob:https://rotalifenci.com/12345" }]
    }
  }, mockRes);
  assert.equal(statusCode, 400, "blob: URL içeren kayıt HTTP 400 ile engellenmeli");
  assert.ok(payload && payload.error);
});

test("7. PDF görüntüleyici Görüntüle + İndir butonlarını ve Yeni Eklenenler tarih sıralamasını desteklemeli", () => {
  assert.ok(appJsWeb.includes("?download=1") || appJsWeb.includes("&download=1"), "PDF indirme bağlantısı ?download=1 desteklemeli");
  assert.ok(appJsWeb.includes("Date.parse(item.createdAt || item.updatedAt"), "Yeni Eklenenler sayfası UUID materyalleri createdAt/updatedAt tarihine göre sıralamalı");
  assert.ok(appJsWeb.includes('String(item.visibility || "public").toLowerCase() !== "draft"'), "Taslak (draft) içerikler herkese açık görünümde gizlenmeli");
});


test("8. Kurtarılan 5., 6. ve 7. Sınıf 3. Ünite sunumları katalogda, baseline korumada ve orijinal PDF dosyalarıyla eksiksiz bulunmalı", () => {
  const rootMats = JSON.parse(fs.readFileSync(path.join(rootDir, "data", "materials.json"), "utf8"));
  const webMats = JSON.parse(fs.readFileSync(path.join(webDir, "data", "materials.json"), "utf8"));
  const baseline = JSON.parse(fs.readFileSync(path.join(rootDir, "data", "protected-baseline.json"), "utf8"));
  const expected = [
    { id: "mat-5135fa90-a9b1-40d6-b3bc-c314bbdfacb3", grade: "6", unit: "3. Ünite: Canlılarda Sistemler", pdf: "1796297602788_mat-5135fa90_rotali_fenci_canlilarda_sistemler.pdf" },
    { id: "mat-e6bf174f-3a37-4ec9-bdd6-f7a10358e01a", grade: "7", unit: "3. Ünite: Vücudumuzdaki Sistemler", pdf: "1796297567640_mat-e6bf174f_rotali_fenci_vucudumuzdaki_sistemler.pdf" },
    { id: "mat-f370e6be-1181-4bb5-a764-2497c9834fca", grade: "5", unit: "3. Ünite: Canlıların Yapısına Yolculuk", pdf: "1796328804438_mat-f370e6be_rotali_fenci_5_sinif_3_unite.pdf" }
  ];
  for (const exp of expected) {
    const mRoot = rootMats.find(x => x && x.id === exp.id);
    const mWeb = webMats.find(x => x && x.id === exp.id);
    assert.ok(mRoot && mWeb, `Sunum katalogda eksik: ${exp.id}`);
    assert.equal(String(mRoot.grade), exp.grade);
    assert.equal(mRoot.unit, exp.unit);
    assert.equal(mRoot.category, "ders-notu");
    assert.equal(mRoot.visibility, "public");
    assert.ok(mRoot.fileUrl.includes("/api/files/materials/"), "Kalıcı merkezi /api/files URL kullanılmalı");
    assert.ok(baseline.requiredIds.includes(exp.id), `protected-baseline.json içinde zorunlu korumalı olmalı: ${exp.id}`);
    for (const dir of [rootDir, webDir]) {
      const p = path.join(dir, "assets", "materials", exp.pdf);
      assert.ok(fs.existsSync(p), `Orijinal PDF dosyası eksik: ${p}`);
      assert.equal(fs.readFileSync(p).subarray(0, 5).toString("ascii"), "%PDF-", "Geçerli PDF başlığı doğrulanmalı");
    }
  }
});

test("9. Cloudflare Worker açık yönetici onayı olmadan silmeyi reddetmeli, Çöp Kutusu & sürüm geçmişini desteklemeli", async () => {
  for (const token of [
    "material_trash",
    "material_versions",
    "restore_deleted",
    "restore_version",
    "list_trash",
    "confirmDelete === true",
    "confirmProtectedDelete",
    "backups/materials_latest_snapshot.json",
    "openRecoveryCenterModal"
  ]) {
    assert.ok(workerJs.includes(token) || appJsWeb.includes(token), `Kalıcı koruma mekanizması eksik: ${token}`);
  }
  // Canlı Worker ESM modülü: confirmDelete olmadan silme HTTP 403, korumalı ID için confirmProtectedDelete olmadan HTTP 409 dönmeli
  const { pathToFileURL } = require("url");
  const mod = await import(pathToFileURL(path.join(rootDir, "cloudflare", "worker.js")).href);
  const mockDb = {
    prepare(sql) {
      return {
        bind() { return this; },
        async first() { return sql.includes("COUNT") ? { cnt: 173 } : null; },
        async all() { return { results: [] }; },
        async run() { return { success: true }; }
      };
    },
    async batch() { return []; }
  };
  const mockEnv = { ROTALI_DB: mockDb };
  const mockCtx = { waitUntil() {} };

  const unconfirmed = await mod.default.fetch(new Request("https://rotalifenci.com/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "delete", deleteId: "mat-5135fa90-a9b1-40d6-b3bc-c314bbdfacb3" })
  }), mockEnv, mockCtx);
  assert.equal(unconfirmed.status, 403, "Yönetici onayı (X-Rotali-Admin + confirmDelete) olmadan silme 403 ile engellenmeli");

  const protectedRes = await mod.default.fetch(new Request("https://rotalifenci.com/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Rotali-Admin": "1" },
    body: JSON.stringify({ action: "delete", deleteId: "mat-5135fa90-a9b1-40d6-b3bc-c314bbdfacb3", confirmDelete: true })
  }), mockEnv, mockCtx);
  assert.equal(protectedRes.status, 409, "Korumalı sunum ek confirmProtectedDelete onayı olmadan 409 ile engellenmeli");
});

test("10. Ücretsiz Maksimum Kapasite: /api/quota-status, %80 uyarı, %95 ücret kilidi, SHA-256 tekrar önleme ve TÜBİTAK gizliliği doğrulanmalı", async () => {
  const tubWorker = fs.readFileSync(path.join(rootDir, "cloudflare", "tubitak.js"), "utf8");
  assert.equal(tubWorker.includes('patchGistFile("tubitak_cloud_db.json"'), false, "TÜBİTAK öğrenci kayıtları halka açık Gist deposuna yazılmamalı");
  assert.ok(tubWorker.includes('url.searchParams.get("meta") === "1"'), "TÜBİTAK 1-satır sürüm yoklama (?meta=1) aktif olmalı");
  assert.ok(workerJs.includes("FREE_QUOTA_LIMITS") && workerJs.includes("sha256Hex") && workerJs.includes("quota-status"), "Worker kota izleme ve SHA-256 tekrar önleme içermeli");
  assert.ok(appJsWeb.includes("openQuotaDashboardModal") && appJsWeb.includes("checkAdminQuotaWarnings"), "Yönetici panelinde Kota Takip Paneli ve %80 uyarı sistemi bulunmalı");

  const { pathToFileURL } = require("url");
  const mod = await import(pathToFileURL(path.join(rootDir, "cloudflare", "worker.js")).href);
  const mockDb = {
    prepare(sql) {
      return {
        bind() { return this; },
        async first() {
          if (sql.includes("uploaded_files")) return { cnt: 6, total_bytes: 35293276 };
          if (sql.includes("quota_usage_daily") && sql.includes("SUM")) return { saved: 0 };
          if (sql.includes("quota_usage_daily")) return { worker_requests: 120, d1_reads_est: 5000, d1_writes_est: 20, kv_reads: 15, kv_writes: 850, kv_dedup_saved_bytes: 0 };
          if (sql.includes("COUNT")) return { cnt: 173, pres_cnt: 11, b_bytes: 2000000, t_bytes: 1500000 };
          return null;
        },
        async all() { return { results: [] }; },
        async run() { return { success: true }; }
      };
    },
    async batch() { return []; }
  };
  const res = await mod.default.fetch(new Request("https://rotalifenci.com/api/quota-status"), { ROTALI_DB: mockDb }, { waitUntil() {} });
  assert.equal(res.status, 200);
  const q = await res.json();
  assert.equal(q.ok, true);
  assert.equal(q.zeroCostProtection.autoUpgradeDisabled, true);
  assert.equal(q.zeroCostProtection.hardStopPct, 95);
  assert.equal(q.hasWarning80, true, "850/1000 KV yazma (%85) %80 uyarısını tetiklemeli");
  assert.ok(q.warnings.some(w => w.key === "kv_daily_writes"), "KV günlük yazma uyarısı listelenmeli");
  assert.ok(q.limitIncreaseInfo.formUrl.startsWith("https://forms.gle/"), "Resmî Cloudflare limit artırma bağlantısı bulunmalı");
});