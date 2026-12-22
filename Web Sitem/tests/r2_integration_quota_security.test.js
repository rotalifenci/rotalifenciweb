const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const webDir = path.resolve(__dirname, "..");
const rootDir = path.resolve(webDir, "..");

function createMockR2() {
  const store = new Map();
  const counters = { put: 0, get: 0, head: 0, delete: 0, list: 0 };
  let delayPutMs = 0;

  return {
    store,
    counters,
    setDelayPutMs(ms) { delayPutMs = ms; },
    async put(key, value, opts = {}) {
      counters.put += 1;
      if (delayPutMs > 0) await new Promise(r => setTimeout(r, delayPutMs));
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
      if (opts && opts.range) {
        if (opts.range.suffix !== undefined) {
          const start = Math.max(0, e.size - opts.range.suffix);
          slice = e.bytes.subarray(start);
        } else if (opts.range.offset !== undefined) {
          const start = opts.range.offset;
          const end = opts.range.length !== undefined ? Math.min(e.size, start + opts.range.length) : e.size;
          slice = start >= e.size ? new Uint8Array(0) : e.bytes.subarray(start, end);
        }
      }
      return {
        key: e.key,
        size: e.size,
        etag: e.etag,
        httpEtag: e.httpEtag,
        httpMetadata: e.httpMetadata,
        customMetadata: e.customMetadata,
        body: new Blob([slice]).stream(),
        async arrayBuffer() { return slice.buffer.slice(slice.byteOffset, slice.byteOffset + slice.byteLength); }
      };
    },
    async delete(key) {
      counters.delete += 1;
      store.delete(key);
    },
    async list() {
      counters.list += 1;
      return { objects: [], truncated: false };
    }
  };
}

function createMockKv() {
  const store = new Map();
  return {
    store,
    async put(key, value, opts = {}) {
      const bytes = value instanceof Uint8Array ? new Uint8Array(value) : new TextEncoder().encode(String(value));
      store.set(key, { bytes, metadata: opts.metadata || {} });
    },
    async get(key, opts = {}) {
      const e = store.get(key);
      if (!e) return null;
      if (opts.type === "arrayBuffer") {
        return e.bytes.buffer.slice(e.bytes.byteOffset, e.bytes.byteOffset + e.bytes.byteLength);
      }
      return new TextDecoder().decode(e.bytes);
    },
    async getWithMetadata(key, opts = {}) {
      const e = store.get(key);
      if (!e) return { value: null, metadata: null };
      if (opts.type === "stream") {
        return { value: new Blob([e.bytes]).stream(), metadata: e.metadata };
      }
      return {
        value: e.bytes.buffer.slice(e.bytes.byteOffset, e.bytes.byteOffset + e.bytes.byteLength),
        metadata: e.metadata
      };
    },
    async delete(key) { store.delete(key); }
  };
}

