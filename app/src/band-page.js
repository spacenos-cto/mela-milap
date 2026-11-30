// Entry gate: make a wristband (worn) and a family card (kept by the family, holds the reunion code).
import { newBandId, newReunionCode, bandUrl, familyUrl, relLabel } from "./band.js";
import { icon, hydrateIcons } from "./icons.js";
import { $, esc, cap } from "./ui.js";

hydrateIcons();
const KEY = "melaMilap.gate.v1";
const made = () => JSON.parse(localStorage.getItem(KEY) || "[]");

function qr(text, px) {
  const q = self.qrcode(0, "M"); q.addData(text, "Byte"); q.make();
  return q.createImgTag(Math.max(2, Math.floor(px / q.getModuleCount())), 0);
}

async function render(b) {
  const band = await bandUrl(b), fam = await familyUrl(b);
  $("#placeholder")?.remove();
  $("#out").innerHTML = `
    <div class="stack fade-in" style="gap:10px">
      <span class="label signal">Wristband · print and wrap · ${esc(b.id)}</span>
      <div class="band">
        <div class="id">${esc(b.id)}</div>
        <div class="qrcell">${qr(band, 112)}</div>
        <div class="copy">
          <div class="t">If I am lost, scan me</div>
          <div class="hi">खो जाऊँ तो नारंगी जैकेट वाले स्वयंसेवक को दिखाएँ</div>
          <div class="en">Show this to any volunteer in an orange vest · Mela Milap</div>
        </div>
        <div class="tail"></div>
      </div>
    </div>
    <div class="stack fade-in" style="gap:10px">
      <span class="label accent">Family card · keep it on your phone (take a photo)</span>
      <div class="famcard">
        <div>${qr(fam, 150)}</div>
        <div class="stack" style="gap:8px">
          <span class="label">Reunion code</span>
          <div class="code">${esc(b.code)}</div>
          <div class="small">For <b>${esc(b.name || "?")}</b>${b.age ? `, ${b.age}` : ""}. Kept by ${esc(relLabel[b.rel] || "family")} <b>${esc(b.fam || "?")}</b>.</div>
          <div class="small muted">If they are lost, show this card at any Khoya-Paya desk. The desk hands them over only to the person with this code.</div>
        </div>
      </div>
    </div>
    <div class="row no-print"><button class="btn btn-primary" onclick="window.print()">${icon("qr", 16)}Print wristband + card</button>
      <a class="btn btn-ghost" href="${esc(band)}" target="_blank" rel="noopener">Test: open as a volunteer would</a></div>`;
}

function renderMade() {
  const m = made(); $("#madeCount").textContent = m.length;
  $("#made").innerHTML = m.map((b) => `<div class="rcard found"><div class="rtag"><span class="k">${esc(b.id)}</span><span>·</span><span>${new Date(b.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span></div>
    <div>${esc(b.name)}${b.age ? `, ${b.age}` : ""}${b.home ? `, ${esc(cap(b.home))}` : ""} · ${esc(relLabel[b.rel] || "family")} ${esc(b.fam)}</div>
    <div><button class="btn btn-ghost btn-sm" data-again="${esc(b.id)}">Show again</button></div></div>`).join("") || `<div class="empty small">None yet.</div>`;
}
document.addEventListener("click", (e) => { const id = e.target.closest("[data-again]")?.dataset.again; if (id) render(made().find((b) => b.id === id)); });

$("#make").onclick = async () => {
  const b = { id: newBandId(), code: newReunionCode(), at: Date.now(),
    name: $("#name").value.trim(), age: Number($("#age").value) || 0, g: $("#g").value, home: $("#home").value.trim(),
    wear: $("#wear").value.trim(), fam: $("#fam").value.trim(), rel: $("#rel").value };
  if (!b.name || !b.fam) { (b.name ? $("#fam") : $("#name")).focus(); return; }
  localStorage.setItem(KEY, JSON.stringify([b, ...made()].slice(0, 200)));
  await render(b); renderMade();
};
$("#example").onclick = () => {
  Object.entries({ name: "Kamla Devi", age: 80, g: "f", home: "Bahraich", wear: "red saree, white shawl", fam: "Sunil", rel: "grandson" })
    .forEach(([k, v]) => ($("#" + k).value = v));
};
renderMade();
