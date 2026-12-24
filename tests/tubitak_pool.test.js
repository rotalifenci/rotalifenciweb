const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const webDir = path.resolve(__dirname, "..");
const rootDir = fs.existsSync(path.join(webDir, "cloudflare", "worker.js"))
  ? webDir
  : path.resolve(webDir, "..");

function createMockR2() {
  const store = new Map();
  const counters = { put: 0, get: 0, head: 0, delete: 0 };
  return {
    store,
    counters,
    async put(key, value, opts = {}) {
      counters.put += 1;
      const bytes = value instanceof Uint8Array
        ? new Uint8Array(value)
        : (value instanceof ArrayBuffer ? new Uint8Array(value) : new TextEncoder().encode(String(value)));
      const entry = {
        key,
        bytes,
        size: bytes.byteLength,
        etag: `"etag-${key}-${bytes.byteLength}"`,
        httpEtag: `"etag-${key}-${bytes.byteLength}"`,
        httpMetadata: opts.httpMetadata || {},
        customMetadata: opts.customMetadata || {}
      };
      store.set(key, entry);
      return { key, size: entry.size, etag: entry.etag, httpEtag: entry.httpEtag };
    },
    async head(key) {
      counters.head += 1;
      const e = store.get(key);
      if (!e) return null;
      return { key: e.key, size: e.size, etag: e.etag, httpEtag: e.httpEtag, httpMetadata: e.httpMetadata, customMetadata: e.customMetadata };
    },
    async get(key, opts = {}) {
      counters.get += 1;
      const e = store.get(key);
      if (!e) return null;
      let slice = e.bytes;
      if (opts && opts.range && opts.range.offset !== undefined) {
        const start = opts.range.offset;
        const end = opts.range.length !== undefined ? Math.min(e.size, start + opts.range.length) : e.size;
        slice = start >= e.size ? new Uint8Array(0) : e.bytes.subarray(start, end);
      }
      return {
        key: e.key,
        size: e.size,
        body: new Blob([slice]).stream(),
        async arrayBuffer() { return slice.buffer.slice(slice.byteOffset, slice.byteOffset + slice.byteLength); }
      };
    },
    async delete(key) {
      counters.delete += 1;
      store.delete(key);
    }
  };
}