function createMockDb(state = {}) {
  const uploadedFiles = new Map(state.uploadedFiles || []);
  const r2Monthly = new Map(state.r2Monthly || []);
  const materials = state.materials || [{ id: "mat-keep-1", title: "Örnek", file_url: "https://rotalifenci.com/api/files/materials/legacy.pdf", image_url: "", kapak_resmi: "" }];
  let failUsageQuery = Boolean(state.failUsageQuery);

  return {
    uploadedFiles,
    r2Monthly,
    setFailUsageQuery(v) { failUsageQuery = Boolean(v); },
    prepare(sql) {
      let params = [];
      const q = String(sql).replace(/\s+/g, " ").trim();
      const stmt = {
        bind(...args) { params = args; return stmt; },
        async run() {
          if (q.startsWith("INSERT OR REPLACE INTO uploaded_files")) {
            const isR2Insert = q.includes("'r2'");
            const fileKey = params[0];
            uploadedFiles.set(fileKey, {
              file_key: fileKey,
              original_name: params[1],
              content_type: params[2],
              size_bytes: Number(params[3]),
              chunk_count: isR2Insert ? 1 : Number(params[4]),
              storage_backend: isR2Insert ? "r2" : "kv",
              github_path: "",
              sha256: isR2Insert ? params[4] : params[5],
              created_at: isR2Insert ? params[5] : params[6]
            });
          } else if (q.startsWith("DELETE FROM uploaded_files WHERE file_key = ?")) {
            uploadedFiles.delete(params[0]);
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
            throw new Error("Simulated D1 read outage");
          }
          if (q === "SELECT COUNT(*) AS cnt FROM materials") return { cnt: materials.length };
          if (q.includes("FROM uploaded_files WHERE storage_backend = 'r2'") && q.includes("SUM(size_bytes)")) {
            const rows = Array.from(uploadedFiles.values()).filter(r => r.storage_backend === "r2");
            const extraBytes = Number(state.extraR2Bytes || 0);
            return {
              cnt: rows.length + Number(state.extraR2Files || 0),
              total_bytes: rows.reduce((s, r) => s + Number(r.size_bytes || 0), 0) + extraBytes,
              last_file_at: rows.length > 0 ? rows[rows.length - 1].created_at : null
            };
          }
          if (q.includes("FROM uploaded_files WHERE storage_backend = 'kv'") && q.includes("SUM(size_bytes)")) {
            const rows = Array.from(uploadedFiles.values()).filter(r => r.storage_backend === "kv");
            return { cnt: rows.length, total_bytes: rows.reduce((s, r) => s + Number(r.size_bytes || 0), 0) };
          }
          if (q.includes("FROM uploaded_files") && q.includes("WHERE file_key = ?")) {
            return uploadedFiles.get(params[0]) || null;
          }
          if (q.includes("FROM uploaded_files") && q.includes("WHERE sha256 = ?")) {
            const [sha, sz] = params;
            for (const r of uploadedFiles.values()) {
              if (r.sha256 === sha && Number(r.size_bytes) === Number(sz)) return r;
            }
            return null;
          }
          if (q.includes("FROM uploaded_files") && q.includes("SUM(size_bytes)")) {
            const rows = Array.from(uploadedFiles.values());
            return { cnt: rows.length, total_bytes: rows.reduce((s, r) => s + Number(r.size_bytes || 0), 0) };
          }
          if (q.includes("FROM r2_usage_monthly WHERE month = ?")) {
            return r2Monthly.get(params[0]) || null;
          }
          if (q.includes("FROM materials WHERE file_url LIKE") || q.includes("SUM(CASE WHEN file_url LIKE")) {
            return { github_cnt: 56, external_cnt: 79 };
          }
          if (q.includes("COUNT(*) AS cnt") && q.includes("pres_cnt")) {
            return { cnt: 174, pres_cnt: 4 };
          }
          if (q.includes("COUNT(*) AS cnt")) return { cnt: 1 };
          return null;
        },
        async all() {
          if (q.includes("FROM materials WHERE (file_url LIKE ?")) {
            const keyFragment = String(params[0] || "").replace(/%/g, "");
            const hits = materials.filter(m =>
              String(m.file_url || "").includes(keyFragment) ||
              String(m.image_url || "").includes(keyFragment) ||
              String(m.kapak_resmi || "").includes(keyFragment)
            );
            return { results: hits };
          }
          return { results: [] };
        }
      };
      return stmt;
    },
    async batch() { return []; }
  };
}

async function loadWorker() {
  return import(pathToFileURL(path.join(rootDir, "cloudflare", "worker.js")).href + `?t=${Date.now()}_${Math.random()}`);
}

async function getAdminToken(mod, env, ip = "10.0.0.1") {
  const res = await mod.default.fetch(new Request("https://rotalifenci.com/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json", "CF-Connecting-IP": ip },
    body: JSON.stringify({ action: "admin_login", password: ["Rotali", "5822", "."].join("") })
  }), env, { waitUntil() {} });
  const data = await res.json();
  assert.equal(res.status, 200, `admin_login failed: ${JSON.stringify(data)}`);
  assert.ok(data.adminToken, "adminToken döndürülmeli");
  return data.adminToken;
}

