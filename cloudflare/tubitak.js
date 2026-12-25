// ============================================================================
// ROTALI FENCİ — TÜBİTAK 2204-B CLOUDFLARE WORKER MODULE (NORMALIZED D1 + KV)
// ============================================================================
const TUBITAK_CRITERION_ALIASES = {
  c4_konumu: ["c1_location", "c5_konum_ada_parsel", "c2_tescil_konum"],
  c5_yaptiran: ["c3_banisi"],
  c7_mimari_tarz: ["c4_mimari", "c8_susleme_sanat", "c3_mimari_ozellik", "c1_mimari"],
  c10_yapim_malzemesi: ["c6_kullanilan_malzeme"],
  c11_plan: ["c7_plan_tipi"],
  c14_restorasyon: ["c13_onarimlar"],
  c15_kulturel_miras_tescil: ["c14_gunumuz_durumu"],
  c18_kaynak: ["c16_kaynakca", "c18_degerlendirme"]
};
const TUBITAK_ITEM_ALIASES = {
  "divrigi-ulu-camii": "divrigi-ulu-camii-darussifasi",
  "divrigi-ulu-camii-darussifasi": "divrigi-ulu-camii",
  "bilim-01-bircendi": "bircendi",
  "bircendi": "bilim-01-bircendi"
};

let _seedCache = null;
let _seedFetchedAt = 0;

const _crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32Bytes(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = _crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipBytes(entries) {
  const enc = new TextEncoder();
  const localParts = [], centralParts = [];
  let offset = 0;
  for (const entry of entries) {
    const nameBytes = enc.encode(entry.name);
    const dataBytes = (entry.data instanceof Uint8Array) ? entry.data : enc.encode(String(entry.data || ""));
    const crc = crc32Bytes(dataBytes);
    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
    lv.setUint32(14, crc, true); lv.setUint32(18, dataBytes.length, true); lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true); local.set(nameBytes, 30);
    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true);
    cv.setUint32(16, crc, true); cv.setUint32(20, dataBytes.length, true); cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true); cv.setUint32(42, offset, true); central.set(nameBytes, 46);
    localParts.push(local, dataBytes); centralParts.push(central);
    offset += local.length + dataBytes.length;
  }
  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true); ev.setUint32(16, offset, true);
  const out = new Uint8Array(offset + centralSize + 22);
  let pos = 0;
  for (const p of localParts) { out.set(p, pos); pos += p.length; }
  for (const p of centralParts) { out.set(p, pos); pos += p.length; }
  out.set(eocd, pos);
  return out;
}

