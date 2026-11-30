// Desk laptop: owns the report board, runs Gemini Nano, and lends it to volunteer phones (Link A relay, Link B WebRTC).
// Beacons from pilgrims arrive through volunteer phones (hops) and show up on the radar.
import { extractOnDevice, nanoStatus, secondLook } from "./ai.js";
import { rulesExtract } from "./core/rules-extract.js";
import { normalizeFields } from "./core/fields.js";
import { candidates, DEFAULT_CONFIG } from "./core/matcher.js";
import * as store from "./store.js";
import { createLender } from "./link-rtc.js";
import { Radar } from "./radar.js";
import { icon, hydrateIcons } from "./icons.js";
import { decodeBand, decodeFamily, bandToRaw, bandText } from "./band.js";
import { startScanner } from "./beacon.js";
import { announce } from "./speaker.js";
import { $, esc, whereNote, checklist, fieldsFromText, matchCard, reportCard, resultTitle, qrImg } from "./ui.js";

hydrateIcons();
const cfg = { ...DEFAULT_CONFIG };
let deskName = localStorage.getItem("melaMilap.desk") || "Sector 4";
let lending = false, nano = "checking", relayUp = null, phoneUrls = [];
let helped = 0, beaconsIn = 0;
let autoAnnounce = localStorage.getItem("melaMilap.autoAnnounce") !== "off";
const peers = [];          // WebRTC phones
const radar = new Radar($("#radar"), { center: "DESK" });

$("#deskName").value = deskName;
$("#deskName").onchange = (e) => { deskName = e.target.value.trim() || "Desk"; localStorage.setItem("melaMilap.desk", deskName); renderStatus(); };
$("#phoneUrl").value = localStorage.getItem("melaMilap.phoneUrl") || new URL("index.html", location.href).href;
$("#phoneUrl").onchange = (e) => localStorage.setItem("melaMilap.phoneUrl", e.target.value.trim());

// ---------- tabs ----------
function showTab(name) {
  document.querySelectorAll("[role=tab]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === name)));
  document.querySelectorAll("[data-panel]").forEach((p) => p.classList.toggle("hidden", p.dataset.panel !== name));
}
document.querySelectorAll("[role=tab]").forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));