test("1. wrangler.jsonc R2, KV ve D1 bağlantılarını eksiksiz tanımlamalı", () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(rootDir, "wrangler.jsonc"), "utf8"));
  assert.equal(cfg.name, "rotalifenci-edge");
  assert.ok(Array.isArray(cfg.r2_buckets), "r2_buckets dizisi tanımlı olmalı");
  assert.equal(cfg.r2_buckets[0].binding, "ROTALI_FILES_R2");
  assert.equal(cfg.r2_buckets[0].bucket_name, "rotalifenci");
  assert.equal(cfg.kv_namespaces[0].binding, "ROTALI_FILES_KV");
  assert.equal(cfg.d1_databases[0].binding, "ROTALI_DB");
});

test("2. Yetkisiz dosya yükleme/değiştirme/silme 401/403 ile reddedilmeli; frontend'de gizli anahtar olmamalı", async () => {
  const mod = await loadWorker();
  const env = { ROTALI_DB: createMockDb(), ROTALI_FILES_R2: createMockR2(), ROTALI_FILES_KV: createMockKv(), GITHUB_TOKEN: "test-signing-secret" };
  const ctx = { waitUntil() {} };

  const unauthBase64 = await mod.default.fetch(new Request("https://rotalifenci.com/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Rotali-Admin": "1" },
    body: JSON.stringify({ action: "upload_file", fileName: "test.txt", folder: "materials", base64Data: btoa("hello") })
  }), env, ctx);
  assert.equal(unauthBase64.status, 401, "Token olmadan base64 yükleme 401 dönmeli");

  const form = new FormData();
  form.append("file", new Blob(["hello"], { type: "text/plain" }), "test.txt");
  const unauthMp = await mod.default.fetch(new Request("https://rotalifenci.com/api/sync", {
    method: "POST",
    headers: { "X-Rotali-Admin": "1" },
    body: form
  }), env, ctx);
  assert.equal(unauthMp.status, 401, "Token olmadan multipart yükleme 401 dönmeli");

  const badTokDel = await mod.default.fetch(new Request("https://rotalifenci.com/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": "Bearer sahte.token" },
    body: JSON.stringify({ action: "delete_file", fileKey: "materials/abc.pdf", confirmDelete: true })
  }), env, ctx);
  assert.equal(badTokDel.status, 403, "Geçersiz token ile silme 403 dönmeli");

  const appJs = fs.readFileSync(path.join(webDir, "js", "app.js"), "utf8");
  const cloudCfg = fs.readFileSync(path.join(webDir, "js", "cloud-config.js"), "utf8");
  for (const [name, src] of [["js/app.js", appJs], ["js/cloud-config.js", cloudCfg]]) {
    assert.equal(/gho_[A-Za-z0-9]{15,}|ghp_[A-Za-z0-9]{15,}/.test(src), false, `${name} GitHub token içermemeli`);
    assert.equal(src.includes("ADMIN_AUTH_SECRET"), false, `${name} sunucu gizli anahtarı içermemeli`);
  }
  assert.equal(appJs.includes("Durum: Pasif (Onayınız olmadan etkinleştirilmez)"), false, "Eski sabit Pasif metni kaldırılmış olmalı");
  assert.equal(appJs.includes("Cloudflare R2 – Aktif"), true, "Yeni canlı R2 Aktif etiketi app.js içinde yer almalı");
});

