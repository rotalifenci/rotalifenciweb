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