// ---------- status + hero ----------
function renderStatus() {
  $("#deskLabel").textContent = deskName;
  const ai = nano === "available" ? ["ok", "On-device AI"] : nano === "checking" ? ["", "Checking AI"]
    : nano === "downloadable" || nano === "downloading" ? ["warn", "AI downloading"] : ["bad", "No on-device AI"];
  $("#status").innerHTML = `<span class="led ${ai[0]}">${ai[1]}</span>
    <span class="led ${lending ? "live" : ""}">${lending ? "Lending" : "Not lending"}</span>
    <span class="led ${navigator.onLine ? "ok" : "warn"}">${navigator.onLine ? "Internet" : "Offline"}</span>`;
  renderHero();
}
function renderHero() {
  const h = $("#heroText");
  const openPeers = peers.filter((p) => p.state === "open" || p.state === "connected").length;
  const kpis = `<div class="kpis">
      <div class="kpi"><div class="v">${helped}</div><div class="label k">Phone reports</div></div>
      <div class="kpi"><div class="v">${beaconsIn}</div><div class="label k">Beacons relayed</div></div>
      <div class="kpi"><div class="v">${store.all().filter((r) => !r.reunited).length}</div><div class="label k">Open reports</div></div></div>`;
  if (!lending) {
    h.innerHTML = `<span class="label signal">Standby</span>
      <h1 class="h1">Lend this laptop's AI to every phone nearby</h1>
      <p class="lede">Volunteer phones send reports here over the desk Wi-Fi, and carry beacons from pilgrims in the crowd. No internet needed.</p>
      ${nano !== "available" ? `<p class="small" style="color:var(--ember)">This browser has no Gemini Nano, so reports are read with word rules.</p>` : ""}
      ${relayUp === false ? `<p class="small muted">Web demo: this desk runs entirely in your browser. Try <b>New report</b>, <b>Scan a wristband</b>, or pair a phone from <b>Tools</b>. At a real desk, phones join over Wi-Fi.</p>` : ""}
      <div><button class="btn btn-primary btn-lg" id="lendOn">${icon("play", 16)}Start lending</button></div>${kpis}`;
    $("#lendOn").onclick = () => setLending(true);
    return;
  }
  const url = phoneUrls[0];
  h.innerHTML = `<span class="label signal">Live · listening for phones${openPeers ? ` · ${openPeers} paired` : ""}</span>
    <h1 class="h1">Phones nearby can now use this desk</h1>
    <div class="row" style="align-items:flex-start; gap:22px">
      ${url ? `<div>${qrImg(url, "sm")}</div>` : ""}
      <ol class="steps" style="flex:1; min-width:220px">
        <li>Volunteers join the same Wi-Fi or hotspot as this laptop.</li>
        <li>They scan this code with the phone camera.</li>
        <li>Reports and pilgrim beacons appear here and are matched.</li>
      </ol>
    </div>
    ${url ? `<div class="url">${esc(url)}</div>` : `<p class="small" style="color:var(--ember)">No Wi-Fi found. Turn on a phone hotspot (mobile data off), join it from this laptop, then reload.</p>`}
    ${kpis}
    <div class="row"><button class="btn btn-ghost btn-sm" id="lendOff">${icon("pause", 14)}Stop lending</button>
      <label class="row small" style="gap:8px; cursor:pointer"><input type="checkbox" id="autoAnn" ${autoAnnounce ? "checked" : ""} style="width:18px;height:18px;accent-color:#d9480f" />Announce new arrivals on the speaker</label></div>`;
  $("#lendOff").onclick = () => setLending(false);
  $("#autoAnn").onchange = (e) => { autoAnnounce = e.target.checked; localStorage.setItem("melaMilap.autoAnnounce", autoAnnounce ? "on" : "off"); };
}
async function setLending(on) {
  lending = on;
  radar.speed = on ? 0.9 : 0.35;
  if (relayUp) await fetch("/api/desk/lending", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ on }) }).catch(() => {});
  renderStatus();
}
radar.speed = 0.35;
addEventListener("online", renderStatus); addEventListener("offline", renderStatus);
nanoStatus().then((s) => { nano = s; renderStatus(); });

// ---------- reading + matching (the core desk job) ----------
async function readReport({ kind, text, fields, volunteer, link, hops, packetId, bandId, code, source }) {
  // A beacon can reach the desk twice (two volunteers carried it): keep one copy.
  const dup = packetId && store.all().find((r) => r.packetId === packetId);
  if (dup) return { report: dup, matches: openMatches(dup).slice(0, 3), dup: true };
  let where, ms = null, f;
  if (fields) { f = normalizeFields(fields.raw || fields, kind); where = source === "band" || bandId ? "band" : "phone"; }   // phone's own Nano, or a wristband
  else {
    try { const r = await extractOnDevice(text, kind); f = r.fields; ms = r.ms; where = link ? "desk" : "deskself"; }
    catch (e) { f = normalizeFields(rulesExtract(text), kind); where = "code"; console.warn("Nano failed, used code:", e.message); }
  }
  if (bandId) f.bandId = String(bandId).slice(0, 12);
  const report = store.add({ id: store.newId(kind === "lost" ? "L" : "F"), kind, text, fields: f, where, ms, desk: deskName, code: code ? String(code).slice(0, 6) : undefined,
    at: Date.now(), volunteer: volunteer || (link ? "phone" : "desk"), via: link || "desk",
    hops: Array.isArray(hops) && hops.length ? hops : undefined, packetId });
  return { report, matches: openMatches(report).slice(0, 3) };
}
// Candidates minus pairs someone already marked "not them".
function openMatches(r, list = store.all()) {
  const rejected = new Set(r.rejects || []);
  return candidates(r, list, cfg).filter((m) => !rejected.has(m.report.id) && !(m.report.rejects || []).includes(r.id));
}
const slim = ({ report, matches }) => ({
  id: report.id, fields: report.fields, where: report.where, ms: report.ms, desk: report.desk,
  matches: matches.map((m) => ({ score: m.score, level: m.level, reasons: m.reasons, report: { id: m.report.id, desk: m.report.desk, text: m.report.text } })),
});