function createMockDb(opts = {}) {
  const poolRows = [];
  const r2Monthly = new Map();
  let extraR2Bytes = Number(opts.extraR2Bytes || 0);
  let failUsageQuery = Boolean(opts.failUsageQuery);
  const assignmentRows = new Map();

  function filterRows(sql, params) {
    let idx = 0;
    let rows = poolRows.slice();
    const wherePart = (sql.split(/\bWHERE\b/i)[1] || "").split(/\bORDER BY\b|\bGROUP BY\b|\bLIMIT\b/i)[0];
    if (wherePart.includes("deleted_at IS NULL")) rows = rows.filter(r => !r.deleted_at);
    if (wherePart.includes("deleted_at IS NOT NULL")) rows = rows.filter(r => Boolean(r.deleted_at));
    if (wherePart.includes("resource_type = 'file'")) rows = rows.filter(r => r.resource_type === "file");
    if (wherePart.includes("resource_type = 'link'")) rows = rows.filter(r => r.resource_type === "link");
    const tokenRe = /(id = \?|project_id = \?|item_id = \?|resource_type = \?|student_id = \?|LOWER\(title\) LIKE \?)/g;
    let m;
    while ((m = tokenRe.exec(wherePart)) !== null) {
      const tok = m[1];
      if (tok === "id = ?") {
        const id = params[idx++];
        rows = rows.filter(r => r.id === id);
      } else if (tok === "project_id = ?") {
        const pid = params[idx++];
        rows = rows.filter(r => r.project_id === pid);
      } else if (tok === "item_id = ?") {
        const iid = params[idx++];
        rows = rows.filter(r => r.item_id === iid);
      } else if (tok === "resource_type = ?") {
        const rt = params[idx++];
        rows = rows.filter(r => r.resource_type === rt);
      } else if (tok === "student_id = ?") {
        const sid = params[idx++];
        rows = rows.filter(r => r.student_id === sid);
      } else if (tok === "LOWER(title) LIKE ?") {
        const needle = String(params[idx++] || "").replace(/%/g, "").toLowerCase();
        idx += 3;
        rows = rows.filter(r =>
          String(r.title || "").toLowerCase().includes(needle) ||
          String(r.original_name || "").toLowerCase().includes(needle) ||
          String(r.url || "").toLowerCase().includes(needle) ||
          String(r.student_name || "").toLowerCase().includes(needle)
        );
      }
    }
    return { rows, nextIdx: idx };
  }

  return {
    poolRows,
    r2Monthly,
    setExtraR2Bytes(b) { extraR2Bytes = Number(b || 0); },
    setFailUsageQuery(v) { failUsageQuery = Boolean(v); },
    prepare(sql) {
      let params = [];
      const q = String(sql).replace(/\s+/g, " ").trim();
      const stmt = {
        bind(...args) { params = args; return stmt; },
        async run() {
          if (q.startsWith("INSERT INTO tubitak_pool_resources")) {
            if (q.includes("'file'")) {
              poolRows.push({
                id: params[0], project_id: params[1], item_id: params[2], resource_type: "file",
                title: params[3], url: "", file_key: params[4], original_name: params[5],
                mime_type: params[6], file_ext: params[7], size_bytes: Number(params[8]),
                sha256: params[9], student_id: params[10], student_name: params[11],
                created_at: params[12], deleted_at: null, deleted_by: ""
              });
            } else {
              poolRows.push({
                id: params[0], project_id: params[1], item_id: params[2], resource_type: "link",
                title: params[3], url: params[4], file_key: "", original_name: "",
                mime_type: "text/url", file_ext: "link", size_bytes: 0,
                sha256: "", student_id: params[5], student_name: params[6],
                created_at: params[7], deleted_at: null, deleted_by: ""
              });
            }
          } else if (q.startsWith("UPDATE tubitak_pool_resources SET deleted_at = ?, deleted_by = ?, deleted_by_name = ?")) {
            const [delAt, delBy, delByName, id] = params;
            const row = poolRows.find(r => r.id === id);
            if (row) { row.deleted_at = delAt; row.deleted_by = delBy; row.deleted_by_name = delByName; }
          } else if (q.startsWith("UPDATE tubitak_pool_resources SET deleted_at = NULL")) {
            const [restoredAt, restoredBy, id] = params;
            const row = poolRows.find(r => r.id === id);
            if (row) { row.deleted_at = null; row.restored_at = restoredAt; row.restored_by = restoredBy; }
          } else if (q.startsWith("INSERT INTO tubitak_pool_assignments")) {
            const [project_id, item_id, student_id, student_name, updated_by, updated_at] = params;
            assignmentRows.set(`${project_id}||${item_id}`, { project_id, item_id, student_id, student_name, updated_by, updated_at });
          } else if (q.startsWith("INSERT INTO r2_usage_monthly")) {
            const [month, dA, dB, dUp, dDel, updatedAt] = params;
            const prev = r2Monthly.get(month) || { class_a_ops: 0, class_b_ops: 0, bytes_uploaded: 0, bytes_deleted: 0, updated_at: updatedAt };
            r2Monthly.set(month, {
              class_a_ops: prev.class_a_ops + Number(dA || 0),
              class_b_ops: prev.class_b_ops + Number(dB || 0),
              bytes_uploaded: prev.bytes_uploaded + Number(dUp || 0),
              bytes_deleted: prev.bytes_deleted + Number(dDel || 0),
              updated_at: updatedAt
            });
          }
          return { success: true };
        },
        async first() {
          if (failUsageQuery && (q.includes("FROM uploaded_files WHERE storage_backend = 'r2'") || q.includes("FROM r2_usage_monthly"))) {
            throw new Error("Simulated D1 outage");
          }
          if (q.includes("FROM uploaded_files WHERE storage_backend = 'r2'") && q.includes("SUM(size_bytes)")) {
            return { cnt: 0, total_bytes: extraR2Bytes, last_file_at: null };
          }
          if (q.includes("FROM tubitak_pool_resources WHERE resource_type = 'file' AND deleted_at IS NULL")) {
            const files = poolRows.filter(r => r.resource_type === "file" && !r.deleted_at);
            return {
              cnt: files.length,
              total_bytes: files.reduce((s, r) => s + Number(r.size_bytes || 0), 0),
              last_file_at: files.length ? files[files.length - 1].created_at : null
            };
          }
          if (q.includes("FROM r2_usage_monthly WHERE month = ?")) {
            return r2Monthly.get(params[0]) || null;
          }
          if (q.startsWith("SELECT * FROM tubitak_pool_resources WHERE id = ?")) {
            return filterRows(q, params).rows[0] || null;
          }
          if (q.startsWith("SELECT SUM(CASE WHEN resource_type = 'file'") && q.includes("FROM tubitak_pool_resources")) {
            const rows = filterRows(q, params).rows;
            return {
              files: rows.filter(r => r.resource_type === "file").length,
              links: rows.filter(r => r.resource_type === "link").length,
              total: rows.length
            };
          }
          if (q.startsWith("SELECT COUNT(*) AS cnt FROM tubitak_pool_resources")) {
            return { cnt: filterRows(q, params).rows.length };
          }
          return null;
        },
        async all() {
          if (q.startsWith("SELECT LOWER(url) AS lurl FROM tubitak_pool_resources")) {
            const rows = filterRows(q, params).rows;
            return { results: rows.map(r => ({ lurl: String(r.url || "").toLowerCase() })) };
          }
          if (q.includes("GROUP BY item_id")) {
            const rows = filterRows(q, params).rows;
            const map = new Map();
            for (const r of rows) {
              const e = map.get(r.item_id) || { item_id: r.item_id, files: 0, links: 0, total: 0 };
              if (r.resource_type === "file") e.files++; else e.links++;
              e.total++;
              map.set(r.item_id, e);
            }
            return { results: Array.from(map.values()) };
          }
          if (q.includes("GROUP BY student_id, student_name")) {
            const rows = filterRows(q, params).rows;
            const map = new Map();
            for (const r of rows) {
              const k = `${r.student_id}||${r.student_name}`;
              const e = map.get(k) || { student_id: r.student_id, student_name: r.student_name, files: 0, links: 0, total: 0 };
              if (r.resource_type === "file") e.files++; else e.links++;
              e.total++;
              map.set(k, e);
            }
            return { results: Array.from(map.values()) };
          }
          if (q.includes("FROM tubitak_pool_assignments")) {
            const pid = params[0];
            return { results: Array.from(assignmentRows.values()).filter(r => r.project_id === pid) };
          }
          if (q.startsWith("SELECT * FROM tubitak_pool_resources")) {
            const { rows, nextIdx } = filterRows(q, params);
            const asc = q.includes("ORDER BY created_at ASC");
            rows.sort((a, b) => {
              const cmp = String(a.created_at).localeCompare(String(b.created_at)) || String(a.id).localeCompare(String(b.id));
              return asc ? cmp : -cmp;
            });
            const limit = Number(params[nextIdx] || 50);
            const offset = Number(params[nextIdx + 1] || 0);
            return { results: rows.slice(offset, offset + limit) };
          }
          return { results: [] };
        }
      };
      return stmt;
    }
  };
}

