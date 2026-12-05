/**
 * Full in-memory integration test suite for cloudflare/tubitak.js ESM Worker module:
 * Covers: auth, cross-project & cross-student isolation (P1/P2/P3), per-criterion _kaynak save/sync,
 * unlimited editing after finalize & teacher approval, optimistic conflict detection (409) & forceOverwrite,
 * revision history restore, unmatchedSources exposure, and Word (.docx) export with per-criterion KAYNAK.
 */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");

function createMockD1() {
  const tables = {
    tubitak_records: new Map(),      // key: record_key
    tubitak_revisions: new Map(),    // key: id
    tubitak_sources: new Map(),      // key: id
    tubitak_feedbacks: [],
    tubitak_items_meta: new Map(),   // key: `${meta_group}::${item_id}`
    tubitak_student_state: new Map(),// key: student_id
    tubitak_comparisons: new Map(),  // key: id
    tubitak_audit_log: [],
    sync_meta: new Map([["tubitak_version", { key: "tubitak_version", value: "1", updated_at: "" }]])
  };

  function exec(sql, params = []) {
    const s = sql.replace(/\s+/g, " ").trim();
    if (/^SELECT value FROM sync_meta WHERE key = '([^']+)'/i.test(s)) {
      const k = s.match(/'([^']+)'/)[1];
      const row = tables.sync_meta.get(k);
      return { results: row ? [row] : [] };
    }
    if (/^INSERT OR REPLACE INTO sync_meta/i.test(s)) {
      const m = s.match(/VALUES \('([^']+)'/);
      const k = m ? m[1] : params[0];
      const val = m ? params[0] : params[1];
      const upd = m ? params[1] : params[2];
      tables.sync_meta.set(k, { key: k, value: val, updated_at: upd });
      return { results: [] };
    }
    if (/^SELECT \* FROM tubitak_records WHERE record_key = \?/i.test(s)) {
      const row = tables.tubitak_records.get(params[0]);
      return { results: row ? [row] : [] };
    }
    if (/^SELECT \* FROM tubitak_records WHERE project_id = \? AND \(item_id = \? OR item_id LIKE \?\)/i.test(s)) {
      const [pid, iid] = params;
      const out = [...tables.tubitak_records.values()].filter(r => r.project_id === pid && (r.item_id === iid || r.item_id.startsWith(`${iid}__ev_`)));
      return { results: out };
    }
    if (/^SELECT \* FROM tubitak_records WHERE project_id = \?/i.test(s)) {
      return { results: [...tables.tubitak_records.values()].filter(r => r.project_id === params[0]) };
    }
    if (/^SELECT \* FROM tubitak_records$/i.test(s)) {
      return { results: [...tables.tubitak_records.values()] };
    }
    if (/^SELECT COUNT\(\*\) AS cnt FROM tubitak_records WHERE record_key IN/i.test(s)) {
      const cnt = params.filter(k => tables.tubitak_records.has(k)).length;
      return { results: [{ cnt }] };
    }
    if (/^INSERT OR (REPLACE|IGNORE) INTO tubitak_records/i.test(s)) {
      const ignore = /IGNORE/i.test(s);
      for (let i = 0; i < params.length; i += 11) {
        const row = {
          record_key: params[i], project_id: params[i + 1], item_id: params[i + 2], criterion_key: params[i + 3],
          content: params[i + 4], student_id: params[i + 5], student_name: params[i + 6], version: params[i + 7],
          status: params[i + 8], explicit_delete: params[i + 9], updated_at: params[i + 10]
        };
        if (!ignore || !tables.tubitak_records.has(row.record_key)) tables.tubitak_records.set(row.record_key, row);
      }
      return { results: [] };
    }
    if (/^UPDATE tubitak_records SET status = ('[^']+'|\?), updated_at = \? WHERE project_id = \? AND/i.test(s)) {
      const lit = s.match(/SET status = '([^']+)'/i);
      const st = lit ? lit[1] : params[0];
      const upd = lit ? params[0] : params[1];
      const pid = lit ? params[1] : params[2];
      const iid = lit ? params[2] : params[3];
      for (const r of tables.tubitak_records.values()) {
        if (r.project_id === pid && (r.item_id === iid || r.item_id.startsWith(`${iid}__ev_`))) {
          r.status = st;
          r.updated_at = upd;
        }
      }
      return { results: [] };
    }
    if (/^INSERT OR IGNORE INTO tubitak_revisions/i.test(s)) {
      // Handle literal criterion/status variants or 12-param batches
      if (s.includes("'editing','")) {
        const [id, rk, pid, iid, prev, sid, sname, dt] = params;
        tables.tubitak_revisions.set(id, { id, record_key: rk, project_id: pid, item_id: iid, criterion_key: "editing", prev_content: prev, new_content: "[Düzenlemeye Devam Et - Yeniden Açıldı]", student_id: sid, student_name: sname, version: 1, status: "editing", created_at: dt });
      } else if (s.includes("'finalized','draft'")) {
        const [id, rk, pid, iid, sid, sname, dt] = params;
        tables.tubitak_revisions.set(id, { id, record_key: rk, project_id: pid, item_id: iid, criterion_key: "finalized", prev_content: "draft", new_content: "[Kesinleştirildi]", student_id: sid, student_name: sname, version: 1, status: "in_review", created_at: dt });
      } else if (s.includes("'review','in_review'")) {
        const [id, rk, pid, iid, nc, sid, sname, st, dt] = params;
        tables.tubitak_revisions.set(id, { id, record_key: rk, project_id: pid, item_id: iid, criterion_key: "review", prev_content: "in_review", new_content: nc, student_id: sid, student_name: sname, version: 1, status: st, created_at: dt });
      } else if (s.includes(",'editing',?)")) {
        const [id, rk, pid, iid, ck, prev, nc, sid, sname, ver, dt] = params;
        tables.tubitak_revisions.set(id, { id, record_key: rk, project_id: pid, item_id: iid, criterion_key: ck, prev_content: prev, new_content: nc, student_id: sid, student_name: sname, version: ver, status: "editing", created_at: dt });
      } else {
        for (let i = 0; i < params.length; i += 12) {
          const row = {
            id: params[i], record_key: params[i + 1], project_id: params[i + 2], item_id: params[i + 3],
            criterion_key: params[i + 4], prev_content: params[i + 5], new_content: params[i + 6],
            student_id: params[i + 7], student_name: params[i + 8], version: params[i + 9],
            status: params[i + 10], created_at: params[i + 11]
          };
          if (!tables.tubitak_revisions.has(row.id)) tables.tubitak_revisions.set(row.id, row);
        }
      }
      return { results: [] };
    }
    if (/^SELECT \* FROM tubitak_revisions WHERE id = \?/i.test(s)) {
      const r = tables.tubitak_revisions.get(params[0]);
      return { results: r ? [r] : [] };
    }
    if (/^SELECT \* FROM tubitak_revisions/i.test(s)) {
      let arr = [...tables.tubitak_revisions.values()];
      if (s.includes("WHERE project_id = ?")) arr = arr.filter(r => r.project_id === params[0]);
      return { results: arr.reverse() };
    }
    if (/^SELECT payload_json FROM tubitak_items_meta WHERE meta_group = \? AND item_id = \?/i.test(s)) {
      const r = tables.tubitak_items_meta.get(`${params[0]}::${params[1]}`);
      return { results: r ? [r] : [] };
    }
    if (/^SELECT \* FROM tubitak_items_meta WHERE meta_group LIKE \?/i.test(s)) {
      const prefix = String(params[0]).replace(/%$/, "");
      return { results: [...tables.tubitak_items_meta.values()].filter(r => r.meta_group.startsWith(prefix)) };
    }
    if (/^SELECT \* FROM tubitak_items_meta$/i.test(s)) {
      return { results: [...tables.tubitak_items_meta.values()] };
    }
    if (/^INSERT OR REPLACE INTO tubitak_items_meta/i.test(s)) {
      const [mg, iid, pj, upd] = params;
      tables.tubitak_items_meta.set(`${mg}::${iid}`, { meta_group: mg, item_id: iid, payload_json: pj, updated_at: upd });
      return { results: [] };
    }
    if (/^INSERT OR REPLACE INTO tubitak_student_state/i.test(s)) {
      const [sid, pid, iid, sn, upd] = params;
      tables.tubitak_student_state.set(sid, { student_id: sid, project_id: pid, item_id: iid, student_name: sn, updated_at: upd });
      return { results: [] };
    }
    if (/^SELECT \* FROM tubitak_student_state/i.test(s)) {
      let arr = [...tables.tubitak_student_state.values()];
      if (s.includes("WHERE project_id = ?")) arr = arr.filter(r => r.project_id === params[0]);
      return { results: arr };
    }
    if (/^INSERT OR REPLACE INTO tubitak_sources/i.test(s)) {
      const [id, pid, iid, title, author, year, pub, page, url, desc, sid, sn, ca] = params;
      tables.tubitak_sources.set(id, { id, project_id: pid, item_id: iid, title, author, year, publisher: pub, page, url, description: desc, student_id: sid, student_name: sn, created_at: ca });
      return { results: [] };
    }
    if (/^SELECT id(, project_id, item_id)? FROM tubitak_sources WHERE id = \?/i.test(s)) {
      const r = tables.tubitak_sources.get(params[0]);
      return { results: r ? [r] : [] };
    }
    if (/^DELETE FROM tubitak_sources WHERE id = \?/i.test(s)) {
      tables.tubitak_sources.delete(params[0]);
      return { results: [] };
    }
    if (/^SELECT \* FROM tubitak_sources/i.test(s)) {
      let arr = [...tables.tubitak_sources.values()];
      if (s.includes("WHERE project_id = ?")) arr = arr.filter(r => r.project_id === params[0]);
      return { results: arr };
    }
    if (/^INSERT INTO tubitak_feedbacks/i.test(s)) {
      const [id, pid, iid, tn, msg, st, ca] = params;
      tables.tubitak_feedbacks.push({ id, project_id: pid, item_id: iid, teacher_name: tn, message: msg, status: st, created_at: ca });
      return { results: [] };
    }
    if (/^SELECT \* FROM tubitak_feedbacks/i.test(s)) {
      let arr = [...tables.tubitak_feedbacks];
      if (s.includes("WHERE project_id = ?")) arr = arr.filter(r => r.project_id === params[0]);
      return { results: arr };
    }
    if (/^SELECT \* FROM tubitak_comparisons/i.test(s)) return { results: [] };
    if (/^INSERT INTO tubitak_audit_log/i.test(s)) { tables.tubitak_audit_log.push(params); return { results: [] }; }
    return { results: [] };
  }

  return {
    tables,
    prepare(sql) {
      let bound = [];
      const stmt = {
        bind(...p) { bound = p; return stmt; },
        async first() { const r = exec(sql, bound); return r.results[0] || null; },
        async all() { return exec(sql, bound); },
        async run() { exec(sql, bound); return { success: true }; }
      };
      return stmt;
    },
    async batch(stmts) {
      const out = [];
      for (const st of stmts) out.push(await st.all());
      return out;
    }
  };
}

