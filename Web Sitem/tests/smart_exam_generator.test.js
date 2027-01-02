const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const webDir = path.resolve(__dirname, "..");
const rootDir = path.resolve(webDir, "..");

function createMockDb() {
  const kazanimlar = new Map();
  const exams = new Map();
  const sorular = [];
  const materials = new Map();

  return {
    kazanimlar,
    exams,
    sorular,
    materials,
    prepare(sql) {
      let params = [];
      const q = String(sql).replace(/\s+/g, " ").trim();
      const stmt = {
        bind(...args) { params = args; return stmt; },
        async run() {
          if (q.startsWith("INSERT OR REPLACE INTO kazanimlar")) {
            kazanimlar.set(params[0], { id: params[0], sinif: params[1], unite: params[2], kod: params[3], metin: params[4], olusturma_tarihi: params[5] });
          } else if (q.startsWith("DELETE FROM kazanimlar WHERE id = ?")) {
            kazanimlar.delete(params[0]);
          } else if (q.startsWith("INSERT OR REPLACE INTO sinav_setleri")) {
            exams.set(params[0], {
              id: params[0], baslik: params[1], aciklama: params[2], kategori: params[3],
              sinif: params[4], unite: params[5], durum: params[6], ayarlar_json: params[7],
              material_id: params[8], olusturma_tarihi: params[9], guncelleme_tarihi: params[10]
            });
          } else if (q.startsWith("DELETE FROM sorular WHERE sinav_seti_id = ?")) {
            for (let i = sorular.length - 1; i >= 0; i--) {
              if (sorular[i].sinav_seti_id === params[0]) sorular.splice(i, 1);
            }
          } else if (q.startsWith("INSERT INTO sorular")) {
            sorular.push({
              id: params[0], sinav_seti_id: params[1], sira_no: params[2], soru_tipi: params[3],
              kazanim_kodu: params[4], zorluk: params[5], soru_metni: params[6],
              secenekler_json: params[7], cevap_metni: params[8], cozum_ve_rubrik_json: params[9]
            });
          } else if (q.startsWith("DELETE FROM sinav_setleri WHERE id = ?")) {
            exams.delete(params[0]);
          } else if (q.startsWith("DELETE FROM materials WHERE id = ?")) {
            materials.delete(params[0]);
          } else if (q.startsWith("INSERT OR REPLACE INTO materials")) {
            materials.set(params[0], { id: params[0], grade: params[1], category: params[2], title: params[6] });
          }
          return { success: true };
        },
        async first() {
          if (q.startsWith("SELECT olusturma_tarihi, material_id FROM sinav_setleri WHERE id = ?")) {
            return exams.get(params[0]) || null;
          }
          if (q.startsWith("SELECT material_id FROM sinav_setleri WHERE id = ?")) {
            return exams.get(params[0]) || null;
          }
          if (q.startsWith("SELECT * FROM sinav_setleri WHERE id = ?")) {
            return exams.get(params[0]) || null;
          }
          if (q.startsWith("SELECT * FROM materials WHERE id IN")) {
            const hits = params.filter(id => materials.has(id)).map(id => materials.get(id));
            return { results: hits };
          }
          if (q.startsWith("SELECT id FROM materials WHERE id IN")) {
            const hits = params.filter(id => materials.has(id)).map(id => ({ id }));
            return { results: hits };
          }
          if (q.includes("FROM materials WHERE id = ?")) return materials.get(params[0]) || null;
          return null;
        },
        async all() {
          if (q.startsWith("SELECT * FROM materials WHERE id IN")) {
            const hits = params.filter(id => materials.has(id)).map(id => materials.get(id));
            return { results: hits };
          }
          if (q.startsWith("SELECT id FROM materials WHERE id IN")) {
            const hits = params.filter(id => materials.has(id)).map(id => ({ id }));
            return { results: hits };
          }
          if (q.startsWith("SELECT * FROM sinav_setleri")) {
            let list = Array.from(exams.values());
            if (q.includes("durum = 'yayinda'")) list = list.filter(e => e.durum === "yayinda");
            return { results: list };
          }
          if (q.startsWith("SELECT sinav_seti_id, COUNT(*)")) {
            const m = new Map();
            for (const s of sorular) m.set(s.sinav_seti_id, (m.get(s.sinav_seti_id) || 0) + 1);
            return { results: Array.from(m.entries()).map(([sinav_seti_id, cnt]) => ({ sinav_seti_id, cnt })) };
          }
          if (q.startsWith("SELECT * FROM sorular WHERE sinav_seti_id = ?")) {
            return { results: sorular.filter(s => s.sinav_seti_id === params[0]).sort((a, b) => a.sira_no - b.sira_no) };
          }
          if (q.startsWith("SELECT * FROM kazanimlar")) {
            let list = Array.from(kazanimlar.values());
            if (q.includes("WHERE sinif = ?")) list = list.filter(k => k.sinif === params[0]);
            return { results: list };
          }
          return { results: [] };
        }
      };
      return stmt;
    },
    async batch(stmts) {
      const out = [];
      for (const s of (stmts || [])) {
        if (s && typeof s.run === "function") await s.run();
        out.push({ success: true, results: [] });
      }
      return out;
    }
  };
}