async function signTestToken(secret, payload) {
  const b64u = (str) => Buffer.from(str).toString("base64url");
  const body = b64u(JSON.stringify({ ...payload, exp: Date.now() + 3600_000 }));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)));
  return `${body}.${Buffer.from(sig).toString("base64url")}`;
}

async function loadWorker() {
  return import(pathToFileURL(path.join(rootDir, "cloudflare", "worker.js")).href + `?t=${Date.now()}_${Math.random()}`);
}

const SECRET = "test-signing-secret";
const baseEnv = (extra = {}) => ({ TUBITAK_AUTH_SECRET: SECRET, ...extra });

test("1. Yetkisiz TÜBİTAK Kaynak Havuzu erişimi 401 ile reddedilmeli", async () => {
  const mod = await loadWorker();
  const env = baseEnv({ ROTALI_DB: createMockDb(), ROTALI_FILES_R2: createMockR2() });
  const res = await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-pool?projectId=proje-tarih"), env, { waitUntil() {} });
  assert.equal(res.status, 401);
});

test("2. Proje 1/2/3 dosya yükleme, R2 anahtar yapısı, önizleme/indirme/Range/HEAD ve uzantı engeli çalışmalı", async () => {
  const mod = await loadWorker();
  const db = createMockDb();
  const r2 = createMockR2();
  const env = baseEnv({ ROTALI_DB: db, ROTALI_FILES_R2: r2 });
  const ctx = { waitUntil() {} };

  const stu1 = await signTestToken(SECRET, { role: "student", projectId: "proje-tarih", studentId: "stu-a", studentName: "Öğrenci A" });
  const stu3 = await signTestToken(SECRET, { role: "student", projectId: "proje-siyer", studentId: "stu-c", studentName: "Öğrenci C" });

  // Proje 1 upload
  const fd1 = new FormData();
  fd1.append("projectId", "proje-tarih");
  fd1.append("itemId", "gok-medrese");
  fd1.append("file", new Blob(["Gok Medrese Notu 12345"], { type: "text/plain" }), "gok_medrese.txt");
  const up1 = await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-pool", {
    method: "POST", headers: { Authorization: `Bearer ${stu1}` }, body: fd1
  }), env, ctx);
  assert.equal(up1.status, 200);
  const d1 = await up1.json();
  assert.ok(d1.ok);
  assert.match(d1.resource.fileKey, /^tubitak\/proje-1\/gok-medrese\/.+_gok_medrese\.txt$/);
  assert.ok(r2.store.has(d1.resource.fileKey));

  // Proje 3 year normalization -> ALWAYS genel
  const fd3 = new FormData();
  fd3.append("projectId", "proje-siyer");
  fd3.append("itemId", "610");
  fd3.append("file", new Blob(["Siyer Kaynak"], { type: "text/plain" }), "siyer.txt");
  const up3 = await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-pool", {
    method: "POST", headers: { Authorization: `Bearer ${stu3}` }, body: fd3
  }), env, ctx);
  assert.equal(up3.status, 200);
  const d3 = await up3.json();
  assert.equal(d3.resource.itemId, "genel");
  assert.match(d3.resource.fileKey, /^tubitak\/proje-3\/genel\/.+_siyer\.txt$/);

  // Disallowed extension (.exe)
  const fdBad = new FormData();
  fdBad.append("projectId", "proje-tarih");
  fdBad.append("itemId", "gok-medrese");
  fdBad.append("file", new Blob(["MZ"], { type: "application/octet-stream" }), "virus.exe");
  const upBad = await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-pool", {
    method: "POST", headers: { Authorization: `Bearer ${stu1}` }, body: fdBad
  }), env, ctx);
  assert.equal(upBad.status, 400);

  // Preview (inline), Download (attachment), HEAD, Range (206)
  const fileId = d1.resource.id;
  const inlineRes = await mod.default.fetch(new Request(`https://rotalifenci.com/api/tubitak-pool/file/${fileId}?token=${encodeURIComponent(stu1)}`), env, ctx);
  assert.equal(inlineRes.status, 200);
  assert.match(inlineRes.headers.get("content-disposition") || "", /^inline;/);
  assert.equal(await inlineRes.text(), "Gok Medrese Notu 12345");

  const dlRes = await mod.default.fetch(new Request(`https://rotalifenci.com/api/tubitak-pool/file/${fileId}?download=1`, {
    headers: { Authorization: `Bearer ${stu1}` }
  }), env, ctx);
  assert.equal(dlRes.status, 200);
  assert.match(dlRes.headers.get("content-disposition") || "", /^attachment;/);

  const headRes = await mod.default.fetch(new Request(`https://rotalifenci.com/api/tubitak-pool/file/${fileId}`, {
    method: "HEAD", headers: { Authorization: `Bearer ${stu1}` }
  }), env, ctx);
  assert.equal(headRes.status, 200);

  const rangeRes = await mod.default.fetch(new Request(`https://rotalifenci.com/api/tubitak-pool/file/${fileId}`, {
    headers: { Authorization: `Bearer ${stu1}`, Range: "bytes=0-2" }
  }), env, ctx);
  assert.equal(rangeRes.status, 206);
  assert.equal(await rangeRes.text(), "Gok");
});

