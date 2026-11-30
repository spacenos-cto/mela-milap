// Volunteer phone. Three steps: what happened -> write it -> result. Plus: scan a pilgrim's beacon, carry it, forward it.
// Router per report: own Nano -> borrowed desk Nano -> cloud -> keep on the phone (queue) until a desk or internet is back.
import { extractOnDevice, extractInCloud, nanoStatus } from "./ai.js";
import { rulesExtract } from "./core/rules-extract.js";
import { normalizeFields } from "./core/fields.js";
import { candidates, DEFAULT_CONFIG } from "./core/matcher.js";
import { joinLender } from "./link-rtc.js";
import { decodeBeacon, beaconUrl, encodeReply, callSign, startScanner, KINDS } from "./beacon.js";
import { Radar } from "./radar.js";
import { decodeBand, bandToRaw, bandText } from "./band.js";
import { icon, hydrateIcons } from "./icons.js";
import { $, esc, whereNote, checklist, fieldsFromText, matchCard, resultTitle, hopsHtml, qrImg } from "./ui.js";

hydrateIcons();
const ME = callSign("V");
$("#me").textContent = ME;
const radar = new Radar($("#radar"), { rings: 2, labels: false, speed: 0 });

const HKEY = "melaMilap.phoneHistory.v1", QKEY = "melaMilap.phoneQueue.v1", CKEY = "melaMilap.carry.v1";
const read = (k) => JSON.parse(localStorage.getItem(k) || "[]");
const sent = () => read(HKEY), queue = () => read(QKEY), carried = () => read(CKEY);
const setQueue = (q) => { localStorage.setItem(QKEY, JSON.stringify(q)); renderQueue(); };
const setCarried = (c) => { localStorage.setItem(CKEY, JSON.stringify(c)); renderCarry(); };
const addHistory = (h) => { localStorage.setItem(HKEY, JSON.stringify([h, ...sent()].slice(0, 50))); renderHistory(); };

let nano = "checking";
let link = null;               // {type: "relay", lending} | {type: "webrtc", conn}
let kind = "found";

// ---------- connection light ----------
function deskUp() { return !!link && (link.type === "relay" ? link.lending : link.conn.isOpen()); }
function renderStatus() {
  const p = $("#conn");
  const [cls, t] = deskUp() ? ["ok", "Desk linked"] : link ? ["warn", "Desk paused"] : nano === "available" ? ["ok", "On-device AI"]
    : navigator.onLine ? ["ok", "Internet"] : ["warn", "Offline"];
  p.className = `led ${cls}`; p.textContent = t;
  radar.speed = deskUp() ? 1.6 : 0;
}
addEventListener("online", () => { renderStatus(); drainQueue(); });
addEventListener("offline", renderStatus);
nanoStatus().then((s) => { nano = s; renderStatus(); });

// ---------- links to a desk ----------
async function tryRelay() {           // Link A: this page was served by the desk laptop itself
  if (link?.type === "webrtc" || /offer=/.test(location.hash)) return;
  try {
    const info = await (await fetch("/api/info", { cache: "no-store" })).json();
    if (typeof info.lending !== "boolean") return;
    const was = deskUp();
    link = { type: "relay", lending: info.lending && info.deskOnline };
    if (!was && deskUp()) { drainQueue(); forwardAll(); }
  } catch { /* not opened from a desk */ }
  renderStatus();
}
setInterval(tryRelay, 5000);