test("3. Yetkili yönetici ile R2 yükleme -> GET -> Range (206) -> HEAD -> silme tam döngüsü çalışmalı", async () => {
  const mod = await loadWorker();
  const r2 = createMockR2();
  const db = createMockDb();
  const env = { ROTALI_DB: db, ROTALI_FILES_R2: r2, ROTALI_FILES_KV: createMockKv(), GITHUB_TOKEN: "test-signing-secret" };
  const ctx = { waitUntil() {} };

  const token = await getAdminToken(mod, env, "10.0.0.2");
  const content = "Rotali Fenci R2 Entegrasyon Test Dosyasi 0123456789";

  // Upload
  const upRes = await mod.default.fetch(new Request("https://rotalifenci.com/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
    body: JSON.stringify({
      action: "upload_file",
      folder: "materials",
      fileName: "r2_test.txt",
      base64Data: btoa(content)
    })
  }), env, ctx);
  const upData = await upRes.json();
  assert.equal(upRes.status, 200);
  assert.equal(upData.storageBackend, "r2");
  assert.equal(r2.store.has(upData.fileKey), true, "Dosya R2 bucket içinde olmalı");
  assert.equal(r2.counters.list, 0, "R2 list() çağrılmamalı (gereksiz Class A önlemi)");

  // GET full
  const getRes = await mod.default.fetch(new Request(`https://rotalifenci.com/api/files/${upData.fileKey}`), env, ctx);
  assert.equal(getRes.status, 200);
  assert.equal(getRes.headers.get("X-Rotali-Storage"), "r2");
  assert.equal(await getRes.text(), content);

  // GET Range 206
  const rangeRes = await mod.default.fetch(new Request(`https://rotalifenci.com/api/files/${upData.fileKey}`, {
    headers: { "Range": "bytes=0-11" }
  }), env, ctx);
  assert.equal(rangeRes.status, 206);
  assert.equal(rangeRes.headers.get("Content-Range"), `bytes 0-11/${content.length}`);
  assert.equal(await rangeRes.text(), "Rotali Fenci");

  // HEAD
  const headRes = await mod.default.fetch(new Request(`https://rotalifenci.com/api/files/${upData.fileKey}`, { method: "HEAD" }), env, ctx);
  assert.equal(headRes.status, 200);
  assert.equal(headRes.headers.get("Content-Length"), String(content.length));

  // Delete
  const delRes = await mod.default.fetch(new Request("https://rotalifenci.com/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
    body: JSON.stringify({ action: "delete_file", fileKey: upData.fileKey, confirmDelete: true })
  }), env, ctx);
  const delData = await delRes.json();
  assert.equal(delRes.status, 200);
  assert.equal(delData.deletedFrom, "r2");
  assert.equal(r2.store.has(upData.fileKey), false, "Silme sonrası dosya R2'den kalkmalı");
  assert.equal(db.uploadedFiles.has(upData.fileKey), false, "Silme sonrası D1 kaydı kalkmalı");
});

test("4. Eski KV dosyaları (tekli ve parçalı) R2 aktifken de R2 Class B tüketmeden çalışmalı", async () => {
  const mod = await loadWorker();
  const r2 = createMockR2();
  const kv = createMockKv();
  const legacySingleKey = "materials/legacy_single.txt";
  const legacyChunkKey = "materials/legacy_chunked.txt";
  await kv.put(legacySingleKey, "ESKI_KV_TEKLI", { metadata: { contentType: "text/plain", originalName: "eski.txt", sizeBytes: 13 } });
  await kv.put(`${legacyChunkKey}::chunk::0`, "PARCA_1_");
  await kv.put(`${legacyChunkKey}::chunk::1`, "PARCA_2");
  await kv.put(legacyChunkKey, "{}", { metadata: { chunked: true, chunkCount: 2, contentType: "text/plain", originalName: "parcali.txt", sizeBytes: 15 } });

  const db = createMockDb({
    uploadedFiles: [
      [legacySingleKey, { file_key: legacySingleKey, original_name: "eski.txt", content_type: "text/plain", size_bytes: 13, chunk_count: 1, storage_backend: "kv", created_at: "2026-12-05T09:10:00Z" }],
      [legacyChunkKey, { file_key: legacyChunkKey, original_name: "parcali.txt", content_type: "text/plain", size_bytes: 15, chunk_count: 2, storage_backend: "kv", created_at: "2026-12-20T11:55:00Z" }]
    ]
  });
  const env = { ROTALI_DB: db, ROTALI_FILES_R2: r2, ROTALI_FILES_KV: kv, GITHUB_TOKEN: "test-signing-secret" };
  const ctx = { waitUntil() {} };

  const r1 = await mod.default.fetch(new Request(`https://rotalifenci.com/api/files/${legacySingleKey}`), env, ctx);
  assert.equal(r1.status, 200);
  assert.equal(r1.headers.get("X-Rotali-Storage"), "kv");
  assert.equal(await r1.text(), "ESKI_KV_TEKLI");

  const r2Chunk = await mod.default.fetch(new Request(`https://rotalifenci.com/api/files/${legacyChunkKey}`), env, ctx);
  assert.equal(r2Chunk.status, 200);
  assert.equal(r2Chunk.headers.get("X-Rotali-Storage"), "kv");
  assert.equal(await r2Chunk.text(), "PARCA_1_PARCA_2");

  assert.equal(r2.counters.get, 0, "Bilinen KV dosyalarında R2 get() çağrılmamalı");
  assert.equal(r2.counters.head, 0, "Bilinen KV dosyalarında R2 head() çağrılmamalı");
});