async function loadWorker() {
  return import(pathToFileURL(path.join(rootDir, "cloudflare", "worker.js")).href + `?t=${Date.now()}_${Math.random()}`);
}

async function getAdminToken(mod, env) {
  const res = await mod.default.fetch(new Request("https://rotalifenci.com/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json", "CF-Connecting-IP": "10.0.0.9" },
    body: JSON.stringify({ action: "admin_login", password: ["Rotali", "5822", "."].join("") })
  }), env, { waitUntil() {} });
  const data = await res.json();
  assert.equal(res.status, 200);
  return data.adminToken;
}

test("1. Yetkisiz yönetici uç noktaları 401 ile reddedilmeli", async () => {
  const mod = await loadWorker();
  const env = { ROTALI_DB: createMockDb(), GITHUB_TOKEN: "test-secret" };
  const ctx = { waitUntil() {} };

  const r1 = await mod.default.fetch(new Request("https://rotalifenci.com/api/exam-generator?action=list_all"), env, ctx);
  assert.equal(r1.status, 401);

  const r2 = await mod.default.fetch(new Request("https://rotalifenci.com/api/exam-generator", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "save_exam", baslik: "Yetkisiz", kategori: "test", sinif: "8", durum: "yayinda", sorular: [{ soru_metni: "x" }] })
  }), env, ctx);
  assert.equal(r2.status, 401);
});

