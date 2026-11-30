// Shared view helpers (no framework). All markup uses the classes in style.css.
import { rulesExtract } from "./core/rules-extract.js";
import { normalizeFields } from "./core/fields.js";
import { icon } from "./icons.js";

export const $ = (s, el = document) => el.querySelector(s);
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const cap = (s) => String(s || "").charAt(0).toUpperCase() + String(s || "").slice(1);

// Where a report was read: a quiet footnote, never the headline.
const WHERE = {
  phone: ["chip", "Read on this phone"],
  desk: ["link", "Read by the desk's on-device AI · no internet"],
  deskself: ["chip", "Read by this laptop's on-device AI"],
  cloud: ["cloud", "Read by cloud AI"],
  code: ["list", "Read by word rules · no AI reachable"],
  band: ["qr", "Read from the wristband · no AI needed"],
};
export const whereNote = (w, ms) => { const [ic, t] = WHERE[w] || ["dot", w]; return `<span class="where">${icon(ic, 13)}${esc(t)}${ms != null ? ` · ${(ms / 1000).toFixed(1)}s` : ""}</span>`; };

// "both from gonda (+3)" -> "Both from Gonda"
export function plainReason(r) {
  return cap(r.replace(/\s*\([+-]?\d+\)\s*$/, "").replace(/\b(from|differs:) ([a-z]+)/g, (_, a, b) => `${a} ${cap(b)}`).replace(/ vs ([a-z]+)/g, (_, b) => ` vs ${cap(b)}`));
}

// The details a desk needs. Shows what is still missing while the person types.
const CHECKS = [
  ["Age", (f) => f.age && `${f.age} yrs`],
  ["Man / woman", (f) => f.gender && (f.gender === "f" ? "Woman" : "Man")],
  ["Home district", (f) => f.home && cap(f.home)],
  ["Clothes", (f) => (f.colours.length || f.items.length) && [...f.colours, ...f.items].join(" ")],
  ["Family member's name", (f) => f.family?.name && `${f.family.relation ? cap(f.family.relation) + " " : ""}${f.family.name}`],
  ["Their own name", (f) => f.name],
];
export const fieldsFromText = (text, kind) => normalizeFields(rulesExtract(text), kind);
export function checklist(f, live = false) {
  return `<ul class="checks ${live ? "live" : ""}">${CHECKS.map(([label, get]) => {
    const v = get(f); return `<li class="${v ? "got" : "need"}">${icon(v ? "check" : "plus", 14)}${esc(v || label)}</li>`;
  }).join("")}</ul>`;
}

// One candidate match, in plain words.
export function matchCard(m, { actions = "", quote = true } = {}) {
  const strong = m.level === "strong";
  const good = m.reasons.filter((r) => /\(\+\d+\)/.test(r)).map(plainReason);
  const bad = m.reasons.filter((r) => /\(-\d+\)/.test(r)).map(plainReason);
  return `<div class="match ${strong ? "strong" : "maybe"} fade-in">
    <div class="head"><span class="conf">${strong ? "Likely match" : "Check this"}</span>
      <span class="where-desk">${icon("pin", 15)}${esc(m.report.desk || "?")} desk</span></div>
    ${quote ? `<div class="quote">${esc(m.report.text)}</div>` : ""}
    <div class="reasons">${good.map((r) => `<span>${esc(r)}</span>`).join("")}${bad.map((r) => `<span class="bad">${esc(r)}</span>`).join("")}</div>
    ${m.cloud ? `<div class="small muted">Cloud second look: <b>${esc(m.cloud.verdict)}</b>. ${esc(m.cloud.reason)}</div>` : ""}
    ${actions}
  </div>`;
}

// A report on a board.
export function reportCard(r, { extra = "" } = {}) {
  const k = r.kind === "lost" ? "Family is looking" : "Needs their family";
  const hops = r.hops?.length ? hopsHtml(r.hops, true) : "";
  return `<div class="rcard ${r.kind} ${r.reunited ? "done" : ""}">
    <div class="rtag"><span class="k">${r.reunited ? "Reunited" : k}</span><span>·</span><span>${esc(r.desk || "")}</span>${r.at ? `<span>·</span><span>${new Date(r.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>` : ""}</div>
    <div>${esc(r.text)}</div>${hops}${r.reunited ? "" : checklist(r.fields)}
    <div>${whereNote(r.where, r.ms)}</div>${extra}</div>`;
}

export function hopsHtml(hops, delivered = false) {
  const names = hops.map((h) => (h === "pilgrim" ? "PILGRIM" : h));
  return `<div class="hops">${names.map((n) => `<span class="n">${esc(n)}</span>`).join('<span class="sep">→</span>')}<span class="sep">→</span><span class="n end ${delivered ? "" : "off"}">DESK</span></div>`;
}

export function resultTitle(kind, title, sub = "") {
  const ic = { ok: "check", warn: "search", info: "beacon" }[kind] || "dot";
  return `<div class="result-title"><span class="badge ${kind}">${icon(ic, 22)}</span><span>${title}${sub ? `<div class="small muted" style="font-weight:500">${sub}</div>` : ""}</span></div>`;
}

// QR code as an <img> (qrcode-generator, loaded as a global from /vendor/qrcode.js), inside the bracket frame.
export function qrImg(text, size = "") {
  const q = self.qrcode(0, "L"); q.addData(text, "Byte"); q.make();
  return `<span class="qr-frame ${size}">${q.createImgTag(Math.max(2, Math.floor(300 / q.getModuleCount())), 0)}</span>`;
}
