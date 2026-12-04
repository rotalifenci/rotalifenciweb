const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const rootDir = path.resolve(__dirname, "..");
const webDir = fs.existsSync(path.join(rootDir, "Web Sitem")) ? path.join(rootDir, "Web Sitem") : rootDir;
const actualRoot = fs.existsSync(path.join(rootDir, "Web Sitem")) ? rootDir : path.resolve(rootDir, "..");

test("1. Root ve Web Sitem js/tubitak-research.js aynaları birebir eşit olmalı", () => {
  const rootJs = fs.readFileSync(path.join(actualRoot, "js", "tubitak-research.js"), "utf8");
  const webJs = fs.readFileSync(path.join(webDir, "js", "tubitak-research.js"), "utf8");
  assert.equal(rootJs, webJs, "Root ve Web Sitem js/tubitak-research.js eşit olmalı");
});

test("2. Şifreyle giriş (stu-tari-100 vb.) öğrencinin kayıt listesini boşaltmamalı (isValidTeamStudentId koruması)", () => {
  const js = fs.readFileSync(path.join(webDir, "js", "tubitak-research.js"), "utf8");
  assert.ok(js.includes("function isValidTeamStudentId("), "isValidTeamStudentId yardımcı fonksiyonu bulunmalı");
  assert.ok(
    js.includes('activeStudentFilterId = (resolvedStuId && isValidTeamStudentId(resolvedStuId, activeProjectId)) ? resolvedStuId : "all"'),
    "handleLogin genel ekip şifresinde activeStudentFilterId'yi geçersiz ID'ye sabitlememeli"
  );
  assert.ok(
    js.includes("if (isValidTeamStudentId(activeStudentFilterId, activeProjectId))"),
    "getFilteredItems geçersiz öğrenci filtresinde listeyi boşaltmamalı"
  );
  assert.equal(
    js.includes('activeStudentFilterId = data.studentId || resolveCurrentUserStudentId(activeProjectId) || "all"'),
    false,
    "Eski hatalı activeStudentFilterId = data.studentId ataması kaldırılmış olmalı"
  );
});

test("3. Herkese açık giriş ekranı proje adları/sayıları/ekiplerini gizlemeli ve çıkışta bellek sıfırlanmalı", () => {
  const js = fs.readFileSync(path.join(webDir, "js", "tubitak-research.js"), "utf8");
  assert.equal(/1\. PROJE EKİBİ|2\. PROJE EKİBİ|3\. PROJE EKİBİ|Üç Proje/.test(js), false);
  assert.ok(js.includes("function resetRuntimeProjectState()"), "Çıkış ve hesap değişiminde bellek temizleyici bulunmalı");
  assert.ok(js.includes("tubitak-sync-error-banner") && js.includes("retryCloudSync"), "Veri yükleme hatasında boş ekran yerine görünür hata bildirimi ve Yeniden Dene butonu olmalı");
});

test("4. Kaydet, Kesinleştir, Düzenle ve Kaynak ekleme yalnızca sunucu onayıyla başarı göstermeli", () => {
  const js = fs.readFileSync(path.join(webDir, "js", "tubitak-research.js"), "utf8");
  assert.ok(js.includes('data.status === "saved" || data.verified === true'), "Kayıt işlemleri sunucu doğrulamasını kontrol etmeli");
  assert.ok(js.includes('action: "save_source"'), "Akademik kaynak ekleme sunucuya kalıcı olarak gönderilmeli");
  assert.ok(js.includes('method: "DELETE"'), "Akademik kaynak silme sunucuda kalıcı işlenmeli");
  assert.ok(js.includes('if (!currentSession || currentSession.role !== "teacher")'), "Öğretmen doğrulama paneli yalnızca yetkili öğretmene açık olmalı");
  assert.ok(js.includes("function formatDateTr("), "Öğretmen paneli Proje 3 tarih biçimlendirici formatDateTr tanımlı olmalı");
  assert.ok(js.includes("openProject(projId)"), "Öğretmen paneli Proje 3 inceleme kısayolu tanımlı olmalı");
});

test("5. Cloudflare Worker TÜBİTAK modülü normalize D1 tabloları, çapraz proje 403 ve doğrulama desteklemeli", async () => {
  const workerPath = path.join(actualRoot, "cloudflare", "worker.js");
  const tubPath = path.join(actualRoot, "cloudflare", "tubitak.js");
  assert.ok(fs.existsSync(workerPath), "cloudflare/worker.js mevcut olmalı");
  assert.ok(fs.existsSync(tubPath), "cloudflare/tubitak.js mevcut olmalı");

  const tubCode = fs.readFileSync(tubPath, "utf8");
  for (const required of [
    "tubitak_records",
    "tubitak_revisions",
    "tubitak_items_meta",
    "tubitak_student_state",
    "tubitak_sources",
    "tubitak_feedbacks",
    "tubitak_comparisons",
    "tubitak_audit_log",
    "save_item_batch",
    "finalize_item",
    "reopen_item_edit",
    "reassign_item",
    "teacher_review",
    "restore_revision",
    "audit",
    "verified: true",
    "cloudflare-d1-normalized"
  ]) {
    assert.ok(tubCode.includes(required), `cloudflare/tubitak.js içinde eksik: ${required}`);
  }

  // Canlı ESM modülü yüklenip yetki izolasyonu (401/403) doğrulanmalı
  const { pathToFileURL } = require("url");
  const mod = await import(pathToFileURL(workerPath).href);
  assert.equal(typeof mod.default?.fetch, "function", "Cloudflare Worker fetch handler dışa aktarılmalı");

  const secret = "rotali-tubitak-auth-secret-key-2026";
  const mockEnv = { TUBITAK_AUTH_SECRET: secret };
  const mockCtx = { waitUntil() {} };

  // 5a. Token olmadan /api/tubitak-records -> 401
  const unauthRes = await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-records?projectId=proje-tarih"), mockEnv, mockCtx);
  assert.equal(unauthRes.status, 401);

  // 5b. Öğrenci girişi (proje-tarih)
  const loginRes = await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "tarih1071" })
  }), mockEnv, mockCtx);
  assert.equal(loginRes.status, 200);
  const loginData = await loginRes.json();
  assert.equal(loginData.ok, true);
  assert.equal(loginData.projectId, "proje-tarih");
  assert.ok(loginData.token);

  // 5c. Proje 1 öğrencisi Proje 2 veya Proje 3'e erişememeli -> 403
  const crossProjRes = await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-records?projectId=proje-bilim", {
    headers: { Authorization: `Bearer ${loginData.token}` }
  }), mockEnv, mockCtx);
  assert.equal(crossProjRes.status, 403, "Öğrenci başka projenin kayıtlarına erişememeli");

  // 5d. Öğrenci öğretmen doğrulama raporuna (?audit=students) erişememeli -> 403
  const auditForbidden = await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-records?projectId=proje-tarih&audit=students", {
    headers: { Authorization: `Bearer ${loginData.token}` }
  }), mockEnv, mockCtx);
  assert.equal(auditForbidden.status, 403, "Öğrenci doğrulama raporu yalnızca öğretmene açık olmalı");
});
