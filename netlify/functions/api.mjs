import { createRequire } from "module";
import path from "path";

const require = createRequire(import.meta.url);

// Explicit allowlist of the 9 active API routes (prevents path traversal & keeps bundling clean)
const ROUTE_LOADERS = {
  "sync": () => require("../../api/sync.js"),
  "tubitak-auth": () => require("../../api/tubitak-auth.js"),
  "tubitak-records": () => require("../../api/tubitak-records.js"),
  "curriculum": () => require("../../api/curriculum.js"),
  "celestial-assets": () => require("../../api/celestial-assets.js"),
  "generate-questions": () => require("../../api/generate-questions.js"),
  "publish-test": () => require("../../api/publish-test.js"),
  "save-materials": () => require("../../api/save-materials.js"),
  "test-viewer": () => require("../../api/test-viewer.js")
};

export default async (request, context) => {
  const url = new URL(request.url);
  const rawRoute = (context && context.params && context.params.route)
    ? String(context.params.route)
    : url.pathname.replace(/^\/api\//, "").replace(/\/.*$/, "");
  const routeKey = rawRoute.replace(/\.js$/i, "");

  const loader = ROUTE_LOADERS[routeKey];
  if (!loader) {
    return Response.json({ ok: false, error: `Unknown API route: ${routeKey}` }, { status: 404 });
  }

  // Build query object matching Vercel/Express req.query
  const query = {};
  for (const [k, v] of url.searchParams.entries()) {
    if (Object.prototype.hasOwnProperty.call(query, k)) {
      query[k] = Array.isArray(query[k]) ? [...query[k], v] : [query[k], v];
    } else {
      query[k] = v;
    }
  }

  // Build headers object (lowercase keys like Node http.IncomingMessage)
  const headers = {};
  request.headers.forEach((val, key) => {
    headers[key.toLowerCase()] = val;
  });

  // Parse request body if present
  let body = undefined;
  const method = (request.method || "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    const contentType = (headers["content-type"] || "").toLowerCase();
    const rawText = await request.text();
    if (rawText) {
      if (contentType.includes("application/json")) {
        try { body = JSON.parse(rawText); } catch { body = rawText; }
      } else {
        try { body = JSON.parse(rawText); } catch { body = rawText; }
      }
    }
  }

  const fakeReq = {
    method,
    url: url.pathname + url.search,
    headers,
    query,
    body
  };

  let statusCode = 200;
  const respHeaders = new Headers();
  let settled = false;
  let finalBody = null;

  const responsePromise = new Promise((resolve) => {
    const finish = (payload) => {
      if (settled) return;
      settled = true;
      finalBody = payload;
      resolve();
    };

    const fakeRes = {
      statusCode: 200,
      setHeader(k, v) {
        if (Array.isArray(v)) {
          respHeaders.delete(k);
          v.forEach((val) => respHeaders.append(k, String(val)));
        } else if (v !== undefined) {
          respHeaders.set(k, String(v));
        }
        return this;
      },
      getHeader(k) { return respHeaders.get(k); },
      removeHeader(k) { respHeaders.delete(k); },
      status(code) {
        statusCode = Number(code) || 200;
        this.statusCode = statusCode;
        return this;
      },
      writeHead(code, hdrs) {
        statusCode = Number(code) || 200;
        this.statusCode = statusCode;
        if (hdrs && typeof hdrs === "object") {
          for (const [k, v] of Object.entries(hdrs)) this.setHeader(k, v);
        }
        return this;
      },
      json(obj) {
        if (!respHeaders.has("content-type")) {
          respHeaders.set("content-type", "application/json; charset=utf-8");
        }
        finish(JSON.stringify(obj));
        return this;
      },
      send(data) {
        if (Buffer.isBuffer(data) || data instanceof Uint8Array) {
          finish(data);
        } else if (typeof data === "object" && data !== null) {
          if (!respHeaders.has("content-type")) {
            respHeaders.set("content-type", "application/json; charset=utf-8");
          }
          finish(JSON.stringify(data));
        } else {
          finish(data === undefined ? "" : String(data));
        }
        return this;
      },
      end(data) {
        finish(data === undefined ? "" : data);
        return this;
      }
    };

    try {
      const mod = loader();
      const handler = typeof mod === "function" ? mod : (mod && typeof mod.default === "function" ? mod.default : null);
      if (!handler) {
        statusCode = 500;
        finish(JSON.stringify({ ok: false, error: `Invalid handler for ${routeKey}` }));
        return;
      }
      Promise.resolve(handler(fakeReq, fakeRes))
        .then(() => { if (!settled) finish(""); })
        .catch((err) => {
          statusCode = 500;
          respHeaders.set("content-type", "application/json; charset=utf-8");
          finish(JSON.stringify({ ok: false, error: err && err.message ? err.message : "Server error" }));
        });
    } catch (err) {
      statusCode = 500;
      respHeaders.set("content-type", "application/json; charset=utf-8");
      finish(JSON.stringify({ ok: false, error: err && err.message ? err.message : "Handler load error" }));
    }
  });

  await responsePromise;
  return new Response(finalBody, { status: statusCode, headers: respHeaders });
};

export const config = {
  path: "/api/:route"
};