const logRows = [];
async function handleBorrow(req) {
  if (!lending) throw new Error("The desk has paused lending");
  const t0 = performance.now();
  // Radar: the carrying phone (or the pilgrim, for a direct beacon) lights up and a packet travels to the centre.
  const carrier = req.hops?.length ? req.hops[req.hops.length - 1] : req.from || "phone";
  const blipId = carrier === "pilgrim" ? `P-${req.packetId || Math.random()}` : carrier;
  radar.blip({ id: blipId, label: carrier === "pilgrim" ? "PILGRIM" : String(carrier).toUpperCase().slice(0, 12), kind: req.hops?.includes("pilgrim") ? "beacon" : "phone" });
  radar.ping(blipId);
  const out = await readReport(req);
  helped++; if (req.hops?.includes("pilgrim")) beaconsIn++;
  logRows.unshift({ t: new Date(), route: req.hops?.length ? [...req.hops.map((h) => (h === "pilgrim" ? "PILGRIM" : h)), "DESK"].join(" → ") : `${req.from || "phone"} → DESK`,
    link: req.link === "webrtc" ? "Paired" : "Desk Wi-Fi", where: out.report.where,
    result: out.matches[0] ? (out.matches[0].level === "strong" ? "Likely match" : "Possible match") : "No match yet", ms: Math.round(performance.now() - t0) });
  renderLog(); renderHero();
  if (autoAnnounce && !out.dup) announce(out.report, deskName);
  return slim(out);
}
function renderLog() {
  $("#log").innerHTML = logRows.slice(0, 50).map((r) => `<tr><td class="mono">${r.t.toLocaleTimeString()}</td><td class="mono">${esc(r.route)}</td><td>${esc(r.link)}</td>
    <td>${whereNote(r.where, r.ms)}</td><td>${esc(r.result)}</td></tr>`).join("") || `<tr><td colspan="5" class="muted">Nothing received yet.</td></tr>`;
}

// ---------- matches + board ----------
const decide = (lostId, foundId) => `<div class="row" data-decide="${esc(lostId)}|${esc(foundId)}">
  <button class="btn btn-primary btn-sm" data-reunite="${esc(lostId)}|${esc(foundId)}">${icon("check", 15)}Reunited</button>
  <button class="btn btn-ghost btn-sm" data-reject="${esc(lostId)}|${esc(foundId)}">${icon("close", 15)}Not the same person</button></div>`;

