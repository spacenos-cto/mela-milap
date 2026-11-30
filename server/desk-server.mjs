// Mela Milap desk server (Link A). Runs on the Khoya-Paya desk laptop. No internet needed, no npm packages.
// - Serves the app to the laptop (http://localhost:8080/desk.html, a secure context, so Chrome's Gemini Nano works)
//   and to volunteer phones on the same Wi-Fi/hotspot (http://<laptop-ip>:8080/).
// - Relays a phone's report to the desk tab (Server-Sent Events) and the desk tab's answer back to the phone.
//   The server never runs AI and never stores reports; the desk tab does both.
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { networkInterfaces } from "node:os";
import { join, normalize, extname } from "node:path";
import { fileURLToPath } from "node:url";

const portArg = process.argv.find((a) => a.startsWith("--port="));
const PORT = Number(portArg ? portArg.split("=")[1] : process.env.PORT || 8080);
const ROOT = fileURLToPath(new URL("../app/", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const MAX_BODY = 16 * 1024;      // a report is a few hundred characters
const ASK_TIMEOUT_MS = 60000;    // Nano answers in 1-2 s; queue behind other phones allowed
const PER_PHONE_PER_MIN = 20;    // rate limit per phone IP

let deskStream = null;           // the one desk tab listening
let lending = false;             // desk's "Lend my Nano" switch
const pending = new Map();       // id -> {res, timer}
const hits = new Map();          // ip -> [timestamps]

const lanIPs = () => Object.values(networkInterfaces()).flat()
  .filter((i) => i && i.family === "IPv4" && !i.internal).map((i) => i.address);

function send(res, code, body, type = "application/json; charset=utf-8") {
  res.writeHead(code, { "Content-Type": type, "Cache-Control": "no-cache" });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

async function readBody(req) {
  let size = 0; const chunks = [];
  for await (const c of req) { size += c.length; if (size > MAX_BODY) throw new Error("too big"); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

function rateOk(ip) {
  const now = Date.now(); const list = (hits.get(ip) || []).filter((t) => now - t < 60000);
  list.push(now); hits.set(ip, list); return list.length <= PER_PHONE_PER_MIN;
}

const isLocal = (req) => ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress);

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const ip = req.socket.remoteAddress;
  try {
    // ---- API ----
    if (url.pathname === "/api/info") return send(res, 200, { lending, deskOnline: !!deskStream, ips: lanIPs(), port: PORT });

    if (url.pathname === "/api/desk/stream") {             // only the laptop itself may be the desk
      if (!isLocal(req)) return send(res, 403, { error: "desk must run on this laptop" });
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
      res.write(": hello\n\n");
      deskStream = res;
      const ping = setInterval(() => res.write(": ping\n\n"), 15000);
      req.on("close", () => { clearInterval(ping); if (deskStream === res) { deskStream = null; lending = false; } });
      return;
    }
    if (url.pathname === "/api/desk/lending" && req.method === "POST") {
      if (!isLocal(req)) return send(res, 403, { error: "only the desk" });
      lending = !!(await readBody(req)).on; return send(res, 200, { lending });
    }
    if (url.pathname === "/api/desk/answer" && req.method === "POST") {
      if (!isLocal(req)) return send(res, 403, { error: "only the desk" });
      const { id, result, error } = await readBody(req);
      const p = pending.get(id); if (!p) return send(res, 404, { error: "no such request" });
      clearTimeout(p.timer); pending.delete(id);
      send(p.res, error ? 502 : 200, error ? { error } : result);
      return send(res, 200, { ok: true });
    }
    if (url.pathname === "/api/ask" && req.method === "POST") {   // a phone borrows the desk's Nano
      if (!deskStream || !lending) return send(res, 503, { error: "desk is not lending right now" });
      if (!rateOk(ip)) return send(res, 429, { error: "too many requests from this phone" });
      const body = await readBody(req);
      const text = String(body.text || "").slice(0, 2000), kind = body.kind === "found" ? "found" : "lost";
      if (!text.trim()) return send(res, 400, { error: "empty report" });
      const id = Math.random().toString(36).slice(2, 10);
      const timer = setTimeout(() => { pending.delete(id); send(res, 504, { error: "desk took too long" }); }, ASK_TIMEOUT_MS);
      pending.set(id, { res, timer });
      const hops = Array.isArray(body.hops) ? body.hops.slice(0, 8).map((h) => String(h).slice(0, 16)) : [];
      const packetId = body.packetId ? String(body.packetId).slice(0, 20) : undefined;
      // Structured fields come from a wristband scan or a phone's own Nano; keep only plain values.
      const fields = body.fields && typeof body.fields === "object" ? JSON.parse(JSON.stringify(body.fields, (k, v) => (typeof v === "string" ? v.slice(0, 80) : v))) : undefined;
      const bandId = body.bandId ? String(body.bandId).slice(0, 12) : undefined;
      const source = body.source === "band" ? "band" : undefined;
      deskStream.write(`data: ${JSON.stringify({ id, kind, text, hops, packetId, fields, bandId, source, volunteer: String(body.volunteer || "").slice(0, 40), from: ip, link: "desk-server" })}\n\n`);
      return;
    }

    // ---- static files ----
    let path = decodeURIComponent(url.pathname);
    if (path === "/") path = "/index.html";
    const file = normalize(join(ROOT, path));
    if (!file.startsWith(normalize(ROOT))) return send(res, 403, "no");
    const st = await stat(file).catch(() => null);
    if (!st || !st.isFile()) return send(res, 404, "not found", "text/plain");
    return send(res, 200, await readFile(file), TYPES[extname(file)] || "application/octet-stream");
  } catch (e) {
    return send(res, 400, { error: String(e.message || e) });
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`\nMela Milap desk server on port ${PORT}`);
  console.log(`  Desk (this laptop, Chrome with Gemini Nano):  http://localhost:${PORT}/desk.html`);
  for (const a of lanIPs()) console.log(`  Volunteer phones on the same Wi-Fi/hotspot:     http://${a}:${PORT}/`);
  console.log(`  If phones can't connect: allow Node.js through Windows Firewall on Private networks.\n`);
});