async function tryOffer() {           // Link B: opened from the desk's pairing code (…#offer=CODE)
  const m = location.hash.match(/offer=([A-Za-z0-9_-]+)/); if (!m) return;
  try {
    const conn = await joinLender(m[1], () => renderStatus());
    link = { type: "webrtc", conn };
    $("#pairStep").classList.remove("hidden");
    $("#answerQr").innerHTML = qrImg("MMA1:" + conn.answerCode, "lg");
    $("#answerCode").textContent = conn.answerCode;
    $("#copyAnswer").onclick = () => { navigator.clipboard?.writeText(conn.answerCode); $("#copyAnswer").textContent = "Copied"; };
    conn.ready.then(() => { $("#pairStep").classList.add("hidden"); window.history.replaceState(null, "", location.pathname); renderStatus(); drainQueue(); forwardAll(); });
  } catch (e) { $("#pairStep").classList.remove("hidden"); $("#pairStep").innerHTML = `<div class="h2">Couldn't pair</div><p class="muted">Ask the desk for a new code. (${esc(e.message)})</p>`; }
  renderStatus();
}

async function askDesk(payload) {
  if (link.type === "relay") {
    const r = await fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const body = await r.json();
    if (!r.ok) throw new Error(body.error || r.status);
    return body;
  }
  return link.conn.ask(payload);
}

// ---------- the router ----------
async function route(kind, text) {
  const t0 = performance.now();
  let own = null;
  if (nano === "available") { try { own = await extractOnDevice(text, kind); } catch (e) { console.warn("own Nano failed", e); } }
  if (deskUp()) {
    try {
      const res = await askDesk({ kind, text, fields: own ? own.fields : undefined, hops: [ME] });
      return { ...res, where: own ? "phone" : res.where, ms: own ? own.ms : res.ms, total: Math.round(performance.now() - t0) };
    } catch (e) { console.warn("desk failed", e); }
  }
  if (navigator.onLine) {
    try {
      const r = own || await extractInCloud(text, kind);
      const report = { id: `P-${Date.now().toString(36).toUpperCase()}`, kind, text, fields: r.fields, where: own ? "phone" : "cloud", ms: r.ms, at: Date.now(), desk: "volunteer phone", reunited: false };
      let matches = [];
      try {
        const { pushReports, pullReports } = await import("./sync.js");
        await pushReports([report], "volunteer phone");
        matches = candidates(report, await pullReports(), DEFAULT_CONFIG).slice(0, 3);
      } catch (e) { console.warn("sync failed", e); }
      return { ...report, matches, total: Math.round(performance.now() - t0) };
    } catch (e) { console.warn("cloud failed", e); }
  }
  const fields = own ? own.fields : normalizeFields(rulesExtract(text), kind);
  return { id: "(waiting)", fields, where: own ? "phone" : "code", ms: own?.ms ?? null, matches: [], queued: true };
}

let draining = false;
async function drainQueue() {
  if (draining || !(deskUp() || navigator.onLine)) return;
  draining = true;
  try {
    for (const item of queue()) {
      const res = await route(item.kind, item.text);
      if (res.queued) break;
      setQueue(queue().filter((q) => q.at !== item.at));
      addHistory({ ...res, kind: item.kind, text: item.text, at: Date.now(), late: true });
    }
  } finally { draining = false; }
}

// ---------- steps ----------
const PROMPTS = {
  found: ["What do they tell you?", "e.g. old lady, about 70, green saree, from Gonda, asking for her son Ramesh"],
  lost: ["Who is missing?", "e.g. My mother Sita, 72, from Gonda. Green saree, white shawl. I am her son Ramesh."],
};
function go(step) {
  stopBeaconCam?.(); stopBeaconCam = null;
  $("#carryStep").classList.add("hidden");
  ["#step1", "#step2", "#step3"].forEach((s, i) => $(s).classList.toggle("hidden", i + 1 !== step));
  scrollTo({ top: 0, behavior: "smooth" });
}
document.querySelectorAll(".choice[data-kind]").forEach((b) => (b.onclick = () => {
  kind = b.dataset.kind;
  $("#prompt").textContent = PROMPTS[kind][0]; $("#text").placeholder = PROMPTS[kind][1];
  liveCheck(); go(2); $("#text").focus();
}));
$("#back").onclick = () => go(1);
$("#again").onclick = () => { $("#text").value = ""; go(1); };
function liveCheck() { $("#liveCheck").innerHTML = checklist(fieldsFromText($("#text").value, kind), true); }
$("#text").addEventListener("input", liveCheck);