test("5. Kota eşikleri (7 GB sarı, 8 GB turuncu, 8,5 GB kırmızı, 9 GB sert durdurma) doğru çalışmalı", async () => {
  const ctx = { waitUntil() {} };
  const cases = [
    { bytes: 7_100_000_000, level: "yellow" },
    { bytes: 8_100_000_000, level: "orange" },
    { bytes: 8_600_000_000, level: "red" },
    { bytes: 9_000_000_000, level: "stopped" }
  ];

  for (const c of cases) {
    const mod = await loadWorker();
    const env = {
      ROTALI_DB: createMockDb({ extraR2Bytes: c.bytes, extraR2Files: 100 }),
      ROTALI_FILES_R2: createMockR2(),
      ROTALI_FILES_KV: createMockKv(),
      GITHUB_TOKEN: "test-signing-secret"
    };
    const res = await mod.default.fetch(new Request("https://rotalifenci.com/api/quota-status"), env, ctx);
    const q = await res.json();
    assert.equal(q.r2Info.connected, true);
    assert.equal(q.r2Info.statusLabel, "Cloudflare R2 – Aktif");
    assert.equal(q.r2Info.storageAlertLevel, c.level, `${c.bytes} bayt için beklenen seviye ${c.level}`);
    assert.equal(q.hasR2Warning, true);
    assert.ok(q.r2Info.billingDisclaimer.includes("kesin garanti değildir"));
  }

  // 8.95 GB + 10 MB -> 9 GB'ı aştığı için işlem öncesi HTTP 507 ile durmalı ve r2.put çağrılmamalı
  const modStop = await loadWorker();
  const r2Stop = createMockR2();
  const envStop = {
    ROTALI_DB: createMockDb({ extraR2Bytes: 8_995_000_000, extraR2Files: 10 }),
    ROTALI_FILES_R2: r2Stop,
    ROTALI_FILES_KV: createMockKv(),
    GITHUB_TOKEN: "test-signing-secret"
  };
  const tok = await getAdminToken(modStop, envStop, "10.0.0.3");
  const overPayload = new Uint8Array(6 * 1024 * 1024); // 6.29 MB
  const form = new FormData();
  form.append("file", new Blob([overPayload], { type: "application/pdf" }), "buyuk.pdf");
  const stopRes = await modStop.default.fetch(new Request("https://rotalifenci.com/api/sync", {
    method: "POST",
    headers: { "Authorization": `Bearer ${tok}` },
    body: form
  }), envStop, ctx);
  const stopBody = await stopRes.json();
  assert.equal(stopRes.status, 507, "9 GB aşacak yükleme HTTP 507 dönmeli");
  assert.equal(stopBody.code, "R2_STORAGE_HARD_STOP_9GB");
  assert.equal(r2Stop.counters.put, 0, "Sınır aşımında R2.put kesinlikle çağrılmamalı");
});