function renderBoard() {
  const list = store.all();
  const pairs = list.filter((r) => r.kind === "lost" && !r.reunited)
    .map((l) => ({ l, m: openMatches(l, list)[0] })).filter((x) => x.m)
    .map((x) => ({ ...x, m: { ...x.m, cloud: (x.l.cloudLooks || {})[x.m.report.id] } }))
    .sort((a, b) => (b.m.level === "strong") - (a.m.level === "strong") || b.m.score - a.m.score);
  $("#matchCount").textContent = pairs.length; $("#matchCount").classList.toggle("hidden", !pairs.length);
  $("#matchList").innerHTML = pairs.map(({ l, m }) => `${matchCard(m, { quote: false, actions: `<div class="pair">${reportCard(l)}${reportCard(m.report)}</div>${decide(l.id, m.report.id)}` })}`).join("")
    || `<div class="empty">${icon("radar", 34)}<div>No possible reunions yet.</div><div class="small">Every new report is checked against all the others.</div></div>`;
  const open = list.filter((r) => !r.reunited);
  $("#boardCount").textContent = open.length;
  for (const kind of ["lost", "found"]) {
    const items = list.filter((r) => r.kind === kind);
    $(`#${kind}Count`).textContent = items.filter((r) => !r.reunited).length;
    $(`#${kind}List`).innerHTML = items.map((r) => reportCard(r, { extra: r.reunited ? "" : `<div><button class="btn btn-ghost btn-sm" data-announce="${esc(r.id)}">${icon("beacon", 14)}Announce on speaker</button></div>` })).join("") || `<div class="empty small">Nothing yet.</div>`;
  }
  renderHero();
}
// Handover: if the family registered at the gate, the person goes home only with the 4-digit reunion code.
function handoverCheck(row, a, b) {
  row.innerHTML = `<div class="stack" style="gap:8px; width:100%">
    <span class="label accent">Reunion code check</span>
    <div class="row"><input type="text" inputmode="numeric" maxlength="4" placeholder="Code" style="max-width:180px; font-size:26px; letter-spacing:.25em" />
      <button class="btn btn-primary" data-verify="${esc(a)}|${esc(b)}">${icon("check", 15)}Verify and hand over</button></div>
    <span class="small muted" data-msg>Ask the person collecting them to show the family card. Hand over only if the code matches.</span></div>`;
  row.querySelector("input").focus();
}
document.addEventListener("click", (e) => {
  const an = e.target.closest("[data-announce]");
  if (an) { const r = store.all().find((x) => x.id === an.dataset.announce); if (r) announce(r, deskName); return; }
  const v = e.target.closest("[data-verify]");
  if (v) {
    const [a, b] = v.dataset.verify.split("|"); const lost = store.all().find((x) => x.id === a);
    const typed = v.parentElement.querySelector("input").value.trim();
    if (typed && typed === lost?.code) {
      const inResult = !!v.closest("#deskResult");
      store.update(a, { reunited: true, handover: "code verified" }); store.update(b, { reunited: true });
      if (inResult) $("#deskResult").innerHTML = resultTitle("ok", "Reunited. Code verified.", "Marked on the board.");
    } else { const m = v.closest(".stack").querySelector("[data-msg]"); m.textContent = "Code does not match. Do not hand over. Call the desk supervisor."; m.style.color = "#d9480f"; }
    return;
  }
  const t = e.target.closest("[data-reunite],[data-reject]"); if (!t) return;
  const [a, b] = (t.dataset.reunite || t.dataset.reject).split("|");
  if (t.dataset.reunite && store.all().find((x) => x.id === a)?.code) { handoverCheck(t.closest("[data-decide]"), a, b); return; }
  if (t.dataset.reunite) { store.update(a, { reunited: true }); store.update(b, { reunited: true }); }
  else { const r = store.all().find((x) => x.id === a); store.update(a, { rejects: [...(r?.rejects || []), b] }); }
  if (t.closest("#deskResult")) $("#deskResult").innerHTML = t.dataset.reunite ? resultTitle("ok", "Reunited. Marked on the board.") : `<p class="muted">Noted: not the same person.</p>`;
});
store.onChange(renderBoard);

