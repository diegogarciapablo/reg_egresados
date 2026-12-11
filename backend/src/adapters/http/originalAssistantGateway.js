import express from "express";
import http from "node:http";
import { createHash } from "node:crypto";
import { assistantRoutes } from "./routes/assistantRoutes.js";
import { createAssistantWeb } from "./routes/assistantWebContext.js";

const sessionNames = ["session", "session.sig"];
const hopHeaders = ["connection", "proxy-connection", "keep-alive", "transfer-encoding", "upgrade",
  "te", "trailer", "proxy-authenticate", "proxy-authorization"];
export const originalLocalOrigin = "http://127.0.0.1:8081";

export function originalSessionCookie(header = "") {
  const parts = new Map();
  for (const item of header.split(";")) {
    const separator = item.indexOf("=");
    if (separator < 0) continue;
    const name = item.slice(0, separator).trim();
    if (!sessionNames.includes(name)) continue;
    const value = item.slice(separator + 1).trim();
    if (parts.has(name) || !/^[^\s,;]+$/.test(value)) return "";
    parts.set(name, value);
  }
  return sessionNames.every(name => parts.has(name))
    ? sessionNames.map(name => name + "=" + parts.get(name)).join("; ") : "";
}

export function originalLocalRequest(req, origin = originalLocalOrigin) {
  const allowed = new URL(origin);
  return req.headers.host === allowed.host
    && (!req.headers.origin || req.headers.origin === allowed.origin)
    && req.headers["sec-fetch-site"] !== "cross-site"
    && !Object.keys(req.headers).some(key => key === "forwarded" || key === "x-real-ip" || key.startsWith("x-forwarded-"))
    && req.url.startsWith("/") && !req.url.startsWith("//") && !req.url.includes("\\");
}

export async function readOriginalPrincipal(upstream, cookie, request = fetch) {
  const signed = originalSessionCookie(cookie);
  if (!signed) return null;
  const response = await request(new URL("/api/auth/me", upstream), {
    headers: { cookie: signed }, redirect: "error", signal: AbortSignal.timeout(4000),
  });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error("Autenticación local no disponible.");
  const { user } = await response.json();
  if (!user?.isActive || typeof user.id !== "string" || !/^[0-9a-f-]{36}$/i.test(user.id)) return null;
  if (user.role !== undefined && !["admin", "graduate"].includes(user.role)) return null;
  // Red Alumni solo devuelve role en /auth/me para un administrador activo.
  return {
    user: { id: user.id, role: user.role === "admin" ? "admin" : "graduate" },
    session: { userId: user.id, assistantNonce: createHash("sha256").update(signed).digest("hex") },
  };
}

function cleanHeaders(headers) {
  const connectionValues = (headers.connection ?? "").split(",").map(item => item.trim().toLowerCase());
  const forbidden = new Set([...hopHeaders, ...connectionValues]);
  return Object.fromEntries(Object.entries(headers).filter(([name]) => !forbidden.has(name)));
}

function forward(req, res, target, { assistant = false } = {}) {
  const headers = cleanHeaders(req.headers);
  const cookie = originalSessionCookie(headers.cookie);
  if (cookie) headers.cookie = cookie;
  else delete headers.cookie;
  if (!assistant) delete headers["x-alumni-context"];
  const upstream = http.request({
    hostname: target.hostname, port: target.port || 80, path: req.url, method: req.method, headers,
    timeout: 135000,
  }, response => {
    res.writeHead(response.statusCode, cleanHeaders(response.headers));
    response.on("error", () => res.destroy());
    response.pipe(res);
  });
  upstream.on("timeout", () => upstream.destroy());
  upstream.on("error", () => {
    if (!res.headersSent) res.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("El servicio local no está disponible.");
  });
  res.on("close", () => { if (!res.writableEnded) upstream.destroy(); });
  req.on("error", () => upstream.destroy());
  req.pipe(upstream);
}

function listen(server, port, host) {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      server.off("error", reject);
      resolve();
    });
  });
}

export async function startOriginalAssistantGateway({ runtime, upstream, port = 8081, bind = "0.0.0.0" }) {
  const app = express();
  app.disable("x-powered-by");
  app.use("/api/asistente", async (req, res, next) => {
    try {
      const auth = await readOriginalPrincipal(upstream, req.get("cookie"));
      if (auth) {
        req.user = auth.user;
        req.session = auth.session;
      }
      next();
    } catch {
      res.status(503).json({ error: "No se pudo verificar la sesión original." });
    }
  }, assistantRoutes(runtime, createAssistantWeb({ upstreamSession: true }), async (id, req) => {
    if (!req) return null;
    const auth = await readOriginalPrincipal(upstream, req.get("cookie"));
    return auth?.user.id === id ? { ...auth.user, isActive: true } : null;
  }));
  app.use((req, res) => res.status(404).json({ error: "Ruta no encontrada." }));

  const internal = http.createServer(app);
  await listen(internal, 0, "127.0.0.1");
  const assistantTarget = new URL("http://127.0.0.1:" + internal.address().port);
  const gateway = http.createServer((req, res) => {
    if (!originalLocalRequest(req)) {
      res.writeHead(404).end();
      return;
    }
    const assistant = /^\/api\/asistente(?:\/|\?|$)/.test(req.url);
    forward(req, res, assistant ? assistantTarget : upstream, { assistant });
  });
  try {
    await listen(gateway, port, bind);
  } catch (error) {
    internal.close();
    throw error;
  }
  return { port: gateway.address().port, close: () => { gateway.close(); internal.close(); } };
}