async function run() {
  console.log("🧪 CLOUDFLARE WORKER (tubitak.js) KAPSAMLI ENTEGRASYON & GÜVENLİK TESTLERİ BAŞLIYOR...\n");

  const seedJson = JSON.parse(fs.readFileSync(path.join(__dirname, "../data/tubitak-seed-data.json"), "utf8"));
  global.fetch = async (u) => {
    if (String(u).includes("tubitak-seed-data.json")) {
      return { ok: true, json: async () => seedJson };
    }
    throw new Error("Unexpected fetch: " + u);
  };

  const modUrl = pathToFileURL(path.join(__dirname, "../cloudflare/tubitak.js")).href;
  const { createTubitakHandlers } = await import(modUrl);
  const crypto = require("crypto");

  const SECRET = "test-secret-key-2026";
  const normalizeTr = s => String(s || "").toLocaleLowerCase("tr-TR").replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c").replace(/\s+/g, " ").trim();
  const sanitizeFileName = s => String(s || "file").replace(/[^a-zA-Z0-9._-]/g, "_");
  const generateToken = async (payload, secret) => {
    const b64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const sig = crypto.createHmac("sha256", secret).update(b64).digest("base64url");
    return `${b64}.${sig}`;
  };
  const verifyToken = async (tok, secret) => {
    if (!tok || !tok.includes(".")) return null;
    const [b64, sig] = tok.split(".");
    const exp = crypto.createHmac("sha256", secret).update(b64).digest("base64url");
    if (sig !== exp) return null;
    return JSON.parse(Buffer.from(b64, "base64url").toString("utf8"));
  };
  const jsonResp = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

  const PROJECT_PASSWORDS = {
    tarih1071: { projectId: "proje-tarih", projectName: "Proje 1", role: "student" },
    bilim1453: { projectId: "proje-bilim", projectName: "Proje 2", role: "student" },
    siyer571: { projectId: "proje-siyer", projectName: "Proje 3", role: "student" },
    rotali5867: { projectId: "all", projectName: "Öğretmen", role: "teacher", defaultTeacherName: "rotali58" }
  };

  const { handleTubitakAuth, handleTubitakRecords } = createTubitakHandlers({
    PROJECT_PASSWORDS, RAW_BASE: "https://mock.local", normalizeTr, sanitizeFileName,
    generateToken, verifyToken, jsonResp, fetchGistFile: async () => ({}), patchGistFile: async () => ({}), logEvent: () => {}
  });

  const db = createMockD1();
  const env = { ROTALI_DB: db, ROTALI_FILES_KV: null };
  const ctx = { waitUntil: () => {} };

  const callAuth = async (body) => {
    const req = new Request("https://rotalifenci.com/api/tubitak-auth", { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } });
    const res = await handleTubitakAuth(req, env, new URL(req.url), SECRET);
    return { status: res.status, data: await res.json() };
  };
  const callRec = async (method, query = "", body = null, token = "") => {
    const urlStr = `https://rotalifenci.com/api/tubitak-records${query ? "?" + query : ""}`;
    const headers = { Authorization: `Bearer ${token}` };
    if (body) headers["Content-Type"] = "application/json";
    const req = new Request(urlStr, { method, headers, body: body ? JSON.stringify(body) : undefined });
    const res = await handleTubitakRecords(req, env, ctx, new URL(urlStr), SECRET);
    const ct = res.headers.get("Content-Type") || "";
    return { status: res.status, headers: res.headers, data: ct.includes("json") ? await res.json() : Buffer.from(await res.arrayBuffer()) };
  };

  // Seed an unmatched source in meta to verify exposure
  db.tables.tubitak_items_meta.set("proje-tarih_unmatched_sources::susamislar-konagi", {
    meta_group: "proje-tarih_unmatched_sources",
    item_id: "susamislar-konagi",
    payload_json: JSON.stringify({ projectId: "proje-tarih", itemId: "susamislar-konagi", reason: "unnumbered_sources", originalContent: "kültür portalı" }),
    updated_at: new Date().toISOString()
  });

  // 1. Log in as Busenur (P1), Hazel (P1), Hümeyra (P3), Ecrin (P3), Teacher
  const busenur = (await callAuth({ password: "tarih1071", studentName: "Busenur Esila ÖZDEMİR" })).data;
  const hazel = (await callAuth({ password: "tarih1071", studentName: "Hazel Mina ŞİMŞEK" })).data;
  const humeyra = (await callAuth({ password: "siyer571", studentName: "Hümeyra BULUT" })).data;
  const ecrin = (await callAuth({ password: "siyer571", studentName: "Ecrin TEMEL" })).data;
  const teacher = (await callAuth({ password: "rotali5867" })).data;
  assert.strictEqual(busenur.studentId, "stu-busenur");
  assert.strictEqual(hazel.studentId, "stu-hazel");
  assert.strictEqual(humeyra.studentId, "stu3-humeyra");
  assert.strictEqual(ecrin.studentId, "stu3-ecrin");
  console.log("1. Öğrenci ve öğretmen kimlik doğrulama ✅");

  // 2. Save answer + per-criterion _kaynak for Busenur's Divriği Ulu Camii
  const sAns = await callRec("POST", "", { projectId: "proje-tarih", itemId: "divrigi-ulu-camii", criterionKey: "c1_yapi_adi", content: "Divriği Ulu Camii ve Darüşşifası", clientVersion: 0 }, busenur.token);
  assert.strictEqual(sAns.status, 200);
  const sSrc = await callRec("POST", "", { projectId: "proje-tarih", itemId: "divrigi-ulu-camii", criterionKey: "c1_yapi_adi_kaynak", content: "https://www.kulturportali.gov.tr/portal/divrigiulucamiivedarussifasi", clientVersion: 0 }, busenur.token);
  assert.strictEqual(sSrc.status, 200);
  assert.strictEqual(sSrc.data.recordKey, "divrigi-ulu-camii__c1_yapi_adi_kaynak");
  console.log("2. Kriter cevabı + kriter bazlı KAYNAK (_kaynak) kalıcı kayıt ✅");

  // 3. Student isolation checks: Hazel CANNOT edit, reopen, finalize, OR spoof body.studentId on Busenur's item!
  const f1 = await callRec("POST", "", { projectId: "proje-tarih", itemId: "divrigi-ulu-camii", criterionKey: "c1_yapi_adi", content: "hack" }, hazel.token);
  assert.strictEqual(f1.status, 403, "Hazel Busenur'un eserini düzenleyememeli");
  const f2 = await callRec("POST", "", { action: "reopen_item_edit", projectId: "proje-tarih", itemId: "divrigi-ulu-camii", studentId: "stu-busenur" }, hazel.token);
  assert.strictEqual(f2.status, 403, "body.studentId ile reopen yetki aşımı engellenmeli");
  const f3 = await callRec("POST", "", { action: "finalize_item", projectId: "proje-tarih", itemId: "divrigi-ulu-camii", studentId: "stu-busenur", records: [] }, hazel.token);
  assert.strictEqual(f3.status, 403, "body.studentId ile finalize yetki aşımı engellenmeli");
  // Proje 3 student isolation: Ecrin CANNOT edit Hümeyra's 571 year!
  const f4 = await callRec("POST", "", { projectId: "proje-siyer", itemId: "siyer-571", criterionKey: "c1_olay", content: "yetkisiz" }, ecrin.token);
  assert.strictEqual(f4.status, 403, "Proje 3'te başka öğrencinin yılına yazma 403 ile engellenmeli");
  // Cross-project 403
  const f5 = await callRec("GET", "projectId=proje-bilim", null, busenur.token);
  assert.strictEqual(f5.status, 403, "Başka projeye erişim 403 olmalı");
  // Revision restore isolation: Hazel CANNOT restore Busenur's revision!
  const allRevs = [...db.tables.tubitak_revisions.values()];
  const busRev = allRevs.find(r => r.item_id === "divrigi-ulu-camii");
  assert.ok(busRev);
  const f6 = await callRec("PUT", "", { action: "restore_revision", revisionId: busRev.id }, hazel.token);
  assert.strictEqual(f6.status, 403, "Başka öğrencinin sürümünü geri yükleme 403 ile engellenmeli");
  console.log("3. Proje 1/2/3 öğrenci & proje izolasyonu ve spoof koruması (403) ✅");

  // 4. Finalize -> Teacher Approves -> Busenur STILL can Reopen & Edit anytime!
  const fin = await callRec("POST", "", { action: "finalize_item", projectId: "proje-tarih", itemId: "divrigi-ulu-camii", records: [] }, busenur.token);
  assert.strictEqual(fin.status, 200);
  const app = await callRec("PUT", "", { action: "teacher_review", projectId: "proje-tarih", itemId: "divrigi-ulu-camii", status: "approved", feedbackMessage: "Harika!" }, teacher.token);
  assert.strictEqual(app.status, 200);
  const reopen = await callRec("POST", "", { action: "reopen_item_edit", projectId: "proje-tarih", itemId: "divrigi-ulu-camii" }, busenur.token);
  assert.strictEqual(reopen.status, 200, "Onaylanan çalışma bile Düzenlemeye Devam Et ile açılabilmeli");
  assert.strictEqual(reopen.data.status, "editing");
  const editAfterApprove = await callRec("POST", "", { projectId: "proje-tarih", itemId: "divrigi-ulu-camii", criterionKey: "c1_yapi_adi", content: "Divriği Ulu Camii ve Darüşşifası (Güncellendi)", clientVersion: 1 }, busenur.token);
  assert.strictEqual(editAfterApprove.status, 200);
  assert.strictEqual(editAfterApprove.data.version, 2);
  console.log("4. Kesinleştirme ve öğretmen onayı sonrası sınırsız düzenleme ✅");

  // 5. Optimistic concurrency conflict detection (409) & forceOverwrite resolution
  const staleSave = await callRec("POST", "", { projectId: "proje-tarih", itemId: "divrigi-ulu-camii", criterionKey: "c1_yapi_adi", content: "Eski cihaz metni", clientVersion: 1 }, busenur.token);
  assert.strictEqual(staleSave.status, 409, "Eski sürümle çakışan kayıt 409 conflict dönmeli");
  assert.strictEqual(staleSave.data.status, "conflict");
  assert.strictEqual(staleSave.data.currentVersion, 2);
  const resolvedSave = await callRec("POST", "", { projectId: "proje-tarih", itemId: "divrigi-ulu-camii", criterionKey: "c1_yapi_adi", content: "Birleştirilmiş nihai metin", clientVersion: 2, forceOverwrite: true }, busenur.token);
  assert.strictEqual(resolvedSave.status, 200);
  assert.strictEqual(resolvedSave.data.version, 3);
  console.log("5. Eş zamanlı düzenleme çakışma kontrolü (409 + güvenli çözüm) ✅");

  // 6. Revision restore creates new version without losing history
  const rest = await callRec("PUT", "", { action: "restore_revision", revisionId: busRev.id }, busenur.token);
  assert.strictEqual(rest.status, 200);
  assert.strictEqual(rest.data.record.version, 4);
  console.log("6. Sürüm geçmişi geri yükleme ✅");

  // 7. GET exposes unmatchedSources & Word .docx contains per-criterion KAYNAK (and no fake KAYNAK on empty criteria)
  const getP1 = await callRec("GET", "projectId=proje-tarih&fresh=true", null, busenur.token);
  assert.strictEqual(getP1.status, 200);
  assert.ok(getP1.data.unmatchedSources["susamislar-konagi"], "Eşleştirilmemiş kaynak meta bilgisi dönmeli");
  const docxRes = await callRec("GET", "projectId=proje-tarih&exportDocx=single&itemId=divrigi-ulu-camii", null, busenur.token);
  assert.strictEqual(docxRes.status, 200);
  assert.ok(docxRes.headers.get("Content-Type").includes("wordprocessingml.document"));
  const docxStr = docxRes.data.toString("utf8");
  assert.ok(docxStr.includes("KAYNAK: https://www.kulturportali.gov.tr/portal/divrigiulucamiivedarussifasi"), "Word belgesi kriter altındaki KAYNAK bağlantısını içermeli");
  assert.strictEqual((docxStr.match(/KAYNAK:/g) || []).length, 1, "Kaynağı boş olan diğer kriterlerde sahte KAYNAK satırı olmamalı");
  console.log("7. unmatchedSources yayını ve Word (.docx) kriter bazlı KAYNAK doğrulaması ✅");

  console.log("\n🎉 TÜM CLOUDFLARE WORKER ENTEGRASYON & GÜVENLİK TESTLERİ BAŞARIYLA GEÇTİ (7/7)!");
}

run().catch(err => { console.error("❌ TEST FAILED:", err); process.exit(1); });
