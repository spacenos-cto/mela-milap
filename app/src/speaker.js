// The desk's loudspeaker. Khoya-Paya desks run on announcements; this writes one from the report fields and reads it aloud,
// offline, with the browser's own voices. The same words fill the screen, so it also works with the sound off.
import { DISTRICTS } from "./core/aliases.js";
import { icon } from "./icons.js";
import { esc, cap } from "./ui.js";

const HI_COLOUR = { green: "हरे", red: "लाल", yellow: "पीले", white: "सफ़ेद", blue: "नीले", black: "काले", saffron: "केसरिया", pink: "गुलाबी", brown: "भूरे", maroon: "मैरून", grey: "स्लेटी", purple: "बैंगनी" };
const HI_REL = { son: "बेटे", daughter: "बेटी", grandson: "पोते", granddaughter: "पोती", husband: "पति", wife: "पत्नी", father: "पिता", mother: "माँ", brother: "भाई", daughterinlaw: "बहू" };
const hiDistrict = (d) => (DISTRICTS[d] || []).find((a) => /[ऀ-ॿ]/.test(a)) || cap(d);

// Returns { hi, en } announcement text for a report.
export function announcement(r, deskName) {
  const f = r.fields || {}; const fem = f.gender === "f", male = f.gender === "m";
  const desk = deskName || r.desk || "";
  const deskHi = `${desk.replace(/Sector/i, "सेक्टर")} खोया-पाया केंद्र`;
  const colours = (f.colours || []).map((c) => HI_COLOUR[c]).filter(Boolean);
  const who = fem ? "महिला" : male ? "पुरुष" : "व्यक्ति";
  const age = f.age ? `लगभग ${f.age} साल ${fem ? "की" : "के"} ` : "";
  const home = f.home ? `${hiDistrict(f.home)} से ` : "";
    const fam = f.family?.name;
  const enWho = fem ? "woman" : male ? "man" : "person";
  const enAge = f.age ? `about ${f.age} years old, ` : "";
  const enHome = f.home ? `from ${cap(f.home)}, ` : "";
  const enWear = (f.colours || []).length ? `wearing ${f.colours.join(" and ")}, ` : "";
  if (r.kind === "found") {
    const hi = `कृपया ध्यान दें। ${deskHi} पर ${age}${home}एक ${who} हैं।` +
      (f.name ? ` उनका नाम ${f.name} है।` : "") +
      (colours.length ? ` उन्होंने ${colours.join(" और ")} कपड़े पहने हैं।` : "") +
      (fam ? ` वे अपने ${HI_REL[f.family.relation] || "परिवार वाले"} ${fam} को ढूँढ ${fem ? "रही" : "रहे"} हैं। ${fam} जी, कृपया तुरंत ${deskHi} पर आएँ।` : ` उनके परिवार वाले कृपया तुरंत ${deskHi} पर आएँ।`);
    const en = `Attention please. At the ${desk} lost-and-found desk there is a ${enWho}${f.name ? ` named ${f.name}` : ""}, ${enAge}${enHome}${enWear}waiting for family.` +
      (fam ? ` ${fam}, please come to the ${desk} lost-and-found desk now.` : " Family members, please come to the desk now.");
    return { hi, en };
  }
  const name = f.name || "एक " + who;
  const hi = `कृपया ध्यान दें। ${home}${fem ? "आईं" : "आए"} ${age}${name}${colours.length ? `, ${colours.join(" और ")} कपड़ों में,` : ""} अपने परिवार से बिछड़ ${fem ? "गई" : "गए"} हैं।` +
    ` जिसे भी ${fem ? "वे" : "वे"} दिखें, कृपया उन्हें ${deskHi} पर ले आएँ।` + (fam ? ` उनके ${HI_REL[f.family.relation] || "परिवार वाले"} ${fam} वहाँ इंतज़ार कर रहे हैं।` : "");
  const en = `Attention please. ${f.name || `A ${enWho}`}, ${enAge}${enHome}${enWear}has been separated from family.` +
    ` If you see them, please bring them to the ${desk} lost-and-found desk.` + (fam ? ` ${fam} is waiting there.` : "");
  return { hi, en };
}

// Airport-style two-tone chime (Web Audio, no files).
export function chime() {
  try {
    const a = new (self.AudioContext || self.webkitAudioContext)();
    [[659.25, 0], [523.25, 0.42]].forEach(([hz, t]) => {
      const o = a.createOscillator(), g = a.createGain();
      o.type = "sine"; o.frequency.value = hz; o.connect(g); g.connect(a.destination);
      g.gain.setValueAtTime(0, a.currentTime + t); g.gain.linearRampToValueAtTime(0.25, a.currentTime + t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + t + 1.1);
      o.start(a.currentTime + t); o.stop(a.currentTime + t + 1.2);
    });
    return 1300;
  } catch { return 0; }
}

function pickVoice(lang) {
  const v = speechSynthesis.getVoices();
  return v.find((x) => x.lang === lang && x.localService) || v.find((x) => x.lang === lang) || v.find((x) => x.lang?.startsWith(lang.slice(0, 2)));
}
export function voiceInfo() {
  if (!("speechSynthesis" in self)) return "No voice in this browser: the announcement is shown on screen.";
  const hi = pickVoice("hi-IN");
  return hi ? `Hindi voice: ${hi.name}${hi.localService ? " (offline)" : " (needs internet)"}` : "No Hindi voice installed: reading the English version. Add Hindi in Windows Settings > Time & language > Speech.";
}

// Full-screen announcement + chime + voice. Returns a function to close it.
export function announce(r, deskName) {
  const { hi, en } = announcement(r, deskName);
  document.querySelector(".announce")?.remove();
  const el = document.createElement("div");
  el.className = "announce fade-in";
  el.setAttribute("role", "dialog"); el.setAttribute("aria-live", "assertive");
  el.innerHTML = `<div class="kicker">${icon("beacon", 22)}<span>Announcement · ${esc(deskName || r.desk || "")} Khoya-Paya desk</span><div class="bars"><i></i><i></i><i></i><i></i><i></i></div></div>
    <div class="say">${esc(hi)}</div><div class="say en">${esc(en)}</div>
    <div class="row"><button class="btn" data-a="again">${icon("play", 15)}Repeat</button><button class="btn" data-a="close">${icon("close", 15)}Close</button>
      <span class="small" style="color:var(--bone)">${esc(voiceInfo())}</span></div>`;
  document.body.appendChild(el);
  const speak = () => {
    if (!("speechSynthesis" in self)) return;
    speechSynthesis.cancel();
    const hiV = pickVoice("hi-IN");
    const u = new SpeechSynthesisUtterance(hiV ? hi : en);
    u.voice = hiV || pickVoice("en-IN") || pickVoice("en-GB") || null; u.lang = hiV ? "hi-IN" : "en-IN"; u.rate = 0.92;
    const bars = el.querySelector(".bars"); bars.style.visibility = "visible";
    u.onend = () => (bars.style.visibility = "hidden");
    speechSynthesis.speak(u);
  };
  const play = () => setTimeout(speak, chime());
  const close = () => { speechSynthesis?.cancel(); el.remove(); };
  el.addEventListener("click", (e) => { const a = e.target.closest("[data-a]")?.dataset.a; if (a === "again") play(); if (a === "close") close(); });
  addEventListener("keydown", function esc_(e) { if (e.key === "Escape") { close(); removeEventListener("keydown", esc_); } });
  play();
  return close;
}
if ("speechSynthesis" in self) speechSynthesis.getVoices();   // warm up the voice list