test("6. Eş zamanlı yüklemeler 9 GB sınırını aşamamalı (inFlightR2UploadBytes kilidi)", async () => {
  const mod = await loadWorker();
  const r2 = createMockR2();
  r2.setDelayPutMs(40);
  const env = {
    ROTALI_DB: createMockDb({ extraR2Bytes: 8_994_000_000, extraR2Files: 5 }), // kalan = 6 MB
    ROTALI_FILES_R2: r2,
    ROTALI_FILES_KV: createMockKv(),
    GITHUB_TOKEN: "test-signing-secret"
  };
  const ctx = { waitUntil() {} };
  const tok = await getAdminToken(mod, env, "10.0.0.4");

  const makeReq = (name) => {
    const f = new FormData();
    f.append("file", new Blob([new Uint8Array(4 * 1024 * 1024)], { type: "application/pdf" }), name);
    return mod.default.fetch(new Request("https://rotalifenci.com/api/sync", {
      method: "POST",
      headers: { "Authorization": `Bearer ${tok}` },
      body: f
    }), env, ctx);
  };

  const [res1, res2] = await Promise.all([makeReq("race1.pdf"), makeReq("race2.pdf")]);
  const statuses = [res1.status, res2.status].sort();
  assert.deepEqual(statuses, [200, 507], "İki eş zamanlı 4 MB yüklemeden yalnızca biri 200 almalı, diğeri 507 ile engellenmeli");
  assert.equal(r2.counters.put, 1, "Yalnızca tek R2.put çalışmalı");
});

test("7. Class A (900k), Class B (9M) sert sınırları ve doğrulanamayan kullanımda fail-closed (503)", async () => {
  const month = new Date().toISOString().slice(0, 7);
  const ctx = { waitUntil() {} };

  // Class A = 900.000
  const modA = await loadWorker();
  const r2A = createMockR2();
  const envA = {
    ROTALI_DB: createMockDb({ r2Monthly: [[month, { class_a_ops: 900_000, class_b_ops: 100, bytes_uploaded: 0, bytes_deleted: 0, updated_at: new Date().toISOString() }]] }),
    ROTALI_FILES_R2: r2A,
    ROTALI_FILES_KV: createMockKv(),
    GITHUB_TOKEN: "test-signing-secret"
  };
  const tokA = await getAdminToken(modA, envA, "10.0.0.5");
  const resA = await modA.default.fetch(new Request("https://rotalifenci.com/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${tokA}` },
    body: JSON.stringify({ action: "upload_file", fileName: "a.txt", base64Data: btoa("abc") })
  }), envA, ctx);
  assert.equal(resA.status, 429);
  assert.equal((await resA.json()).code, "R2_CLASS_A_HARD_STOP");
  assert.equal(r2A.counters.put, 0);

  // Class B = 9.000.000
  const modB = await loadWorker();
  const r2B = createMockR2();
  await r2B.put("materials/b_test.txt", "data");
  const envB = {
    ROTALI_DB: createMockDb({
      uploadedFiles: [["materials/b_test.txt", { file_key: "materials/b_test.txt", original_name: "b_test.txt", content_type: "text/plain", size_bytes: 4, chunk_count: 1, storage_backend: "r2", created_at: new Date().toISOString() }]],
      r2Monthly: [[month, { class_a_ops: 10, class_b_ops: 9_000_000, bytes_uploaded: 4, bytes_deleted: 0, updated_at: new Date().toISOString() }]]
    }),
    ROTALI_FILES_R2: r2B,
    ROTALI_FILES_KV: createMockKv(),
    GITHUB_TOKEN: "test-signing-secret"
  };
  const resB = await modB.default.fetch(new Request("https://rotalifenci.com/api/files/materials/b_test.txt"), envB, ctx);
  assert.equal(resB.status, 429);
  assert.equal((await resB.json()).code, "R2_CLASS_B_HARD_STOP");

  // Unverifiable usage (D1 outage) -> fail-closed HTTP 503
  const modFail = await loadWorker();
  const r2Fail = createMockR2();
  const dbFail = createMockDb({ failUsageQuery: true });
  const envFail = { ROTALI_DB: dbFail, ROTALI_FILES_R2: r2Fail, ROTALI_FILES_KV: createMockKv(), GITHUB_TOKEN: "test-signing-secret" };
  const tokFail = await getAdminToken(modFail, envFail, "10.0.0.6");
  const resFail = await modFail.default.fetch(new Request("https://rotalifenci.com/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${tokFail}` },
    body: JSON.stringify({ action: "upload_file", fileName: "risk.txt", base64Data: btoa("hello") })
  }), envFail, ctx);
  assert.equal(resFail.status, 503);
  assert.equal((await resFail.json()).code, "R2_USAGE_UNVERIFIABLE");
  assert.equal(r2Fail.counters.put, 0, "Kullanım doğrulanamıyorsa R2.put yapılmamalı");
});