function resultHtml(res) {
  if (res.queued) return resultTitle("info", "Saved on your phone", "No desk and no internet. It sends by itself as soon as either is back.") + checklist(res.fields);
  if (res.matches?.length) return resultTitle(res.matches[0].level === "strong" ? "ok" : "warn", res.matches[0].level === "strong" ? "We may have found them" : "Someone similar was reported", "Take the person to the desk shown below.")
    + res.matches.map((m) => matchCard(m)).join("") + `<div>${whereNote(res.where, res.ms)}</div>`;
  return resultTitle("info", "Sent. No match yet.", "The desk checks it against every new report. Stay with the person or bring them to the desk.")
    + checklist(res.fields) + `<div>${whereNote(res.where, res.ms)}</div>`;
}
$("#send").onclick = async () => {
  const text = $("#text").value.trim();
  if (!text) { $("#text").focus(); return; }
  const btn = $("#send"); btn.disabled = true; btn.innerHTML = `${icon("radar", 18)}${deskUp() ? "Asking the desk…" : "Reading…"}`;
  try {
    const res = await route(kind, text);
    if (res.queued) setQueue([...queue(), { kind, text, at: Date.now() }]);
    else addHistory({ ...res, kind, text, at: Date.now() });
    $("#result").innerHTML = resultHtml(res); go(3);
  } catch (e) { $("#result").innerHTML = resultTitle("warn", "Something went wrong", esc(e.message)); go(3); }
  finally { btn.disabled = false; btn.innerHTML = `${icon("search", 18)}Find a match`; renderStatus(); }
};
$("#sample").onclick = async () => {
  const all = (await (await fetch("data/reports.json")).json()).reports.filter((r) => r.kind === kind);
  $("#text").value = all[Math.floor(Math.random() * all.length)].text; liveCheck();
};
const SR = self.SpeechRecognition || self.webkitSpeechRecognition;
if (!SR) $("#mic").classList.add("hidden");
else $("#mic").onclick = () => {
  const r = new SR(); r.lang = "hi-IN"; r.interimResults = false;
  $("#mic").classList.add("btn-signal");
  r.onresult = (e) => { $("#text").value = ($("#text").value + " " + e.results[0][0].transcript).trim(); liveCheck(); };
  r.onerror = (e) => alert(e.error === "network" ? "Speaking needs internet on this phone. Please type instead." : "Microphone: " + e.error);
  r.onend = () => $("#mic").classList.remove("btn-signal");
  r.start();
};

// ---------- beacons: carry a pilgrim's report to the desk ----------
let stopBeaconCam = null;
function openCarry(title) {
  ["#step1", "#step2", "#step3"].forEach((x) => $(x).classList.add("hidden"));
  $("#carryStep").classList.remove("hidden"); $("#carryResult").innerHTML = ""; $("#carryTitle").textContent = title;
  scrollTo({ top: 0, behavior: "smooth" });
}
$("#carryClose").onclick = () => go(1);

$("#scanBeacon").onclick = async () => {
  openCarry("Scan the beacon"); $("#scanArea").classList.remove("hidden");
  if (!isSecureContext) {   // camera needs HTTPS: use the phone's own camera app instead; the code is a link back to this page
    $("#camWrap").classList.add("hidden");
    $("#scanHint").innerHTML = "Open your phone's <b>camera app</b> and point it at their code, then tap the link. The beacon opens here.";
    return;
  }
  $("#camWrap").classList.remove("hidden");
  try {
    stopBeaconCam = await startScanner($("#beaconCam"), async (text) => {
      const b = await decodeBeacon(text).catch(() => null) || await fromBand(text);
      if (!b) return false;
      stopBeaconCam?.(); stopBeaconCam = null; receive(b); return true;
    });
  } catch (e) { $("#camWrap").classList.add("hidden"); $("#scanHint").textContent = `Camera not available (${e.message}). Use the phone's camera app instead.`; }
};