function escapeXml(str) {
  return String(str || "").replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

function buildDocxFromParagraphs(title, metaLines, bodyParagraphs) {
  const pXml = [];
  if (title) pXml.push(`<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:after="160"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="28"/></w:rPr><w:t xml:space="preserve">${escapeXml(title)}</w:t></w:r></w:p>`);
  for (const ml of (metaLines || [])) pXml.push(`<w:p><w:pPr><w:spacing w:after="80"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="22"/></w:rPr><w:t xml:space="preserve">${escapeXml(ml)}</w:t></w:r></w:p>`);
  for (const line of bodyParagraphs) {
    const isH = typeof line === "object" && line.heading;
    const text = typeof line === "object" ? line.text : line;
    pXml.push(isH
      ? `<w:p><w:pPr><w:spacing w:before="180" w:after="80"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="24"/></w:rPr><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`
      : `<w:p><w:pPr><w:jc w:val="both"/><w:spacing w:line="360" w:lineRule="auto" w:after="120"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="24"/></w:rPr><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`);
  }
  const ct = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${pXml.join("")}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1417" w:right="1417" w:bottom="1417" w:left="1417"/></w:sectPr></w:body></w:document>`;
  return buildZipBytes([{ name: "[Content_Types].xml", data: ct }, { name: "_rels/.rels", data: rels }, { name: "word/document.xml", data: doc }]);
}

function getRecordValueWithAliases(recordsMap, itemId, critKey) {
  if (!recordsMap || !itemId || !critKey) return "";
  const direct = recordsMap[`${itemId}__${critKey}`];
  if (direct && typeof direct.content === "string" && direct.content.trim()) return direct.content;
  const altItem = TUBITAK_ITEM_ALIASES[itemId];
  if (altItem) {
    const r = recordsMap[`${altItem}__${critKey}`];
    if (r && typeof r.content === "string" && r.content.trim()) return r.content;
  }
  for (const aKey of (TUBITAK_CRITERION_ALIASES[critKey] || [])) {
    const r1 = recordsMap[`${itemId}__${aKey}`];
    if (r1 && typeof r1.content === "string" && r1.content.trim()) return r1.content;
    if (altItem) {
      const r2 = recordsMap[`${altItem}__${aKey}`];
      if (r2 && typeof r2.content === "string" && r2.content.trim()) return r2.content;
    }
  }
  return (direct && typeof direct.content === "string") ? direct.content : "";
}

function extractItemParagraphs(item, projId, criteriaList, recordsMap, academicMode = false) {
  const paras = [];
  if (projId === "proje-siyer") {
    const slots = [
      { label: "1. OLAY", olay: "c1_olay", kok: "c2_kok_deger", kay: "c3_kaynakca", leg: null },
      { label: "2. OLAY", olay: "c1_olay_2", kok: "c2_kok_deger_2", kay: "c3_kaynakca_2", leg: `${item.id}__ev_2` },
      { label: "3. OLAY", olay: "c1_olay_3", kok: "c2_kok_deger_3", kay: "c3_kaynakca_3", leg: `${item.id}__ev_3` }
    ];
    for (const s of slots) {
      const o = getRecordValueWithAliases(recordsMap, item.id, s.olay) || (s.leg ? getRecordValueWithAliases(recordsMap, s.leg, "c1_olay") : "");
      const k = getRecordValueWithAliases(recordsMap, item.id, s.kok) || (s.leg ? getRecordValueWithAliases(recordsMap, s.leg, "c2_kok_deger") : "");
      const c = getRecordValueWithAliases(recordsMap, item.id, s.kay) || (s.leg ? getRecordValueWithAliases(recordsMap, s.leg, "c3_kaynakca") : "");
      if (!o.trim() && !k.trim() && !c.trim()) continue;
      if (academicMode) paras.push({ heading: true, text: `${item.year} Yılı – ${s.label}` });
      for (const blk of [o, k ? `Kök Değerler: ${k}` : "", c ? `KAYNAK: ${c}` : ""]) {
        for (const ln of String(blk || "").replace(/\r\n/g, "\n").split("\n")) if (ln.trim()) paras.push(ln.trim());
      }
    }
    return paras;
  }
  const bulkKey = projId === "proje-tarih" ? "c18_kaynak" : (projId === "proje-bilim" ? "c13_kaynakca" : null);
  const contentCriteria = (criteriaList || []).filter(c => c && c.key !== bulkKey);
  let hasAnyPerCriterionSource = false;

  for (const crit of contentCriteria) {
    const val = getRecordValueWithAliases(recordsMap, item.id, crit.key);
    const text = (val && val.trim()) ? val : (item.criteria?.[crit.key] || (crit.key === "c1_bilim_insani_adi" ? (item.title || "") : ""));
    const srcVal = getRecordValueWithAliases(recordsMap, item.id, `${crit.key}_kaynak`);
    const hasSrc = Boolean(srcVal && srcVal.trim());
    if (!String(text || "").trim() && !hasSrc) continue;
    if (academicMode) paras.push({ heading: true, text: crit.title || crit.key });
    if (String(text || "").trim()) {
      for (const ln of String(text).replace(/\r\n/g, "\n").split("\n")) if (ln.trim()) paras.push(ln.trim());
    }
    if (hasSrc) {
      hasAnyPerCriterionSource = true;
      const srcLines = String(srcVal).replace(/\r\n/g, "\n").split("\n").map(l => l.trim()).filter(Boolean);
      if (srcLines.length === 1) {
        paras.push(`KAYNAK: ${srcLines[0]}`);
      } else if (srcLines.length > 1) {
        paras.push("KAYNAK:");
        for (const sl of srcLines) paras.push(sl);
      }
    }
  }

  // Eşleştirilmemiş eski toplu kaynak varsa ve kriter bazlı kaynak henüz girilmemişse Word çıktısında koru
  if (bulkKey && !hasAnyPerCriterionSource) {
    const legacyBulk = getRecordValueWithAliases(recordsMap, item.id, bulkKey);
    if (legacyBulk && legacyBulk.trim()) {
      if (academicMode) paras.push({ heading: true, text: "KAYNAK (Eski Toplu Kayıt)" });
      for (const ln of legacyBulk.replace(/\r\n/g, "\n").split("\n")) if (ln.trim()) paras.push(ln.trim());
    }
  }
  return paras;
}

function makeAttachmentHeader(asciiName, utf8Name) {
  return `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(utf8Name)}`;
}

export function createTubitakHandlers(deps) {
  const { PROJECT_PASSWORDS, RAW_BASE, normalizeTr, sanitizeFileName, generateToken, verifyToken, jsonResp, fetchGistFile, patchGistFile, logEvent } = deps;

  async function getSeedFull() {
    const now = Date.now();
    if (_seedCache && (now - _seedFetchedAt) < 300000) return _seedCache;
    for (const u of [`${RAW_BASE}/Web%20Sitem/data/tubitak-seed-data.json`, `${RAW_BASE}/data/tubitak-seed-data.json`]) {
      try {
        const r = await fetch(u, { cf: { cacheTtl: 300, cacheEverything: true } });
        if (r.ok) { _seedCache = await r.json(); _seedFetchedAt = now; return _seedCache; }
      } catch {}
    }
    return _seedCache || { projects: {} };
  }

  function getProjectSeedInfo(seedObj, projectId = "proje-tarih") {
    const proj = seedObj?.projects?.[projectId] || {};
    let students = Array.isArray(proj.studentTeam) ? [...proj.studentTeam] : [];
    if (students.length === 0 && Array.isArray(proj.items)) {
      const m = {};
      for (const it of proj.items) if (it.assignedStudentId && !m[it.assignedStudentId]) m[it.assignedStudentId] = { id: it.assignedStudentId, name: it.assignedStudentName || it.assignedStudentId };
      students = Object.values(m);
    }
    const itemMap = {};
    for (const it of (proj.items || [])) itemMap[it.id] = it.assignedStudentId || null;
    return { proj, students, itemMap };
  }

  function matchStudentInTeam(team, studentId, rawName) {
    if (!Array.isArray(team) || !team.length) return null;
    if (studentId) { const byId = team.find(s => s.id === studentId); if (byId) return byId; }
    const normIn = normalizeTr(rawName || "");
    if (!normIn) return null;
    return team.find(s => normalizeTr(s.name) === normIn || s.id === normIn) || team.find(s => {
      const sNorm = normalizeTr(s.name), sw = sNorm.split(" ").filter(Boolean), iw = normIn.split(" ").filter(Boolean);
      return (sw.length > 1 && sw.every(w => normIn.includes(w))) || (iw.length >= 2 && iw.every(w => sNorm.includes(w)));
    }) || null;
  }

  function resolveSessionStuId(session, students) {
    const rawId = String(session?.studentId || "").trim();
    if (students.some(s => s.id === rawId)) return rawId;
    return matchStudentInTeam(students, "", session?.studentName || "")?.id || null;
  }

  async function getAssignedStuId(env, projectId, itemId, itemMap) {
    const baseId = projectId === "proje-siyer" ? String(itemId || "").split("__ev_")[0] : String(itemId || "");
    if (env.ROTALI_DB && baseId) {
      try {
        const row = await env.ROTALI_DB.prepare(`SELECT payload_json FROM tubitak_items_meta WHERE meta_group = ? AND item_id = ?`).bind(`${projectId}_assignments`, baseId).first();
        if (row?.payload_json) { const p = JSON.parse(row.payload_json); if (p?.assignedStudentId) return p.assignedStudentId; }
      } catch {}
    }
    return itemMap[baseId] || null;
  }

  async function checkItemWriteAuth(env, session, projectId, itemId, seedInfo) {
    if (session.role === "teacher") return null;
    if (session.projectId !== "all" && projectId !== session.projectId) {
      return jsonResp({ ok: false, error: "Bu projeye veri kaydetme yetkiniz yok!" }, 403);
    }
    if (projectId === "proje-tarih" || projectId === "proje-bilim" || projectId === "proje-siyer") {
      const sId = resolveSessionStuId(session, seedInfo.students);
      const aId = await getAssignedStuId(env, projectId, itemId, seedInfo.itemMap);
      if (sId && aId && sId !== aId) {
        return jsonResp({ ok: false, error: "Bu kayıt başka bir öğrenciye atanmıştır. Yalnızca kendi atanmış kayıtlarınızı düzenleyebilirsiniz." }, 403);
      }
    }
    return null;
  }

  async function resolveEffectiveStudent(env, session, bodyOrQuery, projectId, itemId, seedInfo) {
    const { students, itemMap } = seedInfo;
    const assignedStuId = await getAssignedStuId(env, projectId, itemId, itemMap);
    const assignedStu = students.find(s => s.id === assignedStuId) || null;
    const explicitId = String(bodyOrQuery?.studentId || "").trim();
    if (explicitId) { const m = students.find(s => s.id === explicitId); if (m) return { id: m.id, name: String(bodyOrQuery?.studentName || m.name).trim() }; }
    const explicitName = String(bodyOrQuery?.studentName || "").trim();
    if (explicitName && explicitName !== "Öğrenci Araştırmacı") { const m = matchStudentInTeam(students, "", explicitName); if (m) return { id: m.id, name: m.name }; }
    const sId = resolveSessionStuId(session, students);
    if (sId) { const m = students.find(s => s.id === sId); if (m) return { id: m.id, name: (session.studentName && session.studentName !== "Öğrenci Araştırmacı") ? session.studentName : m.name }; }
    if (assignedStu) return { id: assignedStu.id, name: assignedStu.name };
    return { id: session?.studentId || "student", name: (session?.studentName && session.studentName !== "Öğrenci Araştırmacı") ? session.studentName : "Öğrenci Araştırmacı" };
  }

  const rowToRec = r => ({
    id: r.record_key, projectId: r.project_id, itemId: r.item_id, criterionKey: r.criterion_key,
    content: r.content ?? "", studentId: r.student_id || "", studentName: r.student_name || "",
    version: Number(r.version || 1), status: r.status || "draft", updatedAt: r.updated_at || "",
    ...(r.explicit_delete ? { explicitDelete: true } : {})
  });

  async function recordAuditT(env, action, projectId, itemId, studentId, status, details = "") {
    if (!env.ROTALI_DB) return;
    try {
      await env.ROTALI_DB.prepare(`INSERT INTO tubitak_audit_log (action, project_id, item_id, student_id, status, details, created_at) VALUES (?,?,?,?,?,?,?)`)
        .bind(String(action).slice(0, 64), String(projectId || "").slice(0, 64), String(itemId || "").slice(0, 128), String(studentId || "").slice(0, 128), String(status).slice(0, 32), String(details).slice(0, 1000), new Date().toISOString()).run();
    } catch {}
  }

  async function batchUpsertRecords(env, rows, ignoreExisting = false) {
    if (!rows?.length) return;
    const verb = ignoreExisting ? "INSERT OR IGNORE" : "INSERT OR REPLACE";
    const stmts = [];
    for (let i = 0; i < rows.length; i += 8) {
      const ch = rows.slice(i, i + 8), p = [];
      for (const r of ch) p.push(String(r.record_key), String(r.project_id || "proje-tarih"), String(r.item_id || ""), String(r.criterion_key || ""), String(r.content ?? ""), String(r.student_id || ""), String(r.student_name || ""), Number(r.version || 1), String(r.status || "draft"), r.explicit_delete ? 1 : 0, String(r.updated_at || new Date().toISOString()));
      stmts.push(env.ROTALI_DB.prepare(`${verb} INTO tubitak_records (record_key, project_id, item_id, criterion_key, content, student_id, student_name, version, status, explicit_delete, updated_at) VALUES ${ch.map(() => `(?,?,?,?,?,?,?,?,?,?,?)`).join(",")}`).bind(...p));
    }
    await env.ROTALI_DB.batch(stmts);
  }

  async function batchInsertRevisions(env, rows) {
    if (!rows?.length) return;
    const stmts = [];
    for (let i = 0; i < rows.length; i += 8) {
      const ch = rows.slice(i, i + 8), p = [];
      for (const r of ch) p.push(String(r.id), String(r.record_key || ""), String(r.project_id || "proje-tarih"), String(r.item_id || ""), String(r.criterion_key || ""), String(r.prev_content ?? ""), String(r.new_content ?? ""), String(r.student_id || ""), String(r.student_name || ""), Number(r.version || 1), String(r.status || ""), String(r.created_at || new Date().toISOString()));
      stmts.push(env.ROTALI_DB.prepare(`INSERT OR IGNORE INTO tubitak_revisions (id, record_key, project_id, item_id, criterion_key, prev_content, new_content, student_id, student_name, version, status, created_at) VALUES ${ch.map(() => `(?,?,?,?,?,?,?,?,?,?,?,?)`).join(",")}`).bind(...p));
    }
    await env.ROTALI_DB.batch(stmts);
  }

  const tubReadCache = new Map(); // key: reqProj -> { version, data }

  async function getTubitakVersion(env) {
    if (!env.ROTALI_DB) return "0";
    const row = await env.ROTALI_DB.prepare(`SELECT value FROM sync_meta WHERE key = 'tubitak_version'`).first().catch(() => null);
    return String(row?.value || "1");
  }

  async function bumpTubitakVersion(env) {
    if (!env.ROTALI_DB) return "1";
    const cur = await getTubitakVersion(env);
    const next = String((parseInt(cur, 10) || 0) + 1);
    await env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO sync_meta (key, value, updated_at) VALUES ('tubitak_version', ?, ?)`).bind(next, new Date().toISOString()).run().catch(() => {});
    tubReadCache.clear();
    return next;
  }

  async function readFromD1(env, reqProj = "all", revLimit = 200, skipCache = false) {
    const curVer = !skipCache ? await getTubitakVersion(env) : null;
    const cacheKey = `${reqProj}::${revLimit}`;
    if (!skipCache && curVer && tubReadCache.has(cacheKey)) {
      const hit = tubReadCache.get(cacheKey);
      if (hit && hit.version === curVer) return hit.data;
    }
    const isAll = reqProj === "all";
    const [recR, revR, srcR, fbR, metaR, stuR, compR] = await env.ROTALI_DB.batch([
      isAll ? env.ROTALI_DB.prepare(`SELECT * FROM tubitak_records`) : env.ROTALI_DB.prepare(`SELECT * FROM tubitak_records WHERE project_id = ?`).bind(reqProj),
      isAll ? env.ROTALI_DB.prepare(`SELECT * FROM tubitak_revisions ORDER BY created_at DESC LIMIT ?`).bind(revLimit) : env.ROTALI_DB.prepare(`SELECT * FROM tubitak_revisions WHERE project_id = ? ORDER BY created_at DESC LIMIT ?`).bind(reqProj, revLimit),
      isAll ? env.ROTALI_DB.prepare(`SELECT * FROM tubitak_sources`) : env.ROTALI_DB.prepare(`SELECT * FROM tubitak_sources WHERE project_id = ?`).bind(reqProj),
      isAll ? env.ROTALI_DB.prepare(`SELECT * FROM tubitak_feedbacks ORDER BY created_at ASC`) : env.ROTALI_DB.prepare(`SELECT * FROM tubitak_feedbacks WHERE project_id = ? ORDER BY created_at ASC`).bind(reqProj),
      isAll ? env.ROTALI_DB.prepare(`SELECT * FROM tubitak_items_meta`) : env.ROTALI_DB.prepare(`SELECT * FROM tubitak_items_meta WHERE meta_group LIKE ?`).bind(`${reqProj}_%`),
      isAll ? env.ROTALI_DB.prepare(`SELECT * FROM tubitak_student_state`) : env.ROTALI_DB.prepare(`SELECT * FROM tubitak_student_state WHERE project_id = ?`).bind(reqProj),
      isAll ? env.ROTALI_DB.prepare(`SELECT * FROM tubitak_comparisons`) : env.ROTALI_DB.prepare(`SELECT * FROM tubitak_comparisons WHERE project_id = ?`).bind(reqProj)
    ]);

    const records = {}, sources = {}, itemsMeta = {}, studentState = {}, comparisons = {};
    for (const r of (recR.results || [])) records[r.record_key] = rowToRec(r);
    const revisions = (revR.results || []).reverse().map(r => ({
      id: r.id, recordKey: r.record_key, projectId: r.project_id, itemId: r.item_id, criterionKey: r.criterion_key,
      prevContent: r.prev_content ?? "", newContent: r.new_content ?? "", studentId: r.student_id || "", studentName: r.student_name || "",
      version: Number(r.version || 1), ...(r.status ? { status: r.status } : {}), createdAt: r.created_at || ""
    }));
    for (const s of (srcR.results || [])) sources[s.id] = { id: s.id, projectId: s.project_id, itemId: s.item_id, title: s.title, author: s.author || "", year: s.year || "", publisher: s.publisher || "", page: s.page || "", url: s.url || "", description: s.description || "", studentId: s.student_id || "", studentName: s.student_name || "", createdAt: s.created_at || "" };
    const feedbacks = (fbR.results || []).map(f => ({ id: f.id, projectId: f.project_id, itemId: f.item_id, teacherName: f.teacher_name || "Öğretmen", message: f.message || "", status: f.status || "", createdAt: f.created_at || "" }));
    for (const m of (metaR.results || [])) {
      if (!itemsMeta[m.meta_group]) itemsMeta[m.meta_group] = {};
      try { itemsMeta[m.meta_group][m.item_id] = JSON.parse(m.payload_json); } catch { itemsMeta[m.meta_group][m.item_id] = m.payload_json; }
    }
    for (const st of (stuR.results || [])) studentState[st.student_id] = { projectId: st.project_id, itemId: st.item_id || "", studentName: st.student_name || "", updatedAt: st.updated_at || "" };
    for (const c of (compR.results || [])) { try { comparisons[c.id] = JSON.parse(c.payload_json); } catch {} }

    const mergeMeta = suffix => isAll
      ? { ...(itemsMeta[`proje-tarih_${suffix}`] || {}), ...(itemsMeta[`proje-bilim_${suffix}`] || {}), ...(itemsMeta[`proje-siyer_${suffix}`] || {}) }
      : (itemsMeta[`${reqProj}_${suffix}`] || {});
    const incSiyer = isAll || reqProj === "proje-siyer";
    const result = {
      records, revisions, sources, feedbacks, itemsMeta, studentState, comparisons,
      assignments: mergeMeta("assignments"), finalized: mergeMeta("finalized"), archived: mergeMeta("archived"),
      unmatchedSources: mergeMeta("unmatched_sources"),
      siyerEvents: incSiyer ? (itemsMeta["proje-siyer_events"] || {}) : {},
      siyerYearFlags: incSiyer ? (itemsMeta["proje-siyer_year_flags"] || {}) : {}
    };
    if (curVer) tubReadCache.set(cacheKey, { version: curVer, data: result });
    return result;
  }

  async function mirrorD1ToKvAndGist(env) {
    if (!env.ROTALI_DB) return;
    try {
      // Bump version so polling tabs detect change using 1-row ?meta=1 check
      await bumpTubitakVersion(env);
      // Throttle private KV snapshot to once per 5 min to protect KV Free 1,000 writes/day limit
      const lastRow = await env.ROTALI_DB.prepare(`SELECT value FROM sync_meta WHERE key = 'tubitak_kv_backup_at'`).first().catch(() => null);
      const lastMs = lastRow?.value ? Date.parse(lastRow.value) : 0;
      if (Number.isFinite(lastMs) && (Date.now() - lastMs) < 5 * 60 * 1000) {
        return;
      }
      const full = await readFromD1(env, "all", 2000, true);
      const nowIso = new Date().toISOString();
      const snapshot = {
        records: full.records, sources: full.sources, reviews: {}, itemsMeta: full.itemsMeta,
        revisions: full.revisions, feedbacks: full.feedbacks, comparisons: full.comparisons,
        studentState: full.studentState, updatedAt: nowIso
      };
      const raw = JSON.stringify(snapshot);
      // GİZLİLİK KORUMASI: Öğrenci kayıtları ASLA halka açık GitHub/Gist deposuna yazılmaz;
      // yalnızca özel Cloudflare D1 + özel Cloudflare KV yedeklerinde saklanır.
      if (env.ROTALI_FILES_KV && raw.length < 20 * 1024 * 1024) {
        await env.ROTALI_FILES_KV.put("backups/tubitak_latest_snapshot.json", raw, {
          metadata: { recordsCount: Object.keys(full.records).length, bytes: raw.length, updatedAt: nowIso }
        });
        await env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO sync_meta (key, value, updated_at) VALUES ('tubitak_kv_backup_at', ?, ?)`).bind(nowIso, nowIso).run().catch(() => {});
      }
      logEvent("info", "tubitak_private_kv_mirror_ok", { recordsCount: Object.keys(full.records).length, bytes: raw.length });
    } catch (e) {
      logEvent("warn", "tubitak_mirror_failed", { error: e.message });
    }
  }

  async function handleTubitakAuth(request, env, url, secret) {
    if (request.method === "GET") {
      if (url.searchParams.get("action") === "get_team") {
        const pass = normalizeTr(url.searchParams.get("password") || "").replace(/\s+/g, "");
        const pAuth = PROJECT_PASSWORDS[pass];
        if (!pAuth) return jsonResp({ ok: false, error: "Geçersiz şifre." }, 401);
        const seed = await getSeedFull();
        return jsonResp({ ok: true, projectId: pAuth.projectId, projectName: pAuth.projectName, role: pAuth.role, team: seed?.projects?.[pAuth.projectId]?.studentTeam || [] });
      }
      const tok = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
      const verified = await verifyToken(tok, secret);
      return verified ? jsonResp({ ok: true, session: verified }) : jsonResp({ ok: false, error: "Geçersiz veya süresi dolmuş oturum." }, 401);
    }
    if (request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      const rawPass = String(body.password || "").trim();
      const cleanPass = normalizeTr(rawPass).replace(/\s+/g, "");
      if (!cleanPass) return jsonResp({ ok: false, error: "Lütfen şifrenizi giriniz." }, 400);

      // 4. Proje: Bilimin Rotasını Çizenler (Fen Bilimleri) — fenrota veya şifre-only girişi
      // Güvenlik: Şifre kaynak kodunda asla açık saklanmaz; sunucu env sırrı (SHA-256 hash) kullanılır.
      const cleanUser = normalizeTr(body.username || body.studentName || "").replace(/\s+/g, "");
      const expectedHash = String(env.TUBITAK_FEN_PASS_HASH || "").trim().toLowerCase();
      const expectedPlain = String(env.TUBITAK_FEN_PASS || "").trim();
      const hasFenSecret = Boolean(expectedHash || expectedPlain);
      const tryFenAuth = cleanUser === "fenrota" || (!cleanUser && !PROJECT_PASSWORDS[cleanPass] && hasFenSecret);
      if (tryFenAuth) {
        let fenMatched = false;
        if (expectedHash && globalThis.crypto && crypto.subtle) {
          const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(rawPass));
          const gotHash = Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, "0")).join("");
          fenMatched = gotHash === expectedHash;
        } else if (expectedPlain) {
          fenMatched = rawPass === expectedPlain;
        } else if (cleanUser === "fenrota") {
          return jsonResp({ ok: false, error: "Bilimin Rotasını Çizenler giriş sırrı (TUBITAK_FEN_PASS_HASH) sunucuda tanımlı değil." }, 503);
        }
        if (fenMatched) {
          const iat = Date.now(), exp = iat + 24 * 3600 * 1000;
          const payload = {
            role: "student",
            projectId: "proje-fen",
            projectName: "Bilimin Rotasını Çizenler",
            studentId: "fenrota-team",
            studentName: "Fen Bilimleri Araştırma Ekibi",
            studentPin: "FEN",
            isSharedAccount: true,
            iat,
            exp
          };
          const token = await generateToken(payload, secret);
          return jsonResp({ ok: true, token, ...payload, expiresAt: exp });
        }
        if (cleanUser === "fenrota") {
          return jsonResp({ ok: false, error: "Hatalı şifre! Lütfen öğretmeninizden aldığınız şifreyi kontrol ediniz." }, 401);
        }
      }

      const pAuth = PROJECT_PASSWORDS[cleanPass];
      if (!pAuth) return jsonResp({ ok: false, error: "Hatalı şifre! Lütfen öğretmeninizden aldığınız şifreyi kontrol ediniz." }, 401);
      const isTeacher = pAuth.role === "teacher";
      const effectiveName = String(body.username || body.studentName || "").trim();
      let finalStudentId = isTeacher ? "teacher-admin" : `stu-${cleanPass.slice(0, 4)}-100`;
      let finalStudentName = isTeacher ? (effectiveName || pAuth.defaultTeacherName || "rotali58") : (effectiveName || "Öğrenci Araştırmacı");
      const finalStudentPin = String(body.studentPin || (isTeacher ? "ADM" : "100"));

      if (!isTeacher) {
        const seed = await getSeedFull();
        const team = seed?.projects?.[pAuth.projectId]?.studentTeam || [];
        const matched = matchStudentInTeam(team, body.studentId || "", effectiveName);
        if (matched) { finalStudentId = matched.id; finalStudentName = matched.name; }
        else if (effectiveName) {
          for (const [otherPid, otherProj] of Object.entries(seed?.projects || {})) {
            if (otherPid !== pAuth.projectId && matchStudentInTeam(otherProj?.studentTeam || [], "", effectiveName)) {
              return jsonResp({ ok: false, error: "Girdiğiniz öğrenci adı bu proje ekibine ait değildir. Lütfen kendi proje şifrenizle giriş yapınız." }, 403);
            }
          }
          const slug = normalizeTr(effectiveName).replace(/[^a-z0-9]/g, "").slice(0, 12) || "100";
          finalStudentId = `stu-${cleanPass.slice(0, 4)}-${slug}`;
        }
      }
      const iat = Date.now(), exp = iat + (isTeacher ? 12 : 24) * 3600 * 1000;
      const payload = { role: pAuth.role, projectId: pAuth.projectId, projectName: pAuth.projectName, studentId: finalStudentId, studentName: finalStudentName, studentPin: finalStudentPin, iat, exp };
      const token = await generateToken(payload, secret);
      return jsonResp({ ok: true, token, ...payload, expiresAt: exp });
    }
    return jsonResp({ ok: false, error: "Method not allowed" }, 405);
  }

  async function handleReopen(env, ctx, session, body, now) {
    const { projectId, itemId } = body;
    if (!projectId || !itemId) return jsonResp({ ok: false, error: "Eksik parametreler (projectId, itemId zorunludur)." }, 400);
    const seedInfo = getProjectSeedInfo(await getSeedFull(), projectId);
    const authErr = await checkItemWriteAuth(env, session, projectId, itemId, seedInfo);
    if (authErr) return authErr;
    const effStu = await resolveEffectiveStudent(env, session, body, projectId, itemId, seedInfo);
    const metaGroup = `${projectId}_finalized`;
    const prevRow = await env.ROTALI_DB.prepare(`SELECT payload_json FROM tubitak_items_meta WHERE meta_group = ? AND item_id = ?`).bind(metaGroup, itemId).first();
    let prevMeta = {};
    try { if (prevRow?.payload_json) prevMeta = JSON.parse(prevRow.payload_json); } catch {}
    const prevStatus = String(prevMeta.status || "finalized");
    const updatedMeta = { ...prevMeta, itemId, studentId: effStu.id, studentName: effStu.name, status: "editing", previousStatus: prevStatus, reopenedAt: now };
    await env.ROTALI_DB.batch([
      env.ROTALI_DB.prepare(`UPDATE tubitak_records SET status = 'editing', updated_at = ? WHERE project_id = ? AND (item_id = ? OR item_id LIKE ?)`).bind(now, projectId, itemId, `${itemId}__ev_%`),
      env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO tubitak_items_meta (meta_group, item_id, payload_json, updated_at) VALUES (?,?,?,?)`).bind(metaGroup, itemId, JSON.stringify(updatedMeta), now),
      env.ROTALI_DB.prepare(`INSERT OR IGNORE INTO tubitak_revisions (id, record_key, project_id, item_id, criterion_key, prev_content, new_content, student_id, student_name, version, status, created_at) VALUES (?,?,?,?,'editing',?,'[Düzenlemeye Devam Et - Yeniden Açıldı]',?,?,1,'editing',?)`).bind(`rev-edit-${Date.now()}-${Math.floor(Math.random() * 10000)}`, `${itemId}__editing`, projectId, itemId, prevStatus, effStu.id, effStu.name, now)
    ]);
    const verify = await env.ROTALI_DB.prepare(`SELECT payload_json FROM tubitak_items_meta WHERE meta_group = ? AND item_id = ?`).bind(metaGroup, itemId).first();
    if (!verify) return jsonResp({ ok: false, error: "Yeniden düzenleme durumu doğrulanamadı." }, 500);
    await recordAuditT(env, "reopen_item_edit", projectId, itemId, effStu.id, "ok", `Reopened from ${prevStatus}`);
    ctx.waitUntil(mirrorD1ToKvAndGist(env));
    return jsonResp({ ok: true, verified: true, status: "editing", previousStatus: prevStatus, message: "Araştırma yeniden düzenlemeye açıldı.", updatedAt: now });
  }

  async function handleComparison(env, ctx, session, body, action, now) {
    if (session.role !== "teacher" && session.projectId !== "all" && session.projectId !== "proje-tarih") {
      return jsonResp({ ok: false, error: "Karşılaştırmalı tarih modülü yalnızca 1. Proje ekibine ve öğretmene açıktır." }, 403);
    }
    if (action === "save_comparison") {
      const c = body.comparison;
      if (!c || typeof c !== "object") return jsonResp({ ok: false, error: "Geçersiz karşılaştırma verisi." }, 400);
      const compId = String(c.id || `comp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`).trim();
      const exRow = await env.ROTALI_DB.prepare(`SELECT payload_json FROM tubitak_comparisons WHERE id = ?`).bind(compId).first();
      const ex = exRow?.payload_json ? JSON.parse(exRow.payload_json) : null;
      if (ex && session.role !== "teacher" && ex.studentId && ex.studentId !== session.studentId) return jsonResp({ ok: false, error: "Yalnızca kendi karşılaştırma araştırmanızı düzenleyebilirsiniz." }, 403);
      const monIds = Array.isArray(c.monumentIds) ? c.monumentIds.slice(0, 3) : [];
      if (monIds.length < 2) return jsonResp({ ok: false, error: "Karşılaştırma için en az 2 tarihî eser seçilmelidir." }, 400);
      const comp = {
        id: compId, projectId: "proje-tarih", groupId: String(c.groupId || "genel").trim(), groupTitle: String(c.groupTitle || "Tarihî Yapılar").trim(),
        monumentIds: monIds, studentId: ex?.studentId || session.studentId || "ogrenci", studentName: ex?.studentName || session.studentName || "Öğrenci",
        question: String(c.question || "").trim(), similarities: String(c.similarities || "").trim(), differences: String(c.differences || "").trim(),
        continuity: String(c.continuity || "").trim(), evidenceAnalysis: String(c.evidenceAnalysis || "").trim(), conclusion: String(c.conclusion || "").trim(),
        tableData: (c.tableData && typeof c.tableData === "object") ? c.tableData : {}, evidences: Array.isArray(c.evidences) ? c.evidences : [],
        status: (c.status === "submitted" || c.status === "draft") ? c.status : (ex?.status || "draft"), rubric: ex?.rubric || null,
        createdAt: ex?.createdAt || now, updatedAt: now
      };
      await env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO tubitak_comparisons (id, project_id, student_id, payload_json, updated_at) VALUES (?,'proje-tarih',?,?,?)`).bind(compId, comp.studentId, JSON.stringify(comp), now).run();
      ctx.waitUntil(mirrorD1ToKvAndGist(env));
      return jsonResp({ ok: true, verified: true, comparison: comp });
    }
    if (action === "delete_comparison") {
      const compId = String(body.comparisonId || "").trim();
      if (!compId) return jsonResp({ ok: false, error: "Karşılaştırma ID belirtilmedi." }, 400);
      const exRow = await env.ROTALI_DB.prepare(`SELECT payload_json FROM tubitak_comparisons WHERE id = ?`).bind(compId).first();
      if (!exRow) return jsonResp({ ok: false, error: "Silinecek karşılaştırma bulunamadı." }, 404);
      const ex = JSON.parse(exRow.payload_json);
      if (session.role !== "teacher" && ex.studentId && ex.studentId !== session.studentId) return jsonResp({ ok: false, error: "Yalnızca kendi karşılaştırma taslağınızı silebilirsiniz." }, 403);
      await env.ROTALI_DB.prepare(`DELETE FROM tubitak_comparisons WHERE id = ?`).bind(compId).run();
      ctx.waitUntil(mirrorD1ToKvAndGist(env));
      return jsonResp({ ok: true, verified: true, deletedId: compId });
    }
    if (action === "review_comparison") {
      if (session.role !== "teacher") return jsonResp({ ok: false, error: "Bu işlemi yalnızca yetkili öğretmen yapabilir." }, 403);
      const compId = String(body.comparisonId || "").trim();
      const exRow = await env.ROTALI_DB.prepare(`SELECT payload_json FROM tubitak_comparisons WHERE id = ?`).bind(compId).first();
      if (!exRow) return jsonResp({ ok: false, error: "Değerlendirilecek karşılaştırma bulunamadı." }, 404);
      const comp = JSON.parse(exRow.payload_json);
      if (["approved", "revision_requested", "submitted", "draft"].includes(body.status)) comp.status = body.status;
      const ri = body.rubric || {}, cl = v => Math.max(1, Math.min(4, Number(v) || 3));
      const d1 = cl(ri.dim1_accuracy), d2 = cl(ri.dim2_evidence), d3 = cl(ri.dim3_comparison), d4 = cl(ri.dim4_continuity), d5 = cl(ri.dim5_conclusion);
      comp.rubric = { dim1_accuracy: d1, dim2_evidence: d2, dim3_comparison: d3, dim4_continuity: d4, dim5_conclusion: d5, total: d1 + d2 + d3 + d4 + d5, feedback: String(body.feedback || ri.feedback || "").trim(), reviewedAt: now, reviewedBy: session.studentName || "rotali58" };
      comp.updatedAt = now;
      await env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO tubitak_comparisons (id, project_id, student_id, payload_json, updated_at) VALUES (?,'proje-tarih',?,?,?)`).bind(compId, comp.studentId || "", JSON.stringify(comp), now).run();
      ctx.waitUntil(mirrorD1ToKvAndGist(env));
      return jsonResp({ ok: true, verified: true, comparison: comp });
    }
    return jsonResp({ ok: false, error: "Geçersiz karşılaştırma işlemi." }, 400);
  }

  async function handleTubitakRecords(request, env, ctx, url, secret) {
    const tok = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim() || url.searchParams.get("token") || "";
    const session = await verifyToken(tok, secret);
    if (!session) return jsonResp({ ok: false, error: "Yetkisiz erişim. Lütfen geçerli proje şifrenizle giriş yapınız." }, 401);
    const { projectId: userProjectId, role: userRole, studentId: userStudentId } = session;
    const now = new Date().toISOString();

    if (request.method === "GET") {
      const reqProj = url.searchParams.get("projectId") || userProjectId;
      if (userRole !== "teacher" && userProjectId !== "all" && reqProj !== userProjectId) {
        return jsonResp({ ok: false, error: "Başka bir projenin kayıtlarına erişim yetkiniz bulunmuyor." }, 403);
      }

      // Hafif sürüm yoklama (yalnızca 1 D1 satırı okur -> günlük 5M satır kotasını %99.9 korur!)
      if (url.searchParams.get("meta") === "1") {
        const ver = await getTubitakVersion(env);
        return jsonResp({ ok: true, version: ver, projectId: reqProj, mode: "cloudflare-d1-normalized" });
      }

      if (url.searchParams.get("audit") === "students") {
        if (userRole !== "teacher") return jsonResp({ ok: false, error: "Öğrenci doğrulama raporu yalnızca yetkili öğretmen/yönetici hesabına açıktır." }, 403);
        const [seed, d1Data] = await Promise.all([getSeedFull(), readFromD1(env, "all", 100)]);
        const report = [];
        for (const pid of ["proje-tarih", "proje-bilim", "proje-siyer"]) {
          const proj = seed?.projects?.[pid] || {}, items = proj.items || [];
          const bulkKey = pid === "proje-tarih" ? "c18_kaynak" : (pid === "proje-bilim" ? "c13_kaynakca" : null);
          const crits = (proj.criteriaList || []).filter(c => c && c.key !== bulkKey);
          const assigns = d1Data.itemsMeta[`${pid}_assignments`] || {}, fins = d1Data.itemsMeta[`${pid}_finalized`] || {};
          const unmatchedMap = d1Data.itemsMeta[`${pid}_unmatched_sources`] || {};
          const flags = pid === "proje-siyer" ? (d1Data.itemsMeta["proje-siyer_year_flags"] || {}) : {};
          for (const stu of (proj.studentTeam || [])) {
            const stuItems = items.filter(it => (assigns[it.id]?.assignedStudentId || it.assignedStudentId) === stu.id);
            let itemsWithData = 0, finalizedCount = 0, filledCriteria = 0, totalRecs = 0, perCriterionSourcesCount = 0, unmatchedSourcesCount = 0, lastUpdatedAt = null;
            for (const it of stuItems) {
              const itemRecs = Object.values(d1Data.records).filter(r => r && r.projectId === pid && (r.itemId === it.id || (pid === "proje-siyer" && String(r.itemId || "").startsWith(`${it.id}__ev_`))) && String(r.content || "").trim().length > 0);
              totalRecs += itemRecs.length;
              let filled = 0;
              for (const c of crits) {
                if (getRecordValueWithAliases(d1Data.records, it.id, c.key).trim().length > 0) filled++;
                if (pid !== "proje-siyer" && getRecordValueWithAliases(d1Data.records, it.id, `${c.key}_kaynak`).trim().length > 0) perCriterionSourcesCount++;
              }
              if (pid === "proje-siyer") {
                for (const sk of ["c3_kaynakca", "c3_kaynakca_2", "c3_kaynakca_3"]) {
                  if (getRecordValueWithAliases(d1Data.records, it.id, sk).trim().length > 0) perCriterionSourcesCount++;
                }
              }
              if (unmatchedMap[it.id]) unmatchedSourcesCount++;
              filledCriteria += filled;
              if (filled > 0 || itemRecs.length > 0 || flags[it.id]?.status === "no_event_found") itemsWithData++;
              const f = fins[it.id];
              if (f && (f.status === "in_review" || f.status === "approved" || f.status === "finalized")) finalizedCount++;
              for (const r of itemRecs) if (r.updatedAt && (!lastUpdatedAt || r.updatedAt > lastUpdatedAt)) lastUpdatedAt = r.updatedAt;
            }
            report.push({
              projectId: pid, projectTitle: proj.title || pid, studentId: stu.id, studentName: stu.name, groupLabel: stu.groupLabel || "",
              assignedItemsCount: stuItems.length, itemsWithDataCount: itemsWithData, finalizedItemsCount: finalizedCount,
              nonEmptyRecordsCount: totalRecs, filledCriteriaCount: filledCriteria, totalCriteriaPossible: stuItems.length * crits.length,
              perCriterionSourcesCount, unmatchedSourcesCount,
              lastUpdatedAt, status: itemsWithData === stuItems.length ? "verified_complete" : (itemsWithData > 0 ? "verified_partial" : "no_records_found")
            });
          }
        }
        return jsonResp({ ok: true, generatedAt: now, totalRecordsInD1: Object.keys(d1Data.records).length, students: report });
      }

      let data = null, sourceMode = "cloudflare-d1-normalized";
      const tubVer = await getTubitakVersion(env);
      if (env.ROTALI_DB) {
        const forceFresh = url.searchParams.get("fresh") === "true";
        data = await readFromD1(env, reqProj, 200, forceFresh);
      }
      if (!data) {
        sourceMode = "gist-fallback-pre-migration";
        const g = await fetchGistFile("tubitak_cloud_db.json", env.GITHUB_TOKEN || "").catch(() => ({}));
        const isAll = reqProj === "all", im = g.itemsMeta || {};
        const mergeM = s => isAll ? { ...(im[`proje-tarih_${s}`] || {}), ...(im[`proje-bilim_${s}`] || {}), ...(im[`proje-siyer_${s}`] || {}) } : (im[`${reqProj}_${s}`] || {});
        const incS = isAll || reqProj === "proje-siyer";
        data = {
          records: Object.fromEntries(Object.entries(g.records || {}).filter(([, v]) => v && (isAll || v.projectId === reqProj))),
          revisions: (g.revisions || []).filter(r => r && (isAll || r.projectId === reqProj)).slice(-150),
          sources: Object.fromEntries(Object.entries(g.sources || {}).filter(([, v]) => v && (isAll || v.projectId === reqProj))),
          feedbacks: (g.feedbacks || []).filter(f => f && (isAll || f.projectId === reqProj)),
          assignments: mergeM("assignments"), finalized: mergeM("finalized"), archived: mergeM("archived"),
          studentState: g.studentState || {}, siyerEvents: incS ? (im["proje-siyer_events"] || {}) : {},
          siyerYearFlags: incS ? (im["proje-siyer_year_flags"] || {}) : {}, comparisons: g.comparisons || {}
        };
      }

      const expMode = url.searchParams.get("exportDocx");
      if (expMode === "comparison") {
        const cId = String(url.searchParams.get("comparisonId") || "").trim(), comp = data.comparisons[cId];
        if (!comp) return jsonResp({ ok: false, error: "İstenen karşılaştırma kaydı bulunamadı." }, 404);
        const paras = [
          { heading: true, text: "Araştırma Sorusu" }, comp.question || "-", { heading: true, text: "Benzerlikler" }, comp.similarities || "-",
          { heading: true, text: "Farklılıklar" }, comp.differences || "-", { heading: true, text: "Süreklilik ve Değişim" }, comp.continuity || "-",
          { heading: true, text: "Kanıt Değerlendirmesi" }, comp.evidenceAnalysis || "-", { heading: true, text: "Sonuç" }, comp.conclusion || "-"
        ];
        const bytes = buildDocxFromParagraphs(`KARŞILAŞTIRMALI TARİH RAPORU — ${comp.groupTitle || ""}`, [`Öğrenci: ${comp.studentName || "-"}`], paras);
        const fn = `Karsilastirmali_Tarih_${sanitizeFileName(comp.groupTitle || cId)}.docx`;
        return new Response(bytes, { status: 200, headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "Content-Disposition": `attachment; filename="${fn}"; filename*=UTF-8''${encodeURIComponent(fn)}`, "Access-Control-Allow-Origin": "*", "Access-Control-Expose-Headers": "Content-Disposition, X-Export-Paragraph-Count", "X-Export-Paragraph-Count": String(paras.length), "Cache-Control": "no-store" } });
      }
      if (expMode === "single" || expMode === "all") {
        if (expMode === "all" && userRole !== "teacher") return jsonResp({ ok: false, error: "Toplu Word indirme yalnızca yetkili öğretmen hesabından yapılabilir." }, 403);
        const eProj = (reqProj === "proje-bilim" || reqProj === "proje-tarih" || reqProj === "proje-siyer") ? reqProj : "proje-tarih";
        if (userRole !== "teacher" && userProjectId !== "all" && eProj !== userProjectId) return jsonResp({ ok: false, error: "Bu projenin kayıtlarına erişim yetkiniz bulunmuyor." }, 403);
        const seed = await getSeedFull(), projObj = seed?.projects?.[eProj];
        if (!projObj?.items) return jsonResp({ ok: false, error: "Proje veri şablonu okunamadı." }, 500);
        if (expMode === "single") {
          const tId = String(url.searchParams.get("itemId") || "").trim();
          const item = projObj.items.find(it => it.id === tId || (eProj === "proje-siyer" && String(it.year) === tId));
          if (!item) return jsonResp({ ok: false, error: "İstenen araştırma kaydı bulunamadı." }, 404);
          const paras = extractItemParagraphs(item, eProj, projObj.criteriaList, data.records, userRole === "student");
          if (!paras.length) return jsonResp({ ok: false, error: "Bu araştırma için henüz indirilebilecek veri bulunamadı." }, 404);
          const eff = await resolveEffectiveStudent(env, session, Object.fromEntries(url.searchParams.entries()), eProj, item.id, getProjectSeedInfo(seed, eProj));
          const bytes = buildDocxFromParagraphs(item.title || item.id, [`Proje: ${projObj.title || eProj}`, `Araştırmacı: ${eff.name || "-"}`], paras);
          const sFn = sanitizeFileName(`${item.title || item.id}.docx`);
          return new Response(bytes, { status: 200, headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "Content-Disposition": `attachment; filename="${sFn}"; filename*=UTF-8''${encodeURIComponent((item.title || item.id) + ".docx")}`, "Access-Control-Allow-Origin": "*", "Access-Control-Expose-Headers": "Content-Disposition, X-Export-Paragraph-Count", "X-Export-Paragraph-Count": String(paras.length), "Cache-Control": "no-store" } });
        }
        const entries = [], skipped = [];
        for (const it of projObj.items) {
          const paras = extractItemParagraphs(it, eProj, projObj.criteriaList, data.records, false);
          if (!paras.length) { skipped.push(it.title || it.id); continue; }
          entries.push({ name: sanitizeFileName(`${String(it.orderIndex || "").padStart(2, "0")}_${it.title || it.id}`) + ".docx", data: buildDocxFromParagraphs(it.title || it.id, [], paras) });
        }
        if (!entries.length) return jsonResp({ ok: false, error: "Veritabanında kaydedilmiş araştırma metni bulunamadı." }, 404);
        const zName = eProj === "proje-bilim" ? "Matematik_Tarihinde_Bilim_Insanlari_Arastirma_Metinleri.zip" : (eProj === "proje-siyer" ? "Siyer_571_632_Arastirma_Metinleri.zip" : "Sivas_Tarihi_Eserler_Arastirma_Metinleri.zip");
        return new Response(buildZipBytes(entries), { status: 200, headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${zName}"`, "Access-Control-Allow-Origin": "*", "Access-Control-Expose-Headers": "Content-Disposition, X-Export-Included-Count, X-Export-Skipped-Count", "X-Export-Included-Count": String(entries.length), "X-Export-Skipped-Count": String(skipped.length), "Cache-Control": "no-store" } });
      }

      return jsonResp({
        ok: true, projectId: reqProj, version: tubVer, ...data,
        syncHealth: { mode: sourceMode, d1Bound: Boolean(env.ROTALI_DB), kvBackupBound: Boolean(env.ROTALI_FILES_KV), hasToken: Boolean(env.GITHUB_TOKEN), recordCount: Object.keys(data.records).length, lastSync: now }
      });
    }

    if (request.method === "POST") {
      const body = await request.json().catch(() => null);
      if (!body || typeof body !== "object") return jsonResp({ ok: false, error: "Geçersiz JSON verisi." }, 400);
      const bodyAction = body.action || "";

      if (bodyAction === "migrate_from_gist") {
        if (userRole !== "teacher") return jsonResp({ ok: false, error: "Yetkisiz işlem." }, 403);
        const phase = String(body.phase || "backup"), kvKey = "backups/tubitak_pre_migration_20261204.json";
        if (phase === "backup") {
          const g = await fetchGistFile("tubitak_cloud_db.json", env.GITHUB_TOKEN || "");
          if (!g?.records) return jsonResp({ ok: false, error: "Gist verisi okunamadı." }, 502);
          const raw = JSON.stringify(g);
          if (env.ROTALI_FILES_KV) {
            await env.ROTALI_FILES_KV.put(kvKey, raw, { metadata: { backedUpAt: now, bytes: raw.length, recordsCount: Object.keys(g.records).length } });
            const chk = await env.ROTALI_FILES_KV.getWithMetadata(kvKey, { type: "stream" });
            if (!chk?.value) return jsonResp({ ok: false, error: "KV yedek doğrulaması başarısız." }, 500);
            if (typeof chk.value.cancel === "function") await chk.value.cancel().catch(() => {});
          }
          return jsonResp({ ok: true, phase: "backup", kvBackupKey: kvKey, bytes: raw.length, recordsCount: Object.keys(g.records).length, revisionsCount: (g.revisions || []).length, feedbacksCount: (g.feedbacks || []).length, sourcesCount: Object.keys(g.sources || {}).length, comparisonsCount: Object.keys(g.comparisons || {}).length, studentStateCount: Object.keys(g.studentState || {}).length, itemsMetaGroups: Object.keys(g.itemsMeta || {}) });
        }
        const rawKv = env.ROTALI_FILES_KV ? await env.ROTALI_FILES_KV.get(kvKey) : null;
        const g = rawKv ? JSON.parse(rawKv) : await fetchGistFile("tubitak_cloud_db.json", env.GITHUB_TOKEN || "");
        if (phase === "records") {
          const off = Math.max(0, Number(body.offset || 0)), lim = Math.min(240, Math.max(1, Number(body.limit || 200)));
          const entries = Object.entries(g.records || {}), slice = entries.slice(off, off + lim);
          await batchUpsertRecords(env, slice.map(([k, r]) => ({
            record_key: k, project_id: r?.projectId || (k.startsWith("bilim-") ? "proje-bilim" : (k.startsWith("siyer-") ? "proje-siyer" : "proje-tarih")),
            item_id: r?.itemId || k.split("__")[0], criterion_key: r?.criterionKey || k.slice(k.lastIndexOf("__") + 2),
            content: r?.content ?? "", student_id: r?.studentId || "", student_name: r?.studentName || "",
            version: Number(r?.version || 1), status: r?.status || "draft", explicit_delete: Boolean(r?.explicitDelete), updated_at: r?.updatedAt || now
          })), true);
          const cnt = await env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt FROM tubitak_records`).first();
          return jsonResp({ ok: true, phase: "records", processed: slice.length, offset: off, totalSource: entries.length, d1Total: Number(cnt?.cnt || 0) });
        }
        if (phase === "revisions") {
          const off = Math.max(0, Number(body.offset || 0)), lim = Math.min(240, Math.max(1, Number(body.limit || 200)));
          const list = Array.isArray(g.revisions) ? g.revisions : [], slice = list.slice(off, off + lim);
          await batchInsertRevisions(env, slice.map((r, idx) => ({
            id: r?.id || `rev-mig-${off + idx}`, record_key: r?.recordKey || `${r?.itemId || ""}__${r?.criterionKey || ""}`,
            project_id: r?.projectId || "proje-tarih", item_id: r?.itemId || "", criterion_key: r?.criterionKey || "",
            prev_content: r?.prevContent ?? "", new_content: r?.newContent ?? r?.content ?? "",
            student_id: r?.studentId || "", student_name: r?.studentName || "", version: Number(r?.version || 1), status: r?.status || "", created_at: r?.createdAt || now
          })));
          const cnt = await env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt FROM tubitak_revisions`).first();
          return jsonResp({ ok: true, phase: "revisions", processed: slice.length, offset: off, totalSource: list.length, d1Total: Number(cnt?.cnt || 0) });
        }
        if (phase === "meta") {
          const stmts = [], fbs = Array.isArray(g.feedbacks) ? g.feedbacks : [];
          for (let i = 0; i < fbs.length; i += 10) {
            const ch = fbs.slice(i, i + 10), p = [];
            ch.forEach((f, idx) => p.push(String(f.id || `fb-mig-${i}-${idx}`), String(f.projectId || "proje-tarih"), String(f.itemId || ""), String(f.teacherName || "Öğretmen"), String(f.message || ""), String(f.status || ""), String(f.createdAt || now)));
            stmts.push(env.ROTALI_DB.prepare(`INSERT OR IGNORE INTO tubitak_feedbacks (id, project_id, item_id, teacher_name, message, status, created_at) VALUES ${ch.map(() => `(?,?,?,?,?,?,?)`).join(",")}`).bind(...p));
          }
          const metaRows = [];
          for (const [grp, obj] of Object.entries(g.itemsMeta || {})) for (const [itId, val] of Object.entries(obj || {})) metaRows.push([grp, itId, JSON.stringify(val), val?.updatedAt || val?.finalizedAt || now]);
          for (let i = 0; i < metaRows.length; i += 20) {
            const ch = metaRows.slice(i, i + 20), p = [];
            for (const r of ch) p.push(...r);
            stmts.push(env.ROTALI_DB.prepare(`INSERT OR IGNORE INTO tubitak_items_meta (meta_group, item_id, payload_json, updated_at) VALUES ${ch.map(() => `(?,?,?,?)`).join(",")}`).bind(...p));
          }
          const stE = Object.entries(g.studentState || {});
          for (let i = 0; i < stE.length; i += 18) {
            const ch = stE.slice(i, i + 18), p = [];
            for (const [sid, v] of ch) p.push(String(sid), String(v?.projectId || "proje-tarih"), String(v?.itemId || ""), String(v?.studentName || ""), String(v?.updatedAt || now));
            stmts.push(env.ROTALI_DB.prepare(`INSERT OR IGNORE INTO tubitak_student_state (student_id, project_id, item_id, student_name, updated_at) VALUES ${ch.map(() => `(?,?,?,?,?)`).join(",")}`).bind(...p));
          }
          const srcE = Object.entries(g.sources || {});
          for (let i = 0; i < srcE.length; i += 7) {
            const ch = srcE.slice(i, i + 7), p = [];
            for (const [id, s] of ch) p.push(String(id), String(s?.projectId || "proje-tarih"), String(s?.itemId || ""), String(s?.title || ""), String(s?.author || ""), String(s?.year || ""), String(s?.publisher || ""), String(s?.page || ""), String(s?.url || ""), String(s?.description || ""), String(s?.studentId || ""), String(s?.studentName || ""), String(s?.createdAt || now));
            stmts.push(env.ROTALI_DB.prepare(`INSERT OR IGNORE INTO tubitak_sources (id, project_id, item_id, title, author, year, publisher, page, url, description, student_id, student_name, created_at) VALUES ${ch.map(() => `(?,?,?,?,?,?,?,?,?,?,?,?,?)`).join(",")}`).bind(...p));
          }
          const compE = Object.entries(g.comparisons || {});
          for (let i = 0; i < compE.length; i += 18) {
            const ch = compE.slice(i, i + 18), p = [];
            for (const [id, c] of ch) p.push(String(id), String(c?.projectId || "proje-tarih"), String(c?.studentId || ""), JSON.stringify(c), String(c?.updatedAt || now));
            stmts.push(env.ROTALI_DB.prepare(`INSERT OR IGNORE INTO tubitak_comparisons (id, project_id, student_id, payload_json, updated_at) VALUES ${ch.map(() => `(?,?,?,?,?)`).join(",")}`).bind(...p));
          }
          stmts.push(env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO sync_meta (key, value, updated_at) VALUES ('tubitak_migrated_v1', 'true', ?)`).bind(now));
          await env.ROTALI_DB.batch(stmts);
          await recordAuditT(env, "migrate_from_gist", "all", "", "teacher-admin", "ok", `meta=${metaRows.length}, fb=${fbs.length}, st=${stE.length}`);
          return jsonResp({ ok: true, phase: "meta", feedbacks: fbs.length, itemsMeta: metaRows.length, studentState: stE.length, sources: srcE.length, comparisons: compE.length });
        }
        return jsonResp({ ok: false, error: "Geçersiz migration phase" }, 400);
      }

      if (bodyAction === "save_source") {
        const tProj = body.projectId || (userProjectId === "all" ? "proje-tarih" : userProjectId);
        if (userRole !== "teacher" && userProjectId !== "all" && tProj !== userProjectId) return jsonResp({ ok: false, error: "Bu projeye kaynak ekleme yetkiniz yok." }, 403);
        const src = body.source || body, itemId = String(src.itemId || body.itemId || "").trim(), title = String(src.title || "").trim();
        if (!itemId || !title) return jsonResp({ ok: false, error: "Kaynak başlığı ve konu kimliği zorunludur." }, 400);
        const srcId = String(src.id || `src-${Date.now()}-${Math.floor(Math.random() * 1000)}`);
        await env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO tubitak_sources (id, project_id, item_id, title, author, year, publisher, page, url, description, student_id, student_name, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
          .bind(srcId, tProj, itemId, title, String(src.author || ""), String(src.year || ""), String(src.publisher || ""), String(src.page || ""), String(src.url || ""), String(src.description || ""), userStudentId || "", session.studentName || "", now).run();
        const chk = await env.ROTALI_DB.prepare(`SELECT id FROM tubitak_sources WHERE id = ?`).bind(srcId).first();
        if (!chk) return jsonResp({ ok: false, error: "Kaynak kaydı doğrulanamadı." }, 500);
        ctx.waitUntil(mirrorD1ToKvAndGist(env));
        return jsonResp({ ok: true, verified: true, source: { id: srcId, projectId: tProj, itemId, title, author: String(src.author || ""), year: String(src.year || ""), publisher: String(src.publisher || ""), page: String(src.page || ""), url: String(src.url || ""), description: String(src.description || ""), studentId: userStudentId || "", studentName: session.studentName || "", createdAt: now } });
      }

      if (bodyAction === "save_comparison" || bodyAction === "delete_comparison" || bodyAction === "review_comparison") return handleComparison(env, ctx, session, body, bodyAction, now);
      if (bodyAction === "reopen_item_edit" || bodyAction === "reopen_item_for_edit" || bodyAction === "edit_item") return handleReopen(env, ctx, session, body, now);

      if (bodyAction === "save_last_active") {
        const tProj = body.projectId || (userProjectId === "all" ? "proje-tarih" : userProjectId);
        if (userRole !== "teacher" && userProjectId !== "all" && tProj !== userProjectId) return jsonResp({ ok: false, error: "Yetkisiz proje." }, 403);
        const itemId = String(body.itemId || "").trim();
        await env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO tubitak_student_state (student_id, project_id, item_id, student_name, updated_at) VALUES (?,?,?,?,?)`).bind(userStudentId || "student", tProj, itemId, session.studentName || "", now).run();
        return jsonResp({ ok: true, verified: true, studentId: userStudentId, itemId });
      }

      if (bodyAction === "save_item_batch" || bodyAction === "save_draft" || bodyAction === "finalize_item") {
        const isFinal = bodyAction === "finalize_item";
        const { projectId, itemId, records = [], clientTimestamp } = body;
        if (!projectId || !itemId) return jsonResp({ ok: false, error: "Eksik parametreler (projectId, itemId zorunludur)." }, 400);
        const seedInfo = getProjectSeedInfo(await getSeedFull(), projectId);
        const authErr = await checkItemWriteAuth(env, session, projectId, itemId, seedInfo);
        if (authErr) return authErr;

        const exRows = await env.ROTALI_DB.prepare(`SELECT * FROM tubitak_records WHERE project_id = ? AND (item_id = ? OR item_id LIKE ?)`).bind(projectId, itemId, `${itemId}__ev_%`).all();
        const exMap = new Map((exRows.results || []).map(r => [r.record_key, rowToRec(r)]));
        const effStu = await resolveEffectiveStudent(env, session, body, projectId, itemId, seedInfo);
        const toUpsert = [], toRev = [], savedRecords = {};
        let savedCount = 0;

        for (const itemRec of (Array.isArray(records) ? records : [])) {
          const critKey = String(itemRec.criterionKey || "").trim();
          if (!critKey) continue;
          const recItemId = String(itemRec.itemId || itemId).trim(), recKey = `${recItemId}__${critKey}`;
          const ex = exMap.get(recKey) || { id: recKey, projectId, itemId: recItemId, criterionKey: critKey, content: "", version: 0, status: "draft", updatedAt: now };
          const prev = ex.content || "";
          let nextVal = String(itemRec.content ?? "");
          if (!isFinal && clientTimestamp && ex.updatedAt && new Date(clientTimestamp) < new Date(ex.updatedAt) && (itemRec.clientVersion || 0) < ex.version) { savedRecords[recKey] = ex; continue; }
          if (!nextVal.trim() && !prev.trim() && ex.version === 0) continue;
          if (!nextVal.trim() && prev.trim() && !itemRec.explicitDelete) {
            if (!isFinal) { savedRecords[recKey] = ex; continue; }
            nextVal = prev;
          }
          if (isFinal || prev.trim() !== nextVal.trim() || ex.version === 0) {
            const newVer = (ex.version || 0) + (prev.trim() !== nextVal.trim() || ex.version === 0 ? 1 : 0);
            const nextStatus = isFinal ? "in_review" : ((ex.status === "approved" || ex.status === "finalized" || ex.status === "in_review") ? "editing" : (ex.status || "draft"));
            toUpsert.push({ record_key: recKey, project_id: projectId, item_id: recItemId, criterion_key: critKey, content: nextVal, student_id: effStu.id, student_name: effStu.name, version: newVer || 1, status: nextStatus, explicit_delete: false, updated_at: now });
            if (!isFinal) toRev.push({ id: `rev-${Date.now()}-${Math.floor(Math.random() * 100000)}`, record_key: recKey, project_id: projectId, item_id: recItemId, criterion_key: critKey, prev_content: prev, new_content: nextVal, student_id: effStu.id, student_name: effStu.name, version: newVer || 1, status: nextStatus, created_at: now });
            savedRecords[recKey] = { id: recKey, projectId, itemId: recItemId, criterionKey: critKey, content: nextVal, studentId: effStu.id, studentName: effStu.name, version: newVer || 1, status: nextStatus, updatedAt: now };
            savedCount++;
          } else savedRecords[recKey] = ex;
        }

        if (toUpsert.length) await batchUpsertRecords(env, toUpsert, false);
        if (toRev.length) await batchInsertRevisions(env, toRev);
        if (!isFinal && savedCount > 0 && toUpsert.some(r => r.status === "editing")) {
          const prevF = await env.ROTALI_DB.prepare(`SELECT payload_json FROM tubitak_items_meta WHERE meta_group = ? AND item_id = ?`).bind(`${projectId}_finalized`, itemId).first();
          let pm = {}; try { if (prevF?.payload_json) pm = JSON.parse(prevF.payload_json); } catch {}
          if (pm.status === "approved" || pm.status === "finalized" || pm.status === "in_review") {
            await env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO tubitak_items_meta (meta_group, item_id, payload_json, updated_at) VALUES (?,?,?,?)`)
              .bind(`${projectId}_finalized`, itemId, JSON.stringify({ ...pm, itemId, studentId: effStu.id, studentName: effStu.name, status: "editing", previousStatus: pm.status, reopenedAt: now }), now).run();
          }
        }

        if (isFinal) {
          const metaGroup = `${projectId}_finalized`, fPayload = { itemId, studentId: effStu.id, studentName: effStu.name, status: "in_review", finalizedAt: now };
          await env.ROTALI_DB.batch([
            env.ROTALI_DB.prepare(`UPDATE tubitak_records SET status = 'in_review', updated_at = ? WHERE project_id = ? AND (item_id = ? OR item_id LIKE ?)`).bind(now, projectId, itemId, `${itemId}__ev_%`),
            env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO tubitak_items_meta (meta_group, item_id, payload_json, updated_at) VALUES (?,?,?,?)`).bind(metaGroup, itemId, JSON.stringify(fPayload), now),
            env.ROTALI_DB.prepare(`INSERT OR IGNORE INTO tubitak_revisions (id, record_key, project_id, item_id, criterion_key, prev_content, new_content, student_id, student_name, version, status, created_at) VALUES (?,?,?,?,'finalized','draft','[Kesinleştirildi - Öğretmen İncelemesinde]',?,?,1,'in_review',?)`).bind(`rev-final-${Date.now()}-${Math.floor(Math.random() * 10000)}`, `${itemId}__finalized`, projectId, itemId, effStu.id, effStu.name, now),
            env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO tubitak_student_state (student_id, project_id, item_id, student_name, updated_at) VALUES (?,?,?,?,?)`).bind(effStu.id, projectId, itemId, effStu.name, now)
          ]);
          const chk = await env.ROTALI_DB.prepare(`SELECT payload_json FROM tubitak_items_meta WHERE meta_group = ? AND item_id = ?`).bind(metaGroup, itemId).first();
          if (!chk) return jsonResp({ ok: false, error: "Kesinleştirme veritabanında doğrulanamadı." }, 500);
          await recordAuditT(env, "finalize_item", projectId, itemId, effStu.id, "ok", "Finalized");
          ctx.waitUntil(mirrorD1ToKvAndGist(env));
          return jsonResp({ ok: true, status: "in_review", finalizedStatus: "finalized", verified: true, message: "Çalışmanız doğrulandı ve başarıyla kesinleştirildi.", updatedCount: toUpsert.length || exMap.size, updatedAt: now });
        }

        await env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO tubitak_student_state (student_id, project_id, item_id, student_name, updated_at) VALUES (?,?,?,?,?)`).bind(effStu.id, projectId, itemId, effStu.name, now).run();
        if (toUpsert.length) {
          const keys = toUpsert.map(r => r.record_key);
          const chk = await env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt FROM tubitak_records WHERE record_key IN (${keys.map(() => "?").join(",")})`).bind(...keys).first();
          if (Number(chk?.cnt || 0) !== keys.length) return jsonResp({ ok: false, error: "Veritabanı kayıt doğrulaması başarısız oldu." }, 500);
        }
        await recordAuditT(env, "save_item_batch", projectId, itemId, effStu.id, "ok", `Saved ${savedCount}`);
        ctx.waitUntil(mirrorD1ToKvAndGist(env));
        return jsonResp({ ok: true, status: "saved", verified: true, message: "Çalışmanız doğrulandı ve kalıcı veritabanına başarıyla kaydedildi.", savedCount, updatedAt: now, records: savedRecords });
      }

      // Single-field autosave / save_record
      const projectId = body.projectId || (userProjectId === "all" ? "proje-tarih" : userProjectId);
      const itemId = String(body.itemId || "").trim(), criterionKey = String(body.criterionKey || body.criteriaKey || "").trim(), content = String(body.content ?? "");
      if (!projectId || !itemId || !criterionKey) return jsonResp({ ok: false, error: "Eksik parametreler (projectId, itemId, criterionKey zorunludur)." }, 400);
      if (projectId === "proje-siyer" && itemId.includes("__ev_") && parseInt(itemId.split("__ev_")[1], 10) > 3 && userRole !== "teacher") {
        return jsonResp({ ok: false, error: "Siyer projesinde her yıl için en fazla 3 olay düzenlenebilir." }, 400);
      }
      const seedInfo = getProjectSeedInfo(await getSeedFull(), projectId);
      const authErr = await checkItemWriteAuth(env, session, projectId, itemId, seedInfo);
      if (authErr) return authErr;

      const recordKey = body.recordKey || `${itemId}__${criterionKey}`;
      const exRow = await env.ROTALI_DB.prepare(`SELECT * FROM tubitak_records WHERE record_key = ?`).bind(recordKey).first();
      const ex = exRow ? rowToRec(exRow) : { id: recordKey, projectId, itemId, criterionKey, content: "", version: 0, status: "draft", updatedAt: now };
      const prev = ex.content || "";
      if (!content.trim() && prev.trim() && !body.allowEmpty && !body.isExplicitEdit) {
        return jsonResp({ ok: true, status: "saved", verified: true, preserved: true, message: "Mevcut dolu kayıt boş veri ile ezilmeye karşı korundu.", version: ex.version || 1, updatedAt: ex.updatedAt, recordKey, content: prev, record: ex });
      }
      if (prev.trim() === content.trim() && ex.version > 0) {
        return jsonResp({ ok: true, status: "saved", verified: true, message: "Değişiklik yok, mevcut kayıt korundu.", version: ex.version, updatedAt: ex.updatedAt, recordKey, record: ex });
      }
      const clientVer = typeof body.clientVersion === "number" ? body.clientVersion : (body.clientVersion ? Number(body.clientVersion) : null);
      const forceOverwrite = Boolean(body.forceOverwrite);
      const isDiff = Boolean(ex.studentId && userStudentId && ex.studentId !== userStudentId && ex.studentName && session.studentName && ex.studentName !== session.studentName && ex.studentName !== "Öğrenci Araştırmacı" && session.studentName !== "Öğrenci Araştırmacı");
      const isVersionStale = Boolean(typeof clientVer === "number" && clientVer > 0 && ex.version && clientVer < ex.version);
      const isTimeStale = Boolean(body.clientTimestamp && ex.updatedAt && new Date(body.clientTimestamp) < new Date(ex.updatedAt));
      if (!forceOverwrite && ex.version > 0 && (isVersionStale || (userRole !== "teacher" && isDiff && isTimeStale))) {
        return jsonResp({ ok: false, status: "conflict", error: "Bu kayıt başka bir cihazda veya oturumda güncellenmiştir.", currentVersion: ex.version, currentContent: ex.content, currentEditor: ex.studentName || "Diğer Oturum", updatedAt: ex.updatedAt, recordKey }, 409);
      }

      const effStu = await resolveEffectiveStudent(env, session, body, projectId, itemId, seedInfo);
      const newVer = Math.max(ex.version || 0, Number(clientVer) || 0) + 1;
      const nextStatus = (ex.status === "approved" || ex.status === "finalized" || ex.status === "in_review") ? "editing" : (ex.status || "draft");
      const expDel = !content.trim() && prev.trim().length > 0;
      const writeStmts = [
        env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO tubitak_records (record_key, project_id, item_id, criterion_key, content, student_id, student_name, version, status, explicit_delete, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`).bind(recordKey, projectId, itemId, criterionKey, content, effStu.id, effStu.name, newVer, nextStatus, expDel ? 1 : 0, now),
        env.ROTALI_DB.prepare(`INSERT OR IGNORE INTO tubitak_revisions (id, record_key, project_id, item_id, criterion_key, prev_content, new_content, student_id, student_name, version, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).bind(`rev-${Date.now()}-${Math.floor(Math.random() * 100000)}`, recordKey, projectId, itemId, criterionKey, prev, content, effStu.id, effStu.name, newVer, nextStatus, now),
        env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO tubitak_student_state (student_id, project_id, item_id, student_name, updated_at) VALUES (?,?,?,?,?)`).bind(effStu.id, projectId, itemId, effStu.name, now)
      ];
      if (ex.status === "approved" || ex.status === "finalized" || ex.status === "in_review") {
        writeStmts.push(env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO tubitak_items_meta (meta_group, item_id, payload_json, updated_at) VALUES (?,?,?,?)`).bind(`${projectId}_finalized`, itemId, JSON.stringify({ itemId, studentId: effStu.id, studentName: effStu.name, status: "editing", previousStatus: ex.status, reopenedAt: now }), now));
      }
      await env.ROTALI_DB.batch(writeStmts);
      const chk = await env.ROTALI_DB.prepare(`SELECT * FROM tubitak_records WHERE record_key = ?`).bind(recordKey).first();
      if (!chk || Number(chk.version) !== newVer) return jsonResp({ ok: false, status: "error", error: "Kayıt yazıldı ancak veritabanı doğrulaması başarısız oldu." }, 500);
      ctx.waitUntil(mirrorD1ToKvAndGist(env));
      return jsonResp({ ok: true, status: "saved", verified: true, message: "Kayıt başarıyla doğrulandı ve kalıcı veritabanına işlendi.", version: newVer, updatedAt: now, recordKey, prevContent: prev, record: rowToRec(chk), studentName: effStu.name });
    }

    if (request.method === "PUT") {
      const body = await request.json().catch(() => null);
      if (!body || typeof body !== "object") return jsonResp({ ok: false, error: "Geçersiz JSON verisi." }, 400);
      const { action, revisionId, itemId, projectId, status, feedbackMessage } = body;

      if (action === "reopen_item_edit" || action === "reopen_item_for_edit" || action === "edit_item") return handleReopen(env, ctx, session, body, now);
      if (action === "save_comparison" || action === "delete_comparison" || action === "review_comparison") return handleComparison(env, ctx, session, body, action, now);

      if (action === "restore_revision") {
        const rev = await env.ROTALI_DB.prepare(`SELECT * FROM tubitak_revisions WHERE id = ?`).bind(String(revisionId || "")).first();
        if (!rev) return jsonResp({ ok: false, error: "Geri yüklenecek sürüm bulunamadı." }, 404);
        const revSeedInfo = getProjectSeedInfo(await getSeedFull(), rev.project_id);
        const revAuthErr = await checkItemWriteAuth(env, session, rev.project_id, rev.item_id, revSeedInfo);
        if (revAuthErr) return revAuthErr;
        const ex = await env.ROTALI_DB.prepare(`SELECT * FROM tubitak_records WHERE record_key = ?`).bind(rev.record_key).first();
        const nextVer = Number(ex?.version || 0) + 1, rName = `${session.studentName || "Kullanıcı"} (Geri Yükleme v${rev.version})`;
        await env.ROTALI_DB.batch([
          env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO tubitak_records (record_key, project_id, item_id, criterion_key, content, student_id, student_name, version, status, explicit_delete, updated_at) VALUES (?,?,?,?,?,?,?,?, 'editing', 0, ?)`).bind(rev.record_key, rev.project_id, rev.item_id, rev.criterion_key, rev.new_content, userStudentId || "", rName, nextVer, now),
          env.ROTALI_DB.prepare(`INSERT OR IGNORE INTO tubitak_revisions (id, record_key, project_id, item_id, criterion_key, prev_content, new_content, student_id, student_name, version, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,'editing',?)`).bind(`rev-${Date.now()}-${Math.floor(Math.random() * 10000)}`, rev.record_key, rev.project_id, rev.item_id, rev.criterion_key, ex?.content || "", rev.new_content, userStudentId || "", rName, nextVer, now)
        ]);
        const chk = await env.ROTALI_DB.prepare(`SELECT * FROM tubitak_records WHERE record_key = ?`).bind(rev.record_key).first();
        ctx.waitUntil(mirrorD1ToKvAndGist(env));
        return jsonResp({ ok: true, verified: true, message: `Sürüm v${rev.version} başarıyla yeni sürüm v${nextVer} olarak geri yüklendi!`, record: chk ? rowToRec(chk) : null });
      }

      if (action === "submit_review") {
        const tProj = projectId || userProjectId, seedInfo = getProjectSeedInfo(await getSeedFull(), tProj);
        const authErr = await checkItemWriteAuth(env, session, tProj, itemId, seedInfo, false);
        if (authErr) return authErr;
        await env.ROTALI_DB.prepare(`UPDATE tubitak_records SET status = 'in_review', updated_at = ? WHERE project_id = ? AND (item_id = ? OR item_id LIKE ?)`).bind(now, tProj, itemId, `${itemId}__ev_%`).run();
        ctx.waitUntil(mirrorD1ToKvAndGist(env));
        return jsonResp({ ok: true, verified: true, message: "Araştırma inceleme için öğretmene iletildi." });
      }

      if (action === "reassign_item") {
        if (userRole !== "teacher") return jsonResp({ ok: false, error: "Görev atama değişikliğini yalnızca yetkili öğretmen yapabilir." }, 403);
        const tProj = (projectId === "proje-bilim" || projectId === "proje-tarih" || projectId === "proje-siyer") ? projectId : "proje-tarih";
        const aStu = String(body.assignedStudentId || "").trim(), { students, itemMap } = getProjectSeedInfo(await getSeedFull(), tProj);
        if (!itemId || !Object.prototype.hasOwnProperty.call(itemMap, itemId)) return jsonResp({ ok: false, error: "Atanacak kayıt bulunamadı." }, 404);
        if (!students.some(s => s.id === aStu)) return jsonResp({ ok: false, error: "Geçersiz öğrenci seçimi." }, 400);
        const grp = `${tProj}_assignments`;
        await env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO tubitak_items_meta (meta_group, item_id, payload_json, updated_at) VALUES (?,?,?,?)`).bind(grp, itemId, JSON.stringify({ itemId, assignedStudentId: aStu, updatedAt: now, assignedBy: session.studentName || "Öğretmen" }), now).run();
        const allA = await env.ROTALI_DB.prepare(`SELECT item_id, payload_json FROM tubitak_items_meta WHERE meta_group = ?`).bind(grp).all();
        const assignments = Object.fromEntries((allA.results || []).map(r => [r.item_id, JSON.parse(r.payload_json)]));
        await recordAuditT(env, "reassign_item", tProj, itemId, aStu, "ok", session.studentName || "");
        ctx.waitUntil(mirrorD1ToKvAndGist(env));
        return jsonResp({ ok: true, verified: true, message: "Görev ataması güncellendi.", assignments });
      }

      if (action === "teacher_review") {
        if (userRole !== "teacher") return jsonResp({ ok: false, error: "Bu işlemi yalnızca yetkili öğretmen gerçekleştirebilir." }, 403);
        const tStatus = ["approved", "correction_requested", "draft", "in_review"].includes(status) ? status : "approved";
        const tProj = (projectId === "proje-bilim" || projectId === "proje-tarih" || projectId === "proje-siyer") ? projectId : "proje-tarih";
        const grp = `${tProj}_finalized`, prevR = await env.ROTALI_DB.prepare(`SELECT payload_json FROM tubitak_items_meta WHERE meta_group = ? AND item_id = ?`).bind(grp, itemId).first();
        let prevM = {}; try { if (prevR?.payload_json) prevM = JSON.parse(prevR.payload_json); } catch {}
        const stmts = [
          env.ROTALI_DB.prepare(`UPDATE tubitak_records SET status = ?, updated_at = ? WHERE project_id = ? AND (item_id = ? OR item_id LIKE ?)`).bind(tStatus, now, tProj, itemId, `${itemId}__ev_%`),
          env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO tubitak_items_meta (meta_group, item_id, payload_json, updated_at) VALUES (?,?,?,?)`).bind(grp, itemId, JSON.stringify({ ...prevM, itemId, status: tStatus, reviewedAt: now }), now),
          env.ROTALI_DB.prepare(`INSERT OR IGNORE INTO tubitak_revisions (id, record_key, project_id, item_id, criterion_key, prev_content, new_content, student_id, student_name, version, status, created_at) VALUES (?,?,?,?,'review','in_review',?,?,?,1,?,?)`).bind(`rev-review-${Date.now()}-${Math.floor(Math.random() * 10000)}`, `${itemId}__teacher_review`, tProj, itemId, tStatus === "approved" ? "[Öğretmen Onayladı]" : `[Düzeltme İstendi: ${String(feedbackMessage || "").slice(0, 80)}]`, userStudentId || "teacher-admin", session.studentName || "rotali58", tStatus, now)
        ];
        if (feedbackMessage && String(feedbackMessage).trim()) stmts.push(env.ROTALI_DB.prepare(`INSERT INTO tubitak_feedbacks (id, project_id, item_id, teacher_name, message, status, created_at) VALUES (?,?,?,?,?,?,?)`).bind(`fb-${Date.now()}-${Math.floor(Math.random() * 1000)}`, tProj, itemId, session.studentName || "Öğretmen", String(feedbackMessage).trim(), tStatus, now));
        await env.ROTALI_DB.batch(stmts);
        ctx.waitUntil(mirrorD1ToKvAndGist(env));
        return jsonResp({ ok: true, verified: true, message: tStatus === "approved" ? "Araştırma başarıyla onaylandı!" : "Düzeltme talebi ve geri bildirim öğrenciye iletildi.", status: tStatus });
      }

      if (action === "add_siyer_event") {
        if (userRole !== "teacher" && userProjectId !== "all" && userProjectId !== "proje-siyer") return jsonResp({ ok: false, error: "Yetkisiz proje." }, 403);
        const yId = String(body.yearId || itemId || "").trim(), { itemMap } = getProjectSeedInfo(await getSeedFull(), "proje-siyer");
        if (!yId || !Object.prototype.hasOwnProperty.call(itemMap, yId)) return jsonResp({ ok: false, error: "Olay eklenecek yıl bulunamadı." }, 404);
        const curR = await env.ROTALI_DB.prepare(`SELECT payload_json FROM tubitak_items_meta WHERE meta_group = 'proje-siyer_events' AND item_id = ?`).bind(yId).first();
        const list = curR?.payload_json ? JSON.parse(curR.payload_json) : [];
        let evId = `${yId}__ev_2`;
        if (!list.includes(`${yId}__ev_2`)) list.push(`${yId}__ev_2`); else if (!list.includes(`${yId}__ev_3`)) { evId = `${yId}__ev_3`; list.push(evId); }
        await env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO tubitak_items_meta (meta_group, item_id, payload_json, updated_at) VALUES ('proje-siyer_events',?,?,?)`).bind(yId, JSON.stringify(list), now).run();
        const allE = await env.ROTALI_DB.prepare(`SELECT item_id, payload_json FROM tubitak_items_meta WHERE meta_group = 'proje-siyer_events'`).all();
        ctx.waitUntil(mirrorD1ToKvAndGist(env));
        return jsonResp({ ok: true, verified: true, eventId: evId, yearId: yId, siyerEvents: Object.fromEntries((allE.results || []).map(r => [r.item_id, JSON.parse(r.payload_json)])) });
      }

      if (action === "move_siyer_event") {
        if (userRole !== "teacher" && userProjectId !== "all" && userProjectId !== "proje-siyer") return jsonResp({ ok: false, error: "Yetkisiz proje." }, 403);
        const evId = String(body.eventId || itemId || "").trim(), fromY = String(body.fromYearId || evId.split("__ev_")[0] || "").trim(), toY = String(body.toYearId || "").trim();
        if (!evId || !fromY || !toY || fromY === toY) return jsonResp({ ok: false, error: "Geçersiz yıl seçimi." }, 400);
        const exTo = await env.ROTALI_DB.prepare(`SELECT COUNT(*) AS cnt FROM tubitak_records WHERE project_id = 'proje-siyer' AND item_id = ? AND LENGTH(TRIM(content)) > 0`).bind(toY).first();
        let newEvId = toY;
        if (Number(exTo?.cnt || 0) > 0) {
          const toR = await env.ROTALI_DB.prepare(`SELECT payload_json FROM tubitak_items_meta WHERE meta_group = 'proje-siyer_events' AND item_id = ?`).bind(toY).first();
          const toL = toR?.payload_json ? JSON.parse(toR.payload_json) : [];
          let n = 2; while (toL.includes(`${toY}__ev_${n}`)) n++;
          newEvId = `${toY}__ev_${n}`; toL.push(newEvId);
          await env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO tubitak_items_meta (meta_group, item_id, payload_json, updated_at) VALUES ('proje-siyer_events',?,?,?)`).bind(toY, JSON.stringify(toL), now).run();
        }
        const toMove = await env.ROTALI_DB.prepare(`SELECT * FROM tubitak_records WHERE project_id = 'proje-siyer' AND item_id = ?`).bind(evId).all();
        const stmts = [];
        for (const r of (toMove.results || [])) {
          stmts.push(env.ROTALI_DB.prepare(`DELETE FROM tubitak_records WHERE record_key = ?`).bind(r.record_key));
          stmts.push(env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO tubitak_records (record_key, project_id, item_id, criterion_key, content, student_id, student_name, version, status, explicit_delete, updated_at) VALUES (?,'proje-siyer',?,?,?,?,?,?,?,?,?)`).bind(`${newEvId}__${r.criterion_key}`, newEvId, r.criterion_key, r.content, r.student_id, r.student_name, r.version, r.status, r.explicit_delete, now));
        }
        stmts.push(env.ROTALI_DB.prepare(`UPDATE tubitak_sources SET item_id = ? WHERE project_id = 'proje-siyer' AND item_id = ?`).bind(newEvId, evId));
        if (stmts.length) await env.ROTALI_DB.batch(stmts);
        const upd = await readFromD1(env, "proje-siyer", 50);
        ctx.waitUntil(mirrorD1ToKvAndGist(env));
        return jsonResp({ ok: true, verified: true, oldEventId: evId, newEventId: newEvId, fromYearId: fromY, toYearId: toY, siyerEvents: upd.siyerEvents, records: upd.records, sources: upd.sources });
      }

      if (action === "mark_siyer_year_flag") {
        if (userRole !== "teacher") return jsonResp({ ok: false, error: "Bu işlemi yalnızca yetkili öğretmen gerçekleştirebilir." }, 403);
        const yId = String(itemId || body.yearId || "").trim(), flag = String(body.flag || "").trim();
        if (flag === "no_event_found") {
          await env.ROTALI_DB.prepare(`INSERT OR REPLACE INTO tubitak_items_meta (meta_group, item_id, payload_json, updated_at) VALUES ('proje-siyer_year_flags',?,?,?)`).bind(yId, JSON.stringify({ status: "no_event_found", label: "Araştırıldı – Olay tespit edilemedi", updatedAt: now, updatedBy: session.studentName || "Öğretmen" }), now).run();
        } else {
          await env.ROTALI_DB.prepare(`DELETE FROM tubitak_items_meta WHERE meta_group = 'proje-siyer_year_flags' AND item_id = ?`).bind(yId).run();
        }
        const allF = await env.ROTALI_DB.prepare(`SELECT item_id, payload_json FROM tubitak_items_meta WHERE meta_group = 'proje-siyer_year_flags'`).all();
        ctx.waitUntil(mirrorD1ToKvAndGist(env));
        return jsonResp({ ok: true, verified: true, siyerYearFlags: Object.fromEntries((allF.results || []).map(r => [r.item_id, JSON.parse(r.payload_json)])) });
      }

      return jsonResp({ ok: false, error: "Geçersiz işlem (action) belirtildi." }, 400);
    }

    if (request.method === "DELETE") {
      const sourceId = String(url.searchParams.get("sourceId") || "").trim();
      if (!sourceId) return jsonResp({ ok: false, error: "Silinecek kaynak ID belirtilmedi." }, 400);
      const ex = await env.ROTALI_DB.prepare(`SELECT id, project_id, item_id FROM tubitak_sources WHERE id = ?`).bind(sourceId).first();
      if (!ex) return jsonResp({ ok: false, error: "Silinecek kaynak bulunamadı." }, 404);
      const delSeedInfo = getProjectSeedInfo(await getSeedFull(), ex.project_id);
      const delAuthErr = await checkItemWriteAuth(env, session, ex.project_id, ex.item_id, delSeedInfo);
      if (delAuthErr) return delAuthErr;
      await env.ROTALI_DB.prepare(`DELETE FROM tubitak_sources WHERE id = ?`).bind(sourceId).run();
      ctx.waitUntil(mirrorD1ToKvAndGist(env));
      return jsonResp({ ok: true, verified: true, message: "Kaynak başarıyla silindi.", deletedId: sourceId });
    }

    return jsonResp({ ok: false, error: "Method not allowed" }, 405);
  }

  return { handleTubitakAuth, handleTubitakRecords };
}