test("8. Dosya türü/boyut güvenliği, kullanımdaki dosya silme engeli ve giriş hız sınırı çalışmalı", async () => {
  const mod = await loadWorker();
  const r2 = createMockR2();
  const db = createMockDb({
    materials: [{ id: "mat-in-use", title: "Korumalı PDF", file_url: "https://rotalifenci.com/api/files/materials/used.pdf", image_url: "", kapak_resmi: "" }],
    uploadedFiles: [["materials/used.pdf", { file_key: "materials/used.pdf", original_name: "used.pdf", content_type: "application/pdf", size_bytes: 100, chunk_count: 1, storage_backend: "r2", created_at: new Date().toISOString() }]]
  });
  const env = { ROTALI_DB: db, ROTALI_FILES_R2: r2, ROTALI_FILES_KV: createMockKv(), GITHUB_TOKEN: "test-signing-secret" };
  const ctx = { waitUntil() {} };
  const tok = await getAdminToken(mod, env, "10.0.0.7");

  // .html blocked
  const htmlRes = await mod.default.fetch(new Request("https://rotalifenci.com/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${tok}` },
    body: JSON.stringify({ action: "upload_file", fileName: "xss.html", base64Data: btoa("<script>alert(1)</script>") })
  }), env, ctx);
  assert.equal(htmlRes.status, 400);
  assert.equal((await htmlRes.json()).code, "UNSAFE_FILE_TYPE");

  // MZ executable disguised as .pdf blocked
  const mzBytes = new Uint8Array([0x4d, 0x5a, 0x90, 0x00]);
  const mzForm = new FormData();
  mzForm.append("file", new Blob([mzBytes], { type: "application/pdf" }), "fake.pdf");
  const mzRes = await mod.default.fetch(new Request("https://rotalifenci.com/api/sync", {
    method: "POST",
    headers: { "Authorization": `Bearer ${tok}` },
    body: mzForm
  }), env, ctx);
  assert.equal(mzRes.status, 400);
  assert.equal((await mzRes.json()).code, "UNSAFE_FILE_TYPE");

  // Active referenced file delete blocked with 409
  const inUseRes = await mod.default.fetch(new Request("https://rotalifenci.com/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${tok}` },
    body: JSON.stringify({ action: "delete_file", fileKey: "materials/used.pdf", confirmDelete: true })
  }), env, ctx);
  assert.equal(inUseRes.status, 409);
  assert.equal((await inUseRes.json()).code, "FILE_IN_USE");

  // Rate limit on admin_login (8 tries / 5 min)
  let lastStatus = 0;
  for (let i = 0; i < 9; i++) {
    const r = await mod.default.fetch(new Request("https://rotalifenci.com/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json", "CF-Connecting-IP": "10.0.0.99" },
      body: JSON.stringify({ action: "admin_login", password: "wrong" })
    }), env, ctx);
    lastStatus = r.status;
  }
  assert.equal(lastStatus, 429, "9. hatalı giriş denemesi 429 ile sınırlandırılmalı");
});
