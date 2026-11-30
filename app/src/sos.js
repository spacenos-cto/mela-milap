// Pilgrim beacon: anyone in the crowd reports a lost person with no internet.
// Direct to the desk if this phone is on the desk Wi-Fi; otherwise a beacon code a volunteer's phone scans and carries.
import { beaconUrl, decodeReply, newBeaconId, startScanner, KINDS } from "./beacon.js";
import { icon, hydrateIcons } from "./icons.js";
import { $, esc, checklist, fieldsFromText, qrImg } from "./ui.js";

hydrateIcons();
const KEY = "melaMilap.myBeacon.v1";
let kind = "lost", beacon = JSON.parse(localStorage.getItem(KEY) || "null"), desk = false, stopCam = null;
const save = () => localStorage.setItem(KEY, JSON.stringify(beacon));

const Q = {
  lost: ["Who did you lose?", "Their age, man or woman, home district, clothes, and your own name.", "e.g. My mother Sita, 72, from Gonda, green saree. I am her son Ramesh."],
  found: ["Who did you find?", "What they tell you: age, home district, clothes, who they are looking for.", "e.g. old lady about 70, green saree, says Gonda, looking for son Ramesh"],
  self: ["Tell us about you", "Your name, age, home district, clothes, and who you came with.", "e.g. Main Sita, 72 saal, Gonda se. Hari saree. Beta Ramesh ke saath aayi thi."],
};

// ---------- signal light ----------
async function checkDesk() {
  try { const i = await (await fetch("/api/info", { cache: "no-store" })).json(); desk = !!(i.lending && i.deskOnline); } catch { desk = false; }
  const s = $("#sig");
  s.className = "led " + (desk ? "ok" : beacon && !beacon.reply?.atDesk ? "live" : "warn");
  s.textContent = desk ? "Desk in range" : beacon && !beacon.reply?.atDesk ? "Beacon live" : "No desk in range";
}
setInterval(checkDesk, 5000); addEventListener("online", checkDesk); addEventListener("offline", checkDesk);

// ---------- steps ----------
const show = (n) => ["#s1", "#s2", "#s3"].forEach((s, i) => $(s).classList.toggle("hidden", i + 1 !== n));
document.querySelectorAll(".choice[data-k]").forEach((b) => (b.onclick = () => {
  kind = b.dataset.k; $("#q").textContent = Q[kind][0]; $("#qsub").textContent = Q[kind][1]; $("#text").placeholder = Q[kind][2];
  live(); show(2); $("#text").focus();
}));
$("#back").onclick = () => show(1);
const live = () => ($("#live").innerHTML = checklist(fieldsFromText($("#text").value, KINDS[kind]), true));
$("#text").addEventListener("input", live);

$("#go").onclick = async () => {
  const t = $("#text").value.trim(); if (!t) { $("#text").focus(); return; }
  beacon = { id: newBeaconId(), k: kind, t: kind === "self" ? `(Written by the person who is lost) ${t}` : t, at: Date.now(), h: ["pilgrim"] };
  save();
  if (desk) {   // already on the desk's Wi-Fi: skip the hop
    try {
      const r = await fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: KINDS[kind], text: beacon.t, hops: ["pilgrim"], packetId: beacon.id }) });
      const res = await r.json();
      if (r.ok) { beacon.reply = { carried: true, by: "direct", atDesk: true, desk: res.desk, match: res.matches?.[0] ? { level: res.matches[0].level, desk: res.matches[0].report.desk } : null }; save(); }
    } catch {}
  }
  await renderBeacon(); show(3); checkDesk();
};

// ---------- beacon + hop track ----------
async function renderBeacon() {
  if (!beacon) return;
  const r = beacon.reply || {};
  $("#beaconView").classList.toggle("hidden", !!r.atDesk);
  if (!r.atDesk) { $("#qr").innerHTML = qrImg(await beaconUrl(beacon), "lg"); $("#bid").textContent = beacon.id.split("").join(" "); }
  const nodes = [
    ["YOU", "Your phone", true],
    ["VOLUNTEER", r.by && r.by !== "direct" ? r.by : r.by === "direct" ? "Skipped" : "Scans your code", !!r.carried],
    ["DESK", r.desk || "Khoya-Paya", !!r.atDesk],
    ["MATCH", r.match ? (r.match.level === "strong" ? "Likely" : "Possible") : "Searching", !!r.match],
  ];
  const lit = nodes.filter((n) => n[2]).length, next = nodes.findIndex((n) => !n[2]);
  $("#track").innerHTML = `<div class="fill" style="width:${Math.max(0, lit - 1) * 25}%"></div>` + nodes.map(([n, who, on], i) =>
    `<div class="node ${on ? "lit" : ""} ${i === next ? "now" : ""}"><span class="dot">${icon("check", 14)}</span><span class="name">${n}</span><span class="who">${esc(who)}</span></div>`).join("");
  const st = $("#status");
  st.className = "notice" + (r.match ? " win" : "");
  st.innerHTML = r.match
    ? `<b>${r.match.level === "strong" ? "Likely match" : "Possible match"}</b> at the <b>${esc(r.match.desk)}</b> desk. Go there, or ask a volunteer to take you.`
    : r.atDesk ? `Your message reached the <b>${esc(r.desk || "")}</b> desk. No match yet: it is checked against every new report. Stay near a volunteer if you can.`
    : r.carried ? `Volunteer <b>${esc(r.by)}</b> is carrying your message to the desk. Stay where you are if you can.`
    : `Waiting for a volunteer to scan your beacon.`;
}
$("#newOne").onclick = () => { beacon = null; localStorage.removeItem(KEY); $("#text").value = ""; show(1); checkDesk(); };

// ---------- reply from the volunteer ----------
$("#scanReply").onclick = async () => {
  $("#scanBox").classList.remove("hidden");
  try {
    stopCam = await startScanner($("#cam"), async (text) => {
      const rep = await decodeReply(text).catch(() => null);
      if (!rep || rep.id !== beacon?.id) return false;
      beacon.reply = { ...(beacon.reply || {}), ...rep }; save(); closeCam(); renderBeacon(); checkDesk();
      if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
      return true;
    });
  } catch (e) { $("#scanBox").innerHTML = `<p class="hint">Camera not available here (${esc(e.message)}). Ask the volunteer to tell you the result.</p>`; }
};
const closeCam = () => { stopCam?.(); stopCam = null; $("#scanBox").classList.add("hidden"); };
$("#stopScan").onclick = closeCam;

// ---------- voice ----------
const SR = self.SpeechRecognition || self.webkitSpeechRecognition;
if (!SR) $("#mic").classList.add("hidden");
else $("#mic").onclick = () => { const r = new SR(); r.lang = "hi-IN"; r.onresult = (e) => { $("#text").value = ($("#text").value + " " + e.results[0][0].transcript).trim(); live(); }; r.onerror = () => alert("Speaking needs internet. Please type."); r.start(); };

if ("serviceWorker" in navigator && isSecureContext) navigator.serviceWorker.register("sw.js").catch(() => {});
checkDesk();
if (beacon) { renderBeacon(); show(3); }
