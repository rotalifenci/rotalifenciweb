// ============================================================================
// ROTALI FENCİ — PROJEM 1 / 2 / 3 SUNUCU TARAFLI KİMLİK DOĞRULAMA VE KAYIT API
// Mevcut cloudflare/worker.js içine import edilerek kullanılır.
// Yeni alan adı, alt alan adı veya ücretli hizmet GEREKTİRMEZ.
// ============================================================================

const SESSION_COOKIE = "rf_proj_session";
const SESSION_TTL_DAYS = 14;

function jsonResp(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extraHeaders }
  });
}

function bufToHex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBuf(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
  return bytes;
}

async function hashPassword(password, saltHex) {
  const enc = new TextEncoder();
  const keyMat = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: hexToBuf(saltHex), iterations: 100000, hash: "SHA-256" },
    keyMat,
    256
  );
  return bufToHex(bits);
}

async function sha256Hex(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return bufToHex(buf);
}

function readCookie(request, name) {
  const raw = request.headers.get("cookie") || "";
  for (const part of raw.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

export async function getSessionUser(request, env) {
  const token = readCookie(request, SESSION_COOKIE) ||
    (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!token || !env.ROTALI_DB) return null;
  const tokenHash = await sha256Hex(token);
  const row = await env.ROTALI_DB.prepare(
    `SELECT u.id, u.username, u.display_name, u.role, u.is_active, s.expires_at
     FROM project_sessions s
     JOIN project_users u ON u.id = s.user_id
     WHERE s.token_hash = ? LIMIT 1`
  ).bind(tokenHash).first();
  if (!row || !row.is_active) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) return null;
  return { id: row.id, username: row.username, displayName: row.display_name, role: row.role };
}

export async function handleProjectRoutes(request, env, url, verifyAdminFn) {
  const p = url.pathname;
  const method = request.method.toUpperCase();

  // 1) POST /api/projeler/login
  if (p === "/api/projeler/login" && method === "POST") {
    const body = await request.json().catch(() => ({}));
    const rawUser = String(body.username || "").trim().toLowerCase();
    const username = rawUser || "projem1";
    const password = String(body.password || "");
    const projectId = String(body.projectId || "projem-1").trim();
    if (!password) return jsonResp({ ok: false, error: "Lütfen şifreyi girin." }, 400);

    const user = await env.ROTALI_DB.prepare(
      `SELECT id, username, display_name, password_hash, password_salt, role, is_active
       FROM project_users WHERE lower(username) = ? LIMIT 1`
    ).bind(username).first();

    if (!user || !user.is_active) {
      return jsonResp({ ok: false, error: "Şifre hatalı veya hesap aktif değil." }, 401);
    }

    const check = await hashPassword(password, user.password_salt);
    if (check !== user.password_hash) {
      return jsonResp({ ok: false, error: "Şifre hatalı. Lütfen tekrar deneyin." }, 401);
    }

    if (user.role !== "admin") {
      const perm = await env.ROTALI_DB.prepare(
        `SELECT 1 FROM project_permissions WHERE user_id = ? AND project_id = ? LIMIT 1`
      ).bind(user.id, projectId).first();
      if (!perm) return jsonResp({ ok: false, error: "Bu proje için erişim yetkiniz bulunmuyor." }, 403);
    }

    const rawBytes = new Uint8Array(32);
    crypto.getRandomValues(rawBytes);
    const token = bufToHex(rawBytes);
    const tokenHash = await sha256Hex(token);
    const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 86400_000).toISOString();

    await env.ROTALI_DB.prepare(
      `INSERT INTO project_sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)`
    ).bind(tokenHash, user.id, expiresAt, new Date().toISOString()).run();

    const cookie = `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_TTL_DAYS * 86400}`;
    return jsonResp(
      { ok: true, user: { id: user.id, username: user.username, displayName: user.display_name, role: user.role }, redirect: `/projeler/${projectId}/` },
      200,
      { "Set-Cookie": cookie }
    );
  }

  // 2) POST /api/projeler/logout
  if (p === "/api/projeler/logout" && method === "POST") {
    const token = readCookie(request, SESSION_COOKIE);
    if (token && env.ROTALI_DB) {
      await env.ROTALI_DB.prepare(`DELETE FROM project_sessions WHERE token_hash = ?`).bind(await sha256Hex(token)).run();
    }
    return jsonResp({ ok: true }, 200, { "Set-Cookie": `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` });
  }

  // 3) GET /api/projeler/session
  if (p === "/api/projeler/session" && method === "GET") {
    const user = await getSessionUser(request, env);
    if (!user) return jsonResp({ ok: false, user: null }, 401);
    const perms = await env.ROTALI_DB.prepare(`SELECT project_id FROM project_permissions WHERE user_id = ?`).bind(user.id).all();
    return jsonResp({ ok: true, user, projects: (perms.results || []).map((r) => r.project_id) });
  }

  // 4) GET / POST /api/projeler/:projectId/progress (Otomatik bulut kayıt)
  const progMatch = p.match(/^\/api\/projeler\/(projem-\d+)\/progress$/);
  if (progMatch) {
    const projectId = progMatch[1];
    const user = await getSessionUser(request, env);
    if (!user) return jsonResp({ ok: false, error: "Oturum gerekli." }, 401);

    if (method === "GET") {
      const row = await env.ROTALI_DB.prepare(
        `SELECT payload_json, updated_at FROM project_progress WHERE user_id = ? AND project_id = ? LIMIT 1`
      ).bind(user.id, projectId).first();
      return jsonResp({ ok: true, data: row ? JSON.parse(row.payload_json) : null, updatedAt: row?.updated_at || null });
    }

    if (method === "POST") {
      const body = await request.json().catch(() => ({}));
      const serialized = JSON.stringify(body.data || {});
      if (serialized.length > 250_000) return jsonResp({ ok: false, error: "Kayıt boyutu sınırı aşıldı." }, 413);
      const now = new Date().toISOString();
      await env.ROTALI_DB.prepare(
        `INSERT INTO project_progress (user_id, project_id, payload_json, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(user_id, project_id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at`
      ).bind(user.id, projectId, serialized, now).run();
      return jsonResp({ ok: true, savedAt: now });
    }
  }

  // 5) ADMIN: Öğrenci hesapları, şifre, yetki ve çalışma görüntüleme
  if (p.startsWith("/api/projeler/admin/")) {
    const auth = await verifyAdminFn(request, env);
    if (!auth || !auth.ok) return jsonResp({ ok: false, error: auth?.error || "Yetkisiz." }, auth?.status || 401);

    if (p === "/api/projeler/admin/users" && method === "GET") {
      const users = await env.ROTALI_DB.prepare(
        `SELECT id, username, display_name, role, is_active, created_at, updated_at FROM project_users ORDER BY created_at DESC`
      ).all();
      const perms = await env.ROTALI_DB.prepare(`SELECT user_id, project_id FROM project_permissions`).all();
      return jsonResp({ ok: true, users: users.results || [], permissions: perms.results || [] });
    }

    if (p === "/api/projeler/admin/users" && method === "POST") {
      const b = await request.json().catch(() => ({}));
      const username = String(b.username || "").trim().toLowerCase();
      const displayName = String(b.displayName || username).trim();
      const password = String(b.password || "");
      const isActive = b.isActive === false ? 0 : 1;
      const now = new Date().toISOString();
      if (!username || username.length < 3) return jsonResp({ ok: false, error: "Geçerli bir kullanıcı adı girin (en az 3 karakter)." }, 400);

      const existing = await env.ROTALI_DB.prepare(`SELECT id FROM project_users WHERE lower(username) = ?`).bind(username).first();
      if (existing) {
        if (password) {
          const salt = bufToHex(crypto.getRandomValues(new Uint8Array(16)));
          const hash = await hashPassword(password, salt);
          await env.ROTALI_DB.prepare(
            `UPDATE project_users SET display_name = ?, password_hash = ?, password_salt = ?, is_active = ?, updated_at = ? WHERE id = ?`
          ).bind(displayName, hash, salt, isActive, now, existing.id).run();
        } else {
          await env.ROTALI_DB.prepare(
            `UPDATE project_users SET display_name = ?, is_active = ?, updated_at = ? WHERE id = ?`
          ).bind(displayName, isActive, now, existing.id).run();
        }
        return jsonResp({ ok: true, id: existing.id, updated: true });
      }

      if (password.length < 6) return jsonResp({ ok: false, error: "Şifre en az 6 karakter olmalıdır." }, 400);
      const id = `stu_${crypto.randomUUID().slice(0, 12)}`;
      const salt = bufToHex(crypto.getRandomValues(new Uint8Array(16)));
      const hash = await hashPassword(password, salt);
      await env.ROTALI_DB.prepare(
        `INSERT INTO project_users (id, username, display_name, password_hash, password_salt, role, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'student', ?, ?, ?)`
      ).bind(id, username, displayName, hash, salt, isActive, now, now).run();
      await env.ROTALI_DB.prepare(
        `INSERT OR IGNORE INTO project_permissions (user_id, project_id, granted_at, granted_by) VALUES (?, ?, ?, 'admin')`
      ).bind(id, b.projectId || "projem-1", now).run();
      return jsonResp({ ok: true, id, created: true });
    }

    if (p === "/api/projeler/admin/progress" && method === "GET") {
      const pid = url.searchParams.get("projectId") || "projem-1";
      const rows = await env.ROTALI_DB.prepare(
        `SELECT u.username, u.display_name, p.payload_json, p.updated_at
         FROM project_progress p JOIN project_users u ON u.id = p.user_id
         WHERE p.project_id = ? ORDER BY p.updated_at DESC`
      ).bind(pid).all();
      return jsonResp({ ok: true, items: rows.results || [] });
    }
  }

  return null;
}