// ---------- new report at the desk ----------
let kind = null;
const PROMPTS = {
  found: ["What do they tell you?", "e.g. old lady, about 70, green saree, says she is from Gonda, keeps asking for her son Ramesh"],
  lost: ["Who is missing?", "e.g. My mother Sita, 72, from Gonda. Green saree, white shawl. I am her son Ramesh."],
};
document.querySelectorAll(".choice[data-kind]").forEach((b) => (b.onclick = () => {
  kind = b.dataset.kind;
  document.querySelectorAll(".choice[data-kind]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  $("#writeStep").classList.remove("hidden"); $("#writePrompt").textContent = PROMPTS[kind][0];
  $("#deskText").placeholder = PROMPTS[kind][1]; $("#deskResult").innerHTML = ""; liveCheck(); $("#deskText").focus();
}));
function liveCheck() { $("#liveCheck").innerHTML = checklist(fieldsFromText($("#deskText").value, kind || "found"), true); }
$("#deskText").addEventListener("input", liveCheck);
$("#deskSample").onclick = async () => {
  const all = (await (await fetch("data/reports.json")).json()).reports.filter((r) => r.kind === kind);
  $("#deskText").value = all[Math.floor(Math.random() * all.length)].text; liveCheck();
};
$("#deskAdd").onclick = async () => {
  const text = $("#deskText").value.trim();
  if (!text) { $("#deskText").focus(); return; }
  const btn = $("#deskAdd"); btn.disabled = true; btn.innerHTML = `${icon("radar", 18)}Reading…`;
  try {
    const { report, matches } = await readReport({ kind, text });
    const pairOf = (m) => decide(kind === "lost" ? report.id : m.report.id, kind === "lost" ? m.report.id : report.id);
    $("#deskResult").innerHTML = `<div class="result fade-in">${matches.length
      ? resultTitle(matches[0].level === "strong" ? "ok" : "warn", matches[0].level === "strong" ? "We may have found them" : "Someone similar is on the board", "Confirm with the family before reuniting.")
        + matches.map((m) => matchCard(m, { actions: pairOf(m) })).join("")
      : resultTitle("info", "Saved. No match yet.", "It will be checked against every new report automatically.") + checklist(report.fields)}
      <div class="row spread"><span>${whereNote(report.where, report.ms)}</span><button class="btn btn-sm" data-announce="${esc(report.id)}">${icon("beacon", 14)}Announce on speaker</button></div></div>`;
    $("#deskText").value = ""; liveCheck();
  } finally { btn.disabled = false; btn.innerHTML = `${icon("search", 18)}Find a match`; }
};

// ---------- practice data ----------
// Clean demo: wipe every Mela Milap record in this browser (all screens share it), then put 12 people
// "found at other desks" on the board, so a live family report on stage finds its match.
const DEMO_FOUND = ["F01", "F02", "F04", "F05", "F07", "F10", "F14", "F17", "F25", "F30", "D01", "D02"];
const KEEP = ["melaMilap.desk", "melaMilap.phoneUrl", "melaMilap.autoAnnounce", "melaMilap.study.nanoLines", "melaMilap.seeded", "melaMilap.appCheckDebug"];
async function seedDemo() {
  Object.keys(localStorage).filter((k) => k.startsWith("melaMilap.") && !KEEP.includes(k) && !k.startsWith("melaMilap.callsign")).forEach((k) => localStorage.removeItem(k));
  const data = (await (await fetch("data/reports.json")).json()).reports.filter((r) => DEMO_FOUND.includes(r.id));
  const desks = ["Sector 2", "Sector 6", "Sector 9"];
  store.clear();
  store.upsertMany(data.map((r, i) => ({ id: `DEMO-${r.id}`, kind: r.kind, text: r.text, fields: normalizeFields(rulesExtract(r.text), r.kind),
    where: "code", desk: desks[i % 3], at: Date.now() - (i + 1) * 7 * 60000, via: "demo" })));
  helped = 0; beaconsIn = 0; logRows.length = 0; renderLog(); renderHero();
  $("#deskResult").innerHTML = ""; showTab("add");
}
$("#loadDemo").onclick = async () => {
  if (!confirm("Reset to a clean demo? This removes every report, beacon and wristband saved in this browser.")) return;
  await seedDemo(); $("#loadDemo").textContent = "Clean demo ready";
};
$("#clearBoard").onclick = () => { if (confirm("Remove every report from this desk? This can't be undone.")) store.clear(); };

// ---------- wristbands and family cards (scanned at the desk) ----------
let stopBand = null;
async function takeBand(text) {
  const band = await decodeBand(text).catch(() => null), fam = band ? null : await decodeFamily(text).catch(() => null);
  const b = band || fam; if (!b) return false;
  const kind = band ? "found" : "lost";
  closeBandCam(); showTab("add");
  const { report, matches } = await readReport({ kind, text: bandText(b, kind), fields: bandToRaw(b), bandId: b.id, code: fam?.code, source: "band", packetId: `${kind}-${b.id}` });
  const pairOf = (m) => decide(kind === "lost" ? report.id : m.report.id, kind === "lost" ? m.report.id : report.id);
  $("#deskResult").innerHTML = `<div class="result fade-in">${matches.length
    ? resultTitle(matches[0].level === "strong" ? "ok" : "warn",
        band ? "Wristband scanned. Family found." : "Family card scanned. Person found.",
        matches[0].reasons.some((r) => r.includes("wristband")) ? (band ? "The family registered this band at the gate and is already looking." : "Their wristband was already scanned at a desk.")
          : "Not by wristband: a report that looks like the same person. Check before handing over.")
      + matches.map((m) => matchCard(m, { actions: pairOf(m) })).join("")
    : resultTitle("info", band ? `Wristband ${esc(b.id)} scanned` : `Family card ${esc(b.id)} scanned`, band ? "No family report yet. Announce it so the family comes to the desk." : "Saved. The moment their wristband is scanned anywhere, it matches.")
      + checklist(report.fields)}
    <div class="row spread"><span>${whereNote(report.where)}</span><button class="btn btn-sm" data-announce="${esc(report.id)}">${icon("beacon", 14)}Announce on speaker</button></div></div>`;
  if (band && autoAnnounce && !matches.length) announce(report, deskName);
  return true;
}
function closeBandCam() { stopBand?.(); stopBand = null; $("#bandScan").classList.add("hidden"); }
$("#scanBand").onclick = async () => {
  $("#bandScan").classList.remove("hidden");
  try { stopBand = await startScanner($("#bandCam"), (t) => takeBand(t), { facingMode: "user" }); }
  catch (e) { $("#bandHint").textContent = `Camera not available (${e.message}).`; }
};
$("#bandStop").onclick = closeBandCam;
if (/#(band|family)=/.test(location.hash)) { const h = location.hash; window.history.replaceState(null, "", location.pathname); setTimeout(() => takeBand(h), 400); }

// ---------- Link A: desk server relay ----------
async function startRelay() {
  let info;
  try { info = await (await fetch("/api/info")).json(); if (typeof info.lending !== "boolean") throw 0; }
  catch {
    relayUp = false;
    if (!store.all().length && !localStorage.getItem("melaMilap.seeded")) { localStorage.setItem("melaMilap.seeded", "1"); await seedDemo(); }
    renderHero(); return;
  }
  relayUp = true;
  phoneUrls = info.ips.map((ip) => `http://${ip}:${info.port}/`);
  const es = new EventSource("/api/desk/stream");
  es.onmessage = async (ev) => {
    const req = JSON.parse(ev.data);
    let body;
    try { body = { id: req.id, result: await handleBorrow(req) }; } catch (e) { body = { id: req.id, error: String(e.message || e) }; }
    fetch("/api/desk/answer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  };
  es.onopen = () => fetch("/api/desk/lending", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ on: lending }) });
  renderHero();
}

// ---------- Link B: WebRTC pairing by QR ----------
let camStream = null, scanning = false, current = null;
$("#pair").onclick = async () => {
  if (!lending) await setLending(true);
  $("#pairBox").classList.remove("hidden"); $("#pairState").textContent = "Preparing…";
  // Camera first: Chrome then shares this laptop's real Wi-Fi address in the code (not a hidden .local name),
  // which makes the hotspot link far more reliable. The camera also reads the phone's code back.
  try { camStream = camStream || await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } }); } catch { camStream = null; }
  const peer = { n: peers.length + 1, state: "waiting" };
  current = await createLender((req) => handleBorrow({ ...req, from: `PAIRED-${peer.n}` }), (s) => { peer.state = s; renderPeers(); renderHero(); });
  peers.push(peer); renderPeers();
  const url = `${$("#phoneUrl").value.trim()}#offer=${current.code}`;
  $("#offerQr").innerHTML = qrImg(url, "lg");
  $("#offerQr").dataset.url = url;
  $("#pairState").textContent = camStream ? "Waiting for the phone's code…" : "Paste the phone's code below.";
  if (camStream) { const v = $("#cam"); v.srcObject = camStream; $("#camWrap").classList.remove("hidden"); await v.play(); scanLoop(v); }
};
async function accept(code) {
  if (!current) return;
  try { await current.accept(code.replace(/^.*MMA1:/, "")); $("#pairState").textContent = "Got the phone's code. Connecting…"; stopScan(); }
  catch (e) { $("#pairState").textContent = "That code didn't work: " + e.message; }
}
$("#acceptAnswer").onclick = () => accept($("#answerCode").value);
const detector = "BarcodeDetector" in self ? new self.BarcodeDetector({ formats: ["qr_code"] }) : null;
async function scanLoop(v) {
  scanning = true;
  const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true });
  while (scanning) {
    await new Promise((r) => setTimeout(r, 250));
    if (!v.videoWidth) continue;
    let text = null;
    try {
      if (detector) text = (await detector.detect(v))[0]?.rawValue;
      else { c.width = v.videoWidth; c.height = v.videoHeight; g.drawImage(v, 0, 0); const img = g.getImageData(0, 0, c.width, c.height); text = self.jsQR(img.data, c.width, c.height)?.data; }
    } catch {}
    if (text && text.includes("MMA1")) { accept(text); break; }
  }
}
function stopScan() { scanning = false; $("#camWrap").classList.add("hidden"); }
function renderPeers() {
  $("#peers").innerHTML = peers.map((p) => `<span class="led ${p.state === "open" || p.state === "connected" ? "ok" : "warn"}">Phone ${p.n} · ${p.state === "open" ? "connected" : esc(p.state)}</span>`).join("");
  for (const p of peers) if (p.state === "open") radar.blip({ id: `PAIRED-${p.n}`, label: `PAIRED-${p.n}` });
  if (peers.some((p) => p.state === "open")) { $("#pairBox").classList.add("hidden"); $("#pairState").textContent = "Phone connected."; }
}