test("3. Toplu link ekleme, tekrar eden link engeli, geçersiz URL reddi ve eser izolasyonu çalışmalı", async () => {
  const mod = await loadWorker();
  const db = createMockDb();
  const env = baseEnv({ ROTALI_DB: db, ROTALI_FILES_R2: createMockR2() });
  const ctx = { waitUntil() {} };
  const stu1 = await signTestToken(SECRET, { role: "student", projectId: "proje-tarih", studentId: "stu-a", studentName: "Öğrenci A" });

  // Prevent real outbound fetch in unit test
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("<html><head><title>Test Kaynak</title></head></html>", { status: 200, headers: { "Content-Type": "text/html" } });
  try {
    const res = await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-pool", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${stu1}` },
      body: JSON.stringify({
        action: "add_links",
        projectId: "proje-tarih",
        itemId: "gok-medrese",
        urls: ["https://example.com/a", "https://example.com/a", "ftp://bad.example.com", "https://example.com/b"]
      })
    }), env, ctx);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.added.length, 2);
    assert.equal(data.duplicates.length, 1);
    assert.equal(data.invalid.length, 1);
    assert.equal(data.added[0].title, "Test Kaynak");

    // Same URL allowed in another monument (isolation!)
    const resOther = await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-pool", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${stu1}` },
      body: JSON.stringify({
        action: "add_links",
        projectId: "proje-tarih",
        itemId: "cifte-minareli",
        urls: ["https://example.com/a"]
      })
    }), env, ctx);
    const dOther = await resOther.json();
    assert.equal(dOther.added.length, 1);

    const listCifte = await (await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-pool?projectId=proje-tarih&itemId=cifte-minareli", {
      headers: { Authorization: `Bearer ${stu1}` }
    }), env, ctx)).json();
    assert.equal(listCifte.filteredTotal, 1);
    assert.equal(listCifte.countsByItem["gok-medrese"].links, 2);
    assert.equal(listCifte.countsByItem["cifte-minareli"].links, 1);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("4. Yetkilendirme: öğrenci yalnızca kendi kaynağını silebilir, başka projeye erişemez; öğretmen tümünü yönetir", async () => {
  const mod = await loadWorker();
  const db = createMockDb();
  const r2 = createMockR2();
  const env = baseEnv({ ROTALI_DB: db, ROTALI_FILES_R2: r2 });
  const ctx = { waitUntil() {} };

  const stuA = await signTestToken(SECRET, { role: "student", projectId: "proje-tarih", studentId: "stu-a", studentName: "Öğrenci A" });
  const stuB = await signTestToken(SECRET, { role: "student", projectId: "proje-tarih", studentId: "stu-b", studentName: "Öğrenci B" });
  const stuBilim = await signTestToken(SECRET, { role: "student", projectId: "proje-bilim", studentId: "stu-m", studentName: "Öğrenci M" });
  const teacher = await signTestToken(SECRET, { role: "teacher", projectId: "all", studentId: "teacher-admin", studentName: "rotali58" });

  // stuA uploads a file
  const fd = new FormData();
  fd.append("projectId", "proje-tarih");
  fd.append("itemId", "gok-medrese");
  fd.append("file", new Blob(["abc"], { type: "text/plain" }), "a.txt");
  const up = await (await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-pool", {
    method: "POST", headers: { Authorization: `Bearer ${stuA}` }, body: fd
  }), env, ctx)).json();
  const resId = up.resource.id;
  const fKey = up.resource.fileKey;

  // Cross-project GET, file GET, POST, DELETE -> 403
  assert.equal((await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-pool?projectId=proje-tarih", { headers: { Authorization: `Bearer ${stuBilim}` } }), env, ctx)).status, 403);
  assert.equal((await mod.default.fetch(new Request(`https://rotalifenci.com/api/tubitak-pool/file/${resId}`, { headers: { Authorization: `Bearer ${stuBilim}` } }), env, ctx)).status, 403);
  assert.equal((await mod.default.fetch(new Request(`https://rotalifenci.com/api/tubitak-pool?id=${resId}`, { method: "DELETE", headers: { Authorization: `Bearer ${stuBilim}` } }), env, ctx)).status, 403);

  // Same project, different student -> cannot delete (403)
  assert.equal((await mod.default.fetch(new Request(`https://rotalifenci.com/api/tubitak-pool?id=${resId}`, { method: "DELETE", headers: { Authorization: `Bearer ${stuB}` } }), env, ctx)).status, 403);
  assert.ok(r2.store.has(fKey));

  // Teacher can view all & soft-delete any resource (200) — R2 physical file MUST be preserved!
  assert.equal((await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-pool?projectId=proje-tarih", { headers: { Authorization: `Bearer ${teacher}` } }), env, ctx)).status, 200);
  const delTeacher = await mod.default.fetch(new Request(`https://rotalifenci.com/api/tubitak-pool?id=${resId}`, { method: "DELETE", headers: { Authorization: `Bearer ${teacher}` } }), env, ctx);
  assert.equal(delTeacher.status, 200);
  const delJson = await delTeacher.json();
  assert.equal(delJson.softDeleted, true);
  assert.equal(r2.store.has(fKey), true);

  // Student cannot view trash or restore (403)
  assert.equal((await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-pool?projectId=proje-tarih&trash=1", { headers: { Authorization: `Bearer ${stuA}` } }), env, ctx)).status, 403);
  assert.equal((await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-pool", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${stuA}` },
    body: JSON.stringify({ action: "restore", id: resId })
  }), env, ctx)).status, 403);

  // Student cannot access soft-deleted file (404), teacher CAN (200)
  assert.equal((await mod.default.fetch(new Request(`https://rotalifenci.com/api/tubitak-pool/file/${resId}`, { headers: { Authorization: `Bearer ${stuA}` } }), env, ctx)).status, 404);
  assert.equal((await mod.default.fetch(new Request(`https://rotalifenci.com/api/tubitak-pool/file/${resId}`, { headers: { Authorization: `Bearer ${teacher}` } }), env, ctx)).status, 200);

  // Teacher sees resource in trash with deleter audit info & can restore it
  const trashData = await (await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-pool?projectId=proje-tarih&trash=1", { headers: { Authorization: `Bearer ${teacher}` } }), env, ctx)).json();
  assert.equal(trashData.trashCount, 1);
  assert.equal(trashData.resources[0].id, resId);
  assert.equal(trashData.resources[0].deletedByName, "rotali58");

  const restoreRes = await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-pool", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${teacher}` },
    body: JSON.stringify({ action: "restore", id: resId })
  }), env, ctx);
  assert.equal(restoreRes.status, 200);

  // After restore, student can see the file again
  assert.equal((await mod.default.fetch(new Request(`https://rotalifenci.com/api/tubitak-pool/file/${resId}`, { headers: { Authorization: `Bearer ${stuA}` } }), env, ctx)).status, 200);

  // Teacher reassigns item to stuB; student cannot reassign (403); existing file owner stays stuA
  assert.equal((await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-pool", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${stuA}` },
    body: JSON.stringify({ action: "assign_item", projectId: "proje-tarih", itemId: "gok-medrese", studentId: "stu-b", studentName: "Öğrenci B" })
  }), env, ctx)).status, 403);

  const assignRes = await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-pool", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${teacher}` },
    body: JSON.stringify({ action: "assign_item", projectId: "proje-tarih", itemId: "gok-medrese", studentId: "stu-b", studentName: "Öğrenci B" })
  }), env, ctx);
  assert.equal(assignRes.status, 200);

  const afterAssign = await (await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-pool?projectId=proje-tarih&itemId=gok-medrese", { headers: { Authorization: `Bearer ${teacher}` } }), env, ctx)).json();
  assert.equal(afterAssign.assignments["gok-medrese"].studentId, "stu-b");
  assert.equal(afterAssign.resources[0].studentId, "stu-a");
  assert.equal(afterAssign.resources[0].studentName, "Öğrenci A");
});