// A wristband becomes a carried packet: the person standing in front of you is the one who is lost.
async function fromBand(text) {
  const band = await decodeBand(text).catch(() => null); if (!band) return null;
  return { id: `found-${band.id}`, k: "found", t: bandText(band, "found"), at: Date.now(), h: [], band };
}
async function receive(b) {
  openCarry(b.band ? `Wristband ${b.band.id}` : `Beacon ${b.id}`); $("#scanArea").classList.add("hidden");
  const list = carried();
  let item = list.find((x) => x.id === b.id);
  if (!item) { item = { ...b, h: [...(b.h || []), ME], got: Date.now(), state: "carrying" }; setCarried([item, ...list]); }
  if (navigator.vibrate) navigator.vibrate(60);
  await forward(item);
  renderCarryResult(item.id);
}

async function forward(item) {
  if (!deskUp() || item.state === "atDesk") return item.state === "atDesk";
  try {
    const res = await askDesk({ kind: KINDS[item.k] || "found", text: item.t, hops: item.h, packetId: item.id,
      ...(item.band ? { fields: bandToRaw(item.band), bandId: item.band.id, source: "band" } : {}) });
    setCarried(carried().map((x) => x.id === item.id ? { ...x, state: "atDesk", desk: res.desk,
      match: res.matches?.[0] ? { level: res.matches[0].level, desk: res.matches[0].report.desk, text: res.matches[0].report.text, reasons: res.matches[0].reasons } : null } : x));
    return true;
  } catch (e) { console.warn("forward failed", e); return false; }
}
async function forwardAll() { for (const it of carried().filter((x) => x.state !== "atDesk")) await forward(it); }
setInterval(() => { if (deskUp()) forwardAll(); }, 6000);

async function replyQr(item) {
  return qrImg(await encodeReply({ id: item.id, carried: true, by: ME, atDesk: item.state === "atDesk", desk: item.desk,
    match: item.match ? { level: item.match.level, desk: item.match.desk } : null }));
}
async function renderCarryResult(id) {
  const item = carried().find((x) => x.id === id); if (!item) return;
  const who = item.band ? `Wristband ${item.band.id}` : item.k === "self" ? "Person says they are lost" : item.k === "lost" ? "Someone lost a relative" : "Someone found a person alone";
  const head = item.match ? resultTitle(item.match.level === "strong" ? "ok" : "warn", item.match.level === "strong" ? "Likely match found" : "Possible match", `At the ${esc(item.match.desk)} desk. Take them there.`)
    : item.state === "atDesk" ? resultTitle("ok", "Delivered to the desk", item.band ? "The desk is announcing it so the family comes." : "No match yet. The desk keeps checking.")
    : resultTitle("info", "You're carrying it", "It goes to the desk by itself as soon as you're connected to one.");
  $("#carryResult").innerHTML = `${head}
    ${hopsHtml(item.h, item.state === "atDesk")}
    <div class="rcard ${item.k === "lost" ? "lost" : "found"}"><div class="rtag"><span class="k">${who}</span></div><div>${esc(item.t)}</div>${checklist(fieldsFromText(item.t, KINDS[item.k] || "found"))}</div>
    <div class="panel" style="justify-items:center; text-align:center; background:var(--parchment)">
      <span class="label signal">Reply for the person</span><div class="small muted">They scan this so their phone shows what happened</div>
      <div style="padding:10px 0">${await replyQr(item)}</div></div>`;
}