test("2. GEMINI_API_KEY eksikse 503 GEMINI_API_KEY_MISSING dönmeli (gizli anahtar kodda yok)", async () => {
  const mod = await loadWorker();
  const env = { ROTALI_DB: createMockDb(), GITHUB_TOKEN: "test-secret" };
  const ctx = { waitUntil() {} };
  const tok = await getAdminToken(mod, env);

  const res = await mod.default.fetch(new Request("https://rotalifenci.com/api/exam-generator", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}` },
    body: JSON.stringify({
      action: "generate_questions", grade: "8", unit: "Mevsimler ve İklim",
      kategori: "yazili", outcomes: [{ code: "F.8.1.1.1", text: "Mevsimlerin oluşumunu açıklar." }]
    })
  }), env, ctx);
  assert.equal(res.status, 503);
  const d = await res.json();
  assert.equal(d.code, "GEMINI_API_KEY_MISSING");
});

test("3. Kazanım ekleme, AI üretim (mock), taslak -> yayınlama -> öğrenci erişimi -> silme tam döngüsü çalışmalı", async () => {
  const mod = await loadWorker();
  const db = createMockDb();
  const env = { ROTALI_DB: db, GITHUB_TOKEN: "test-secret", GEMINI_API_KEY: "mock-key" };
  const ctx = { waitUntil() {} };
  const tok = await getAdminToken(mod, env);

  // Kazanım kaydet
  const kRes = await mod.default.fetch(new Request("https://rotalifenci.com/api/exam-generator", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}` },
    body: JSON.stringify({ action: "save_kazanim", sinif: "8", unite: "Mevsimler ve İklim", kod: "F.8.1.1.1", metin: "Mevsimlerin oluşumuna yönelik tahminlerde bulunur." })
  }), env, ctx);
  assert.equal(kRes.status, 200);

  // Mock Gemini JSON yanıtı
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    candidates: [{
      content: {
        parts: [{
          text: JSON.stringify({
            sorular: [{
              sira_no: 1, soru_tipi: "acik_uclu", kazanim_kodu: "F.8.1.1.1", zorluk: "orta",
              soru_metni: "Eksen eğikliği olmasaydı mevsimler nasıl değişirdi?",
              tam_puan_cevabi: "Mevsimler oluşmazdı.", anahtar_kavramlar: ["eksen eğikliği", "güneş ışınları"],
              puanlama_rubrigi: [{ kriter: "Eksen eğikliği etkisini açıklar", puan: 10 }]
            }]
          })
        }]
      }
    }]
  }), { status: 200, headers: { "Content-Type": "application/json" } });

  let generated = [];
  try {
    const gRes = await mod.default.fetch(new Request("https://rotalifenci.com/api/exam-generator", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}` },
      body: JSON.stringify({
        action: "generate_questions", grade: "8", unit: "Mevsimler ve İklim",
        kategori: "yazili", outcomes: [{ code: "F.8.1.1.1", text: "Mevsimlerin oluşumu" }]
      })
    }), env, ctx);
    assert.equal(gRes.status, 200);
    const gData = await gRes.json();
    generated = gData.sorular;
    assert.equal(generated.length, 1);
    assert.equal(generated[0].cozum_ve_rubrik.tam_puan_cevabi, "Mevsimler oluşmazdı.");
  } finally {
    globalThis.fetch = origFetch;
  }

  // Taslak kaydet -> ziyaretçi göremez (403)
  const dRes = await mod.default.fetch(new Request("https://rotalifenci.com/api/exam-generator", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}` },
    body: JSON.stringify({
      action: "save_exam", baslik: "8. Sınıf 1. Yazılı Taslağı", kategori: "yazili",
      sinif: "8", unite: "Mevsimler ve İklim", durum: "taslak", sorular: generated
    })
  }), env, ctx);
  const dData = await dRes.json();
  assert.equal(dRes.status, 200);
  const examId = dData.id;

  const pubHidden = await mod.default.fetch(new Request(`https://rotalifenci.com/api/exam-generator?action=get_exam&id=${examId}`), env, ctx);
  assert.equal(pubHidden.status, 403);

  // Yayınla -> ziyaretçi görebilir (200)
  const pRes = await mod.default.fetch(new Request("https://rotalifenci.com/api/exam-generator", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}` },
    body: JSON.stringify({
      action: "save_exam", id: examId, baslik: "8. Sınıf 1. Yazılıya Hazırlık", kategori: "yazili",
      sinif: "8", unite: "Mevsimler ve İklim", durum: "yayinda", sorular: generated
    })
  }), env, ctx);
  assert.equal(pRes.status, 200);

  const pubShown = await mod.default.fetch(new Request(`https://rotalifenci.com/api/exam-generator?action=get_exam&id=${examId}`), env, ctx);
  assert.equal(pubShown.status, 200);
  const pubData = await pubShown.json();
  assert.equal(pubData.sorular.length, 1);

  // Sil -> sınav ve sorular temizlenir
  const delRes = await mod.default.fetch(new Request("https://rotalifenci.com/api/exam-generator", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}` },
    body: JSON.stringify({ action: "delete_exam", id: examId })
  }), env, ctx);
  assert.equal(delRes.status, 200);
  assert.equal(db.exams.size, 0);
  assert.equal(db.sorular.length, 0);
});

test("4. Frontend entegrasyonu: Yönetici butonu, TEST/DENEME yönlendirmesi ve A4 çıktı mevcut olmalı", () => {
  const appJs = fs.readFileSync(path.join(webDir, "js", "app.js"), "utf8");
  const modJs = fs.readFileSync(path.join(webDir, "js", "smart-exam-generator.js"), "utf8");
  assert.equal(appJs.includes("RotaliSmartExam.openAdminModal()"), true);
  assert.equal(appJs.includes("RotaliSmartExam.openViewer("), true);
  assert.equal(appJs.includes("AKILLI-SINAV"), true);
  assert.equal(modJs.includes("page-break-before:always"), true);
  assert.equal(modJs.includes("Öğretmen Sunum Modu"), true);
  assert.equal(modJs.includes("Testi Bitir ve Cevapları Gör"), true);
  assert.equal(modJs.includes("Örnek Cevap ile Karşılaştır"), true);
});