// ---------- cloud cross-desk sync ----------
$("#sync").onclick = async () => {
  const out = $("#syncResult");
  if (!navigator.onLine) { out.textContent = "No internet right now. Reports stay safe on this desk."; return; }
  out.textContent = "Matching across desks…";
  try {
    const { pushReports, pullReports } = await import("./sync.js");
    const mine = store.all().filter((r) => !r.synced && r.via !== "demo");
    const sent = await pushReports(mine, deskName);
    mine.forEach((r) => store.update(r.id, { synced: true }));
    const remote = (await pullReports()).filter((r) => r.desk !== deskName);
    store.upsertMany(remote.map((r) => ({ ...r, via: "cloud sync" })));
    let looks = 0;
    for (const l of store.all().filter((r) => r.kind === "lost" && !r.reunited)) {
      for (const m of openMatches(l).filter((m) => m.level === "maybe" && m.report.desk !== l.desk).slice(0, 2)) {
        if ((l.cloudLooks || {})[m.report.id]) continue;
        const v = await secondLook(l.text, m.report.text); looks++;
        store.update(l.id, { cloudLooks: { ...(store.all().find((x) => x.id === l.id).cloudLooks || {}), [m.report.id]: v } });
      }
    }
    out.textContent = `Sent ${sent}, received ${remote.length}, cloud double-checked ${looks}.`;
  } catch (e) { out.textContent = "Couldn't reach the shared list: " + (e.message || e) + " (Cloud Firestore may not be on yet)."; }
};

renderStatus(); renderBoard(); renderLog(); startRelay();