function renderCarry() {
  // Still-carrying first; delivered ones stay for a while so you can show the person their reply.
  const c = carried().sort((a, b) => (a.state === "atDesk") - (b.state === "atDesk") || b.got - a.got);
  const open = c.filter((x) => x.state !== "atDesk").length;
  $("#carryCard").classList.toggle("hidden", !c.length);
  $("#carryCount").textContent = open ? `${open} to deliver` : `${c.length} delivered`;
  $("#carryList").innerHTML = c.slice(0, 12).map((x) => {
    const at = x.state === "atDesk";
    const name = x.band ? `Wristband ${x.band.id}` : `Beacon ${x.id}`;
    const status = at ? (x.match ? (x.match.level === "strong" ? "At desk · likely match" : "At desk · possible match") : "Delivered") : "Carrying";
    return `<div class="rcard ${x.k === "lost" ? "lost" : "found"} ${at && !x.match ? "done" : ""}">
      <div class="rtag"><span>${esc(name)}</span><span>·</span><span class="k">${status}</span></div>
      <div>${esc(x.t)}</div>${hopsHtml(x.h, at)}
      <div class="row"><button class="btn btn-sm" data-show="${esc(x.id)}">${icon("qr", 14)}Show reply</button>${at ? "" : `<button class="btn btn-ghost btn-sm" data-pass="${esc(x.id)}">${icon("arrow", 14)}Hand to a volunteer</button>`}</div>
    </div>`;
  }).join("");
}
document.addEventListener("click", async (e) => {
  const t = e.target.closest("[data-show],[data-pass]"); if (!t) return;
  const item = carried().find((x) => x.id === (t.dataset.show || t.dataset.pass)); if (!item) return;
  if (t.dataset.show) { openCarry(item.band ? `Wristband ${item.band.id}` : `Beacon ${item.id}`); $("#scanArea").classList.add("hidden"); renderCarryResult(item.id); return; }
  openCarry("Hand it on"); $("#scanArea").classList.add("hidden");
  $("#carryResult").innerHTML = `<div class="panel" style="justify-items:center; text-align:center; background:var(--parchment)">
    <span class="label signal">Relay · ${esc(item.id)}</span><div class="small muted">The other volunteer taps "Scan someone's beacon"</div>
    <div class="beacon-stage" style="padding:28px 0 12px"><div class="waves"><span></span><span></span><span></span></div>${qrImg(await beaconUrl(item), "lg")}</div></div>`;
});

function renderHistory() {
  const h = sent(); $("#historyCount").textContent = h.length || "";
  $("#history").innerHTML = h.map((x) => `<div class="rcard ${x.kind}"><div class="rtag"><span class="k">${x.kind === "lost" ? "Family is looking" : "Found alone"}</span><span>·</span><span>${new Date(x.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span></div>
    <div>${esc(x.text)}</div><div class="small">${x.matches?.length ? `<b>${x.matches[0].level === "strong" ? "Likely match" : "Possible match"}</b> at ${esc(x.matches[0].report.desk)} desk` : `<span class="muted">No match yet</span>`}</div></div>`).join("")
    || `<div class="empty small">Nothing sent yet.</div>`;
}
function renderQueue() {
  const q = queue(); $("#queueCard").classList.toggle("hidden", !q.length); $("#queueCount").textContent = q.length;
  $("#queue").innerHTML = q.map((x) => `<div class="rcard ${x.kind}"><div>${esc(x.text)}</div></div>`).join("");
}

(async () => {   // opened from the phone's camera app: index.html#beacon=...
  const b = location.hash.includes("beacon=") ? await decodeBeacon(location.hash).catch(() => null)
    : location.hash.includes("band=") ? await fromBand(location.hash) : null;
  if (b) { window.history.replaceState(null, "", location.pathname); setTimeout(() => receive(b), 300); }
})();

if ("serviceWorker" in navigator && isSecureContext) navigator.serviceWorker.register("sw.js").catch(() => {});
renderHistory(); renderQueue(); renderCarry(); renderStatus(); tryRelay(); tryOffer();