test("5. Proje 3 genel havuzunda 105 kaynak sayfalama (hasMore) eksiksiz çalışmalı", async () => {
  const mod = await loadWorker();
  const db = createMockDb();
  const env = baseEnv({ ROTALI_DB: db, ROTALI_FILES_R2: createMockR2() });
  const ctx = { waitUntil() {} };
  const stu3 = await signTestToken(SECRET, { role: "student", projectId: "proje-siyer", studentId: "stu-c", studentName: "Öğrenci C" });

  for (let i = 0; i < 105; i++) {
    db.poolRows.push({
      id: `tpl-seed-${i}`, project_id: "proje-siyer", item_id: "genel", resource_type: "link",
      title: `Kaynak ${i}`, url: `https://example.com/${i}`, file_key: "", original_name: "",
      mime_type: "text/url", file_ext: "link", size_bytes: 0, sha256: "",
      student_id: "stu-c", student_name: "Öğrenci C",
      created_at: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(), deleted_at: null, deleted_by: ""
    });
  }

  const p1 = await (await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-pool?projectId=proje-siyer&itemId=genel&limit=50&offset=0", { headers: { Authorization: `Bearer ${stu3}` } }), env, ctx)).json();
  assert.equal(p1.filteredTotal, 105);
  assert.equal(p1.resources.length, 50);
  assert.equal(p1.hasMore, true);

  const p2 = await (await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-pool?projectId=proje-siyer&itemId=genel&limit=50&offset=50", { headers: { Authorization: `Bearer ${stu3}` } }), env, ctx)).json();
  assert.equal(p2.resources.length, 50);
  assert.equal(p2.hasMore, true);

  const p3 = await (await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-pool?projectId=proje-siyer&itemId=genel&limit=50&offset=100", { headers: { Authorization: `Bearer ${stu3}` } }), env, ctx)).json();
  assert.equal(p3.resources.length, 5);
  assert.equal(p3.hasMore, false);
});

test("6. R2 9 GB sert kota durdurma (507) ve D1 kesintisi fail-closed (503) koruması çalışmalı", async () => {
  const mod = await loadWorker();
  const db = createMockDb({ extraR2Bytes: 9_000_000_000 });
  const r2 = createMockR2();
  const env = baseEnv({ ROTALI_DB: db, ROTALI_FILES_R2: r2 });
  const ctx = { waitUntil() {} };
  const stu1 = await signTestToken(SECRET, { role: "student", projectId: "proje-tarih", studentId: "stu-a", studentName: "Öğrenci A" });

  const fd = new FormData();
  fd.append("projectId", "proje-tarih");
  fd.append("itemId", "gok-medrese");
  fd.append("file", new Blob(["over-limit"], { type: "text/plain" }), "big.txt");
  const stopRes = await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-pool", {
    method: "POST", headers: { Authorization: `Bearer ${stu1}` }, body: fd
  }), env, ctx);
  assert.equal(stopRes.status, 507);

  db.setExtraR2Bytes(0);
  db.setFailUsageQuery(true);
  const fd2 = new FormData();
  fd2.append("projectId", "proje-tarih");
  fd2.append("itemId", "gok-medrese");
  fd2.append("file", new Blob(["fail-closed"], { type: "text/plain" }), "fc.txt");
  const fcRes = await mod.default.fetch(new Request("https://rotalifenci.com/api/tubitak-pool", {
    method: "POST", headers: { Authorization: `Bearer ${stu1}` }, body: fd2
  }), env, ctx);
  assert.equal(fcRes.status, 503);
});

test("7. Frontend tubitak-pool.js inline tırnak güvenliği sağlanmış olmalı", () => {
  const src = fs.readFileSync(path.join(webDir, "js", "tubitak-pool.js"), "utf8");
  assert.equal(src.includes("openLinkModal('${safeId}')"), true);
  assert.equal(src.includes("copyUrl('${esc(itemId)}', '${esc(res.id)}')"), true);
  assert.equal(src.includes(`replace(/'/g, "\\\\'")`), false);
});
