# Generates the Mela Milap film: 14 scene files, a captions file and index.html, timed to the voice-over.
# Times come from assets/transcript.json (word starts/ends). Re-run after changing a cue: python build.py
import json, re, html, os

ROOT = os.path.dirname(os.path.abspath(__file__))
os.makedirs(os.path.join(ROOT, "compositions"), exist_ok=True)
TOTAL = 180.0  # voice ends 177.99; last line held 2 s

FONTS = """
@font-face{font-family:"Bodoni Moda";src:url("assets/fonts/bodoni-moda-latin-900-normal.woff2") format("woff2");font-weight:900}
@font-face{font-family:"Bodoni Moda";src:url("assets/fonts/bodoni-moda-latin-700-normal.woff2") format("woff2");font-weight:700}
@font-face{font-family:"Bodoni Moda";src:url("assets/fonts/bodoni-moda-latin-400-italic.woff2") format("woff2");font-weight:400;font-style:italic}
@font-face{font-family:"Source Serif 4";src:url("assets/fonts/source-serif-4-latin-300-normal.woff2") format("woff2");font-weight:300}
@font-face{font-family:"Source Serif 4";src:url("assets/fonts/source-serif-4-latin-300-italic.woff2") format("woff2");font-weight:300;font-style:italic}
@font-face{font-family:"Source Serif 4";src:url("assets/fonts/source-serif-4-latin-400-normal.woff2") format("woff2");font-weight:400}
@font-face{font-family:"Source Serif 4";src:url("assets/fonts/source-serif-4-latin-600-normal.woff2") format("woff2");font-weight:600}
@font-face{font-family:"Noto Serif Devanagari";src:url("assets/fonts/noto-serif-devanagari-devanagari-400-normal.woff2") format("woff2");font-weight:400}
@font-face{font-family:"Pirata One";src:url("assets/fonts/pirata-one-latin-400-normal.woff2") format("woff2");font-weight:400}
"""

BASE_CSS = """
#root{position:absolute;inset:0;background:#e2dedb;color:#1d1d1b;overflow:hidden;font-family:"Source Serif 4",Georgia,serif;font-weight:300}
.d{font-family:"Bodoni Moda",Georgia,serif;font-weight:900;letter-spacing:-.045em;line-height:.88}
.it{font-family:"Bodoni Moda",Georgia,serif;font-weight:400;font-style:italic;color:#c03f13}
.cap{font-size:30px;letter-spacing:.12em;text-transform:uppercase;font-weight:400}
.em{color:#c03f13}
.abs{position:absolute}
.card{position:absolute;border-radius:11.5px;box-shadow:-4px 4px 6px rgba(29,29,27,.2);overflow:hidden;background:#cdc6be}
.card img{display:block;width:100%;height:auto}
.phone{position:absolute;border-radius:34px;background:#1d1d1b;padding:12px;box-shadow:-4px 4px 6px rgba(29,29,27,.2)}
.phone img{display:block;width:100%;height:auto;border-radius:24px}
.rule{position:absolute;height:2px;background:#1d1d1b}
.stamp{position:absolute;background:#c03f13;color:#e2dedb;font-family:"Source Serif 4";font-weight:400;text-transform:uppercase;letter-spacing:.08em;border-radius:3px;padding:10px 16px;font-size:30px}
.w{display:inline-block;white-space:pre}
"""

HELPERS = """
const $ = (s) => document.querySelector(s);
const blurIn = (s, t, d = 0.2) => tl.fromTo(s, { opacity: 0, filter: "blur(8px)" }, { opacity: 1, filter: "blur(0px)", duration: d, ease: "power4.out" }, t);
const fadeIn = (s, t, d = 0.35) => tl.fromTo(s, { opacity: 0 }, { opacity: 1, duration: d, ease: "power2.out" }, t);
const out = (s, t, d = 0.2) => tl.to(s, { opacity: 0, filter: "blur(8px)", duration: d, ease: "power3.in" }, t);
const inkWords = (s, t, gap = 0.07, from = "#b8b1a9", to = "#1d1d1b") => tl.fromTo(s + " .w", { opacity: 0.0, color: from }, { opacity: 1, color: to, duration: 0.22, stagger: gap, ease: "power2.out" }, t);
const wipe = (s, t, d = 0.55) => tl.fromTo(s, { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: d, ease: "power3.inOut" }, t);
const stamp = (s, t) => tl.fromTo(s, { opacity: 0, scale: 1.9, rotation: -14 }, { opacity: 1, scale: 1, rotation: -3, duration: 0.38, ease: "back.out(1.7)" }, t);
const arrive = (s, t, x = 0, y = 40, d = 0.7) => tl.fromTo(s, { opacity: 0, x, y, scale: 1.03 }, { opacity: 1, x: 0, y: 0, scale: 1, duration: d, ease: "expo.out" }, t);
const count = (s, from, to, t, d, fmt = (v) => Math.round(v).toLocaleString("en-IN")) => {
  const o = { v: from }; $(s).textContent = fmt(from);
  tl.fromTo(o, { v: from }, { v: to, duration: d, ease: "power2.out", onUpdate: () => { $(s).textContent = fmt(o.v); } }, t);
};
const strike = (s, t, d = 0.35) => tl.fromTo(s, { scaleX: 0, transformOrigin: "0% 50%" }, { scaleX: 1, duration: d, ease: "power3.out" }, t);
"""

def words(text):
    return "".join(f'<span class="w">{html.escape(w)}{" " if i < len(text.split()) - 1 else ""}</span>' for i, w in enumerate(text.split()))

def write_scene(sid, inner, css, js, bg="#e2dedb"):
    doc = f"""<template>
<style>
{FONTS}
{BASE_CSS}
#root{{background:{bg}}}
{css}
</style>
<div id="root" data-composition-id="{sid}" data-width="1920" data-height="1080">
{inner}
</div>
<script>
const tl = gsap.timeline({{ paused: true }});
{HELPERS}
{js}
window.__timelines["{sid}"] = tl;
</script>
</template>
"""
    with open(os.path.join(ROOT, "compositions", f"{sid}.html"), "w", encoding="utf8") as f:
        f.write(doc)

# ---------- scene boundaries (absolute seconds, from the transcript) ----------
SCENES = [
    ("s01", 0.0), ("s02", 10.16), ("s03", 25.44), ("s04", 39.04), ("s05", 51.2), ("s06", 64.15), ("s07", 89.75),
    ("s08", 94.47), ("s09", 103.83), ("s10", 113.99), ("s11", 131.82), ("s12", 147.34), ("s13", 153.34), ("s14", 170.3),
]
BOUNDS = {sid: (start, (SCENES[i + 1][1] if i + 1 < len(SCENES) else TOTAL)) for i, (sid, start) in enumerate(SCENES)}

# ---------- S1: 66 crore ----------
write_scene("s01", f"""
<div id="s01-banner" class="abs" style="left:0;top:96px;width:1920px;height:112px;background:#1d1d1b"></div>
<div id="s01-kicker" class="abs cap" style="left:192px;top:136px;color:#e2dedb">Maha Kumbh · Prayagraj · 2025</div>
<div id="s01-num" class="abs d" style="left:176px;top:262px;font-size:520px">0</div>
<div id="s01-crore" class="abs d" style="left:900px;top:300px;font-size:180px">crore</div>
<div id="s01-visits" class="abs" style="left:906px;top:500px;font-size:64px">visits, in <span class="it" style="font-size:72px">45 days</span></div>
<div id="s01-rule" class="rule" style="left:192px;top:742px;width:1536px"></div>
<div id="s01-line" class="abs" style="left:192px;top:770px;font-size:54px;font-style:italic">{words("The largest gathering in human history.")}</div>
""", "", """
// banner + kicker on screen from frame 0 (thumbnail)
fadeIn("#s01-num", 0.3, 0.3); count("#s01-num", 0, 66, 0.4, 3.9);
blurIn("#s01-crore", 4.48, 0.18);
tl.fromTo("#s01-visits", { opacity: 0 }, { opacity: 1, duration: 0.3 }, 5.0);
strike("#s01-rule", 7.0, 0.5);
inkWords("#s01-line", 7.2, 0.33);
""")

# ---------- S2: separated ----------
dots = []
for r in range(10):
    for c in range(16):
        i = r * 16 + c
        hot = (i * 37) % 11 == 0
        dots.append(f'<div class="dot{" hot" if hot else ""}" style="left:{192 + c * 44}px;top:{232 + r * 52}px"></div>')
write_scene("s02", f"""
<div id="s02-dots">{''.join(dots)}</div>
<div id="s02-num" class="abs d" style="left:1000px;top:226px;font-size:200px">0</div>
<div id="s02-lab" class="abs" style="left:1008px;top:420px;font-size:48px;width:760px">{words("people separated from their families")}</div>
<div id="s02-rule" class="rule" style="left:1008px;top:540px;width:720px"></div>
<div id="s02-day" class="abs cap" style="left:1008px;top:566px">One day · Mauni Amavasya</div>
<div id="s02-8725" class="abs d em" style="left:1000px;top:612px;font-size:170px">8,725</div>
<div id="s02-u8" class="rule" style="left:1008px;top:778px;width:560px;height:4px;background:#c03f13"></div>
<div id="s02-reu" class="abs" style="left:1008px;top:790px;font-size:40px;width:760px">reunited at the digital lost-and-found desks</div>
""", """
.dot{position:absolute;width:22px;height:22px;border-radius:50%;background:#1d1d1b}
""", """
tl.fromTo("#s02-dots .dot", { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.25, stagger: { each: 0.004, from: "start" }, ease: "power2.out" }, 0.2);
fadeIn("#s02-num", 0.55, 0.15); count("#s02-num", 0, 50000, 0.64, 1.0, (v) => Math.round(v).toLocaleString("en-IN") + (v >= 49999 ? "+" : ""));
tl.to("#s02-dots .dot.hot", { backgroundColor: "#c03f13", x: (i) => ((i * 53) % 70) - 35, y: (i) => ((i * 29) % 60) - 30, duration: 0.6, stagger: 0.03, ease: "expo.out" }, 2.3);
inkWords("#s02-lab", 2.3, 0.08);
strike("#s02-rule", 4.4, 0.4); blurIn("#s02-day", 4.6);
stamp("#s02-8725", 7.76);
blurIn("#s02-reu", 10.9, 0.25);
tl.fromTo("#s02-u8", { scaleX: 0, transformOrigin: "0% 50%" }, { scaleX: 1, duration: 0.5, ease: "power3.out" }, 13.2);
""")

# ---------- S3: next — Nashik (ink ground) ----------
write_scene("s03", f"""
<div id="s03-flood" class="abs" style="inset:0;background:#1d1d1b"></div>
<div id="s03-kick" class="abs cap" style="left:192px;top:150px;color:#c03f13">Next</div>
<div id="s03-place" class="abs d" style="left:184px;top:196px;font-size:112px;color:#e2dedb;white-space:nowrap">Nashik · Trimbakeshwar</div>
<div id="s03-dates" class="abs" style="left:192px;top:330px;font-size:44px;color:#cdc6be;font-style:italic">Simhastha Kumbh · Oct 2026 – Sep 2027</div>
<div id="s03-num" class="abs d em" style="left:184px;top:446px;font-size:210px">3–20 crore</div>
<div id="s03-exp" class="abs" style="left:1260px;top:560px;font-size:48px;color:#e2dedb;font-style:italic">pilgrims expected</div>
<div id="s03-same" class="abs cap" style="left:192px;top:700px;color:#cdc6be">The same problem</div>
<div id="s03-list" class="abs d" style="left:188px;top:748px;font-size:72px;color:#e2dedb;line-height:1;white-space:nowrap">
  <span id="s03-a">Hajj</span><span class="dt"> · </span><span id="s03-b">Stadiums</span><span class="dt"> · </span><span id="s03-c">Festivals</span><span class="dt"> · </span><span id="s03-d">Floods</span></div>
""", "", """
tl.fromTo("#s03-flood", { opacity: 0 }, { opacity: 1, duration: 0.4, ease: "power2.inOut" }, 0);
blurIn("#s03-kick", 0.4); wipe("#s03-place", 1.5, 0.6);
tl.fromTo("#s03-dates", { opacity: 0 }, { opacity: 1, duration: 0.3 }, 2.6);
stamp("#s03-num", 4.64); blurIn("#s03-exp", 6.0);
blurIn("#s03-same", 7.2);
tl.fromTo("#s03-list .dt", { opacity: 0 }, { opacity: 1, duration: 0.2, stagger: 1.1 }, 9.6); blurIn("#s03-a", 9.12, 0.15); blurIn("#s03-b", 10.16, 0.15); blurIn("#s03-c", 11.28, 0.15); blurIn("#s03-d", 12.64, 0.15);
""", bg="#1d1d1b")

# ---------- S4: who gets lost ----------
write_scene("s04", f"""
<div id="s04-flood" class="abs" style="inset:0;background:#1d1d1b"></div>
<div id="s04-h" class="abs d" style="left:192px;top:130px;font-size:84px;width:1536px;line-height:.95">{words("The people who get lost are the ones a smartphone can't help.")}</div>
<div id="s04-rule" class="rule" style="left:192px;top:360px;width:1536px"></div>
<div id="s04-p1" class="abs" style="left:192px;top:400px">
  <div class="d" style="font-size:330px">80</div>
  <div class="abs" style="left:520px;top:70px;font-size:56px;width:820px;line-height:1.1">years old.<br/>Can't read.<br/><span class="em">No phone.</span></div>
</div>
<div id="s04-p2" class="abs d" style="left:192px;top:470px;font-size:220px">A child.</div>
<div id="s04-p3" class="abs" style="left:192px;top:420px">
  <div style="font-family:'Noto Serif Devanagari';font-size:170px;line-height:1.2">अवधी · भोजपुरी</div>
  <div id="s04-p3b" style="font-size:52px;font-style:italic;margin-top:6px">speaks only Awadhi or Bhojpuri</div>
</div>
""", "", """
tl.fromTo("#s04-flood", { opacity: 1 }, { opacity: 0, duration: 0.4, ease: "power2.inOut" }, 0);
inkWords("#s04-h", 0.2, 0.17); strike("#s04-rule", 3.0, 0.5);
blurIn("#s04-p1", 3.84, 0.2); out("#s04-p1", 7.35, 0.17);
blurIn("#s04-p2", 7.52, 0.18); out("#s04-p2", 8.42, 0.14);
blurIn("#s04-p3", 8.56, 0.2); tl.fromTo("#s04-p3b", { opacity: 0 }, { opacity: 1, duration: 0.3 }, 10.2);
""")

# ---------- S5: today ----------
desks = "".join(f'<div class="desk" style="left:{1000 + (i % 5) * 150}px;top:{232 + (i // 5) * 150}px">Desk<br/>{i + 1}</div>' for i in range(10))
write_scene("s05", f"""
<div id="s05-note" class="abs" style="left:192px;top:200px;width:640px;height:440px;background:#cdc6be;border-radius:8px;padding:44px 48px;box-shadow:-4px 4px 6px rgba(29,29,27,.2);transform:rotate(-2.2deg)">
  <div class="cap" style="font-size:28px;color:#69645f">Khoya-Paya register</div>
  <div id="s05-hand" style="font-size:44px;font-style:italic;line-height:1.35;margin-top:18px">old lady ~70, hari saree,<br/>Gonda ki hai, beta<br/>Ramesh ko dhundh rahi…</div>
</div>
<div id="s05-desks">{desks}</div>
<div id="s05-x" class="abs d em" style="left:1290px;top:520px;font-size:60px">no shared list</div>
<div id="s05-spk" class="abs" style="left:192px;top:720px;font-size:46px;font-style:italic;color:#69645f">“Ramesh ji… Ramesh ji… Sector 4…” <span style="font-style:normal;color:#1d1d1b">for hours</span></div>
<div id="s05-wrong" class="abs" style="left:192px;top:800px;font-size:56px">A child handed to the <span class="em" style="position:relative">wrong adult<span id="s05-u" class="rule" style="left:0;bottom:-6px;width:100%;background:#c03f13;height:4px"></span></span>.</div>
""", """
.desk{position:absolute;width:120px;height:120px;border:2px solid #1d1d1b;border-radius:4px;display:grid;place-items:center;text-align:center;font-size:28px;line-height:1.1}
""", """
tl.fromTo("#s05-note", { opacity: 0, x: -40, rotation: -6 }, { opacity: 1, x: 0, rotation: -2.2, duration: 0.7, ease: "expo.out" }, 0.1);
tl.fromTo("#s05-hand", { clipPath: "inset(0 100% 100% 0)" }, { clipPath: "inset(0 0% 0% 0)", duration: 2.6, ease: "none" }, 0.6);
tl.fromTo("#s05-desks .desk", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.3, stagger: 0.06, ease: "power2.out" }, 3.6);
stamp("#s05-x", 5.2);
tl.fromTo("#s05-spk", { opacity: 0 }, { opacity: 1, duration: 0.3 }, 6.56);
blurIn("#s05-wrong", 9.75, 0.2); strike("#s05-u", 11.9, 0.4);
""")

# ---------- S6: why it's hard (myth turned over) ----------
rows = [("An app", "doesn't help someone with no phone", 2.24, 3.4, 5.1),
        ("The network", "slows at the peak", 5.36, 6.6, 15.8),
        ("Cloud AI", "needs signal · costs per message", 16.4, 17.5, 20.4),
        ("Face cameras", "need internet · infrastructure · privacy", 20.64, 22.3, 25.0)]
rh = []; rj = []
for i, (claim, why, t1, t2, t3) in enumerate(rows):
    y = 300 + i * 128
    rh.append(f'<div id="s06-c{i}" class="abs d" style="left:192px;top:{y}px;font-size:66px">{claim}<span id="s06-s{i}" class="rule" style="left:-6px;top:34px;width:calc(100% + 12px);height:5px;background:#c03f13"></span></div>'
              f'<div id="s06-r{i}" class="abs" style="left:760px;top:{y + 10}px;font-size:42px;font-style:italic">{why}</div>'
              f'<div class="rule" style="left:192px;top:{y + 104}px;width:1536px;opacity:.25;height:1px"></div>')
    rj.append(f'blurIn("#s06-c{i}", {t1}, 0.2); tl.fromTo("#s06-r{i}", {{opacity:0}}, {{opacity:1, duration:0.35}}, {t2}); strike("#s06-s{i}", {t3}, 0.3);')
write_scene("s06", f"""
<div id="s06-h" class="abs d" style="left:192px;top:140px;font-size:90px">{words("Why isn't this easy to fix?")}</div>
{''.join(rh)}
<div id="s06-pct" class="abs d em" style="left:1300px;top:356px;font-size:170px">−40%</div>
<div id="s06-pctl" class="abs" style="left:1310px;top:520px;font-size:30px;width:460px;line-height:1.25">5G speed on the busiest days of 2025, <i>even after hundreds of extra towers</i> (Ookla)</div>
""", "", """
inkWords("#s06-h", 0.05, 0.12);
""" + "\n".join(rj) + """
stamp("#s06-pct", 11.36); blurIn("#s06-pctl", 12.2, 0.25); out("#s06-pct", 16.1, 0.2); out("#s06-pctl", 16.1, 0.2);
""")

# ---------- S7: our answer (ink) ----------
write_scene("s07", f"""
<div id="s07-band" class="abs" style="inset:0;background:#1d1d1b"></div>
<svg id="s07-seal" class="abs" viewBox="0 0 24 24" style="left:1690px;top:150px;width:130px;height:130px"><path fill="#c03f13" d="M12 0l2.4 4.6 5.1-1.2-.9 5.1L23 12l-4.4 3.5.9 5.1-5.1-1.2L12 24l-2.4-4.6-5.1 1.2.9-5.1L1 12l4.4-3.5-.9-5.1 5.1 1.2z"/><circle cx="12" cy="12" r="4.2" fill="#1d1d1b"/></svg>
<div id="s07-name" class="abs d" style="left:170px;top:340px;font-size:250px;color:#e2dedb;letter-spacing:-.065em;text-transform:uppercase">{''.join(f'<span class="l">{c}</span>' for c in "Mela Milap")}</div>
<div id="s07-line" class="abs" style="left:192px;top:640px;font-size:58px;color:#cdc6be;font-style:italic">works with or without internet, in <span class="em" style="font-style:normal">four steps</span>.</div>
""", ".l{display:inline-block;white-space:pre}", """
wipe("#s07-band", 0, 0.5);
tl.fromTo("#s07-name .l", { opacity: 0.25, filter: "blur(4px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.2, stagger: 0.06 }, 0.3);
tl.fromTo("#s07-seal", { scale: 0, rotation: -90 }, { scale: 1, rotation: 0, duration: 0.6, ease: "back.out(1.6)" }, 0.6);
tl.to("#s07-seal", { rotation: 40, duration: 3.5, ease: "none" }, 1.2);
blurIn("#s07-line", 1.5, 0.25);
""", bg="#1d1d1b")

# ---------- S8: I · wristband ----------
write_scene("s08", f"""
<div id="s08-n" class="abs it" style="left:192px;top:150px;font-size:120px">I.</div>
<div id="s08-t" class="abs d" style="left:192px;top:280px;font-size:96px;width:640px">{words("A wristband at the gate")}</div>
<div id="s08-a" class="abs" style="left:192px;top:520px;font-size:40px;width:620px;line-height:1.25">Families put a QR band on children and elders…</div>
<div id="s08-b" class="abs" style="left:192px;top:650px;font-size:40px;width:620px;line-height:1.25">…and keep a card with a <span class="em">secret reunion code</span>.</div>
<div id="s08-card" class="card" style="left:930px;top:150px;width:840px"><img src="assets/shots/gate.png" alt="Gate page with wristband and family card"/></div>
<div id="s08-ring" class="abs" style="left:1018px;top:560px;width:300px;height:110px;border:4px solid #c03f13;border-radius:8px"></div>
""", "", """
blurIn("#s08-n", 0.1); inkWords("#s08-t", 0.3, 0.12);
arrive("#s08-card", 0.8, 60, 0, 0.8);
blurIn("#s08-a", 2.9, 0.25);
blurIn("#s08-b", 6.24, 0.25);
tl.fromTo("#s08-ring", { opacity: 0, scale: 1.3 }, { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(1.6)" }, 7.6);
""")

# ---------- S9: II · beacon ----------
write_scene("s09", f"""
<div id="s09-n" class="abs it" style="left:192px;top:150px;font-size:120px">II.</div>
<div id="s09-t" class="abs d" style="left:192px;top:280px;font-size:92px;width:640px">{words("Any phone becomes a beacon")}</div>
<div id="s09-air" class="stamp" style="left:192px;top:600px">✈ Airplane mode · no signal</div>
<div id="s09-p1" class="phone" style="left:930px;top:96px;width:330px"><img id="s09-img1" src="assets/shots/beacon-write.png" alt="Pilgrim writes"/><img id="s09-img2" class="abs" style="left:12px;top:12px;width:306px" src="assets/shots/beacon-live.png" alt="Beacon live"/></div>
<div id="s09-p2" class="phone" style="left:1390px;top:96px;width:330px"><img src="assets/shots/volunteer-carry.png" alt="Volunteer carries"/></div>
<div id="s09-hop" class="abs" style="left:192px;top:720px;font-size:30px;letter-spacing:.08em;text-transform:uppercase">
  <span id="s09-h1" class="hop">Pilgrim</span> <span class="ar">→</span> <span id="s09-h2" class="hop">Volunteer</span> <span class="ar">→</span> <span id="s09-h3" class="hop em2">Desk</span></div>
""", """
.hop{display:inline-block;padding:8px 12px;border-radius:3px;background:#1d1d1b;color:#e2dedb}
.hop.em2{background:#c03f13}
.ar{color:#69645f;margin:0 6px}
""", """
blurIn("#s09-n", 0.1); inkWords("#s09-t", 0.3, 0.12);
arrive("#s09-p1", 0.5, 0, 60, 0.8);
stamp("#s09-air", 2.96);
tl.fromTo("#s09-img2", { opacity: 0 }, { opacity: 1, duration: 0.25 }, 4.2);
arrive("#s09-p2", 6.56, 80, 0, 0.7);
blurIn("#s09-h1", 7.0, 0.15); blurIn("#s09-h2", 7.8, 0.15); blurIn("#s09-h3", 9.3, 0.15);
tl.fromTo("#s09-hop .ar", { opacity: 0 }, { opacity: 1, duration: 0.2, stagger: 0.8 }, 7.4);
""")

# ---------- S10: III · the desk lends its AI (radar) ----------
cx, cy, R = 1300, 440, 320
rings = "".join(f'<circle cx="{cx}" cy="{cy}" r="{R * k / 4}" fill="none" stroke="#1d1d1b" stroke-opacity=".22" stroke-width="2"/>' for k in range(1, 5))
phones = [("V-72T", 40), ("V-TKX", 105), ("V-0MA", 170), ("V-Q9M", 220), ("V-3HD", 300), ("V-P4X", 345)]
import math
blips = ""; pings = ""
for i, (lab, ang) in enumerate(phones):
    a = math.radians(ang); d = R * (0.55 + 0.35 * ((i * 7) % 5) / 4)
    x, y = cx + d * math.cos(a), cy + d * math.sin(a)
    blips += f'<g id="s10-b{i}" opacity="0"><circle cx="{x:.0f}" cy="{y:.0f}" r="11" fill="#1d1d1b"/><text x="{x + 18:.0f}" y="{y - 14:.0f}" font-family="Source Serif 4" font-style="italic" font-size="30" fill="#1d1d1b">{lab}</text></g>'
    pings += f'<circle id="s10-p{i}" cx="{x:.0f}" cy="{y:.0f}" r="9" fill="#c03f13" opacity="0"/>'
write_scene("s10", f"""
<div id="s10-n" class="abs it" style="left:192px;top:150px;font-size:120px">III.</div>
<div id="s10-t" class="abs d" style="left:192px;top:280px;font-size:92px;width:640px">{words("The desk lends its AI")}</div>
<div id="s10-a" class="abs" style="left:192px;top:520px;font-size:40px;width:640px;line-height:1.25">One laptop runs <b style="font-weight:600">Gemini Nano inside Chrome</b>.</div>
<div id="s10-b" class="abs" style="left:192px;top:620px;font-size:40px;width:640px;line-height:1.25">Cheap phones borrow it over <i>local Wi-Fi</i>.</div>
<div id="s10-c" class="abs" style="left:192px;top:720px;font-size:40px;width:640px;line-height:1.25">Hindi and Awadhi read <span class="em">on the device</span>.</div>
<svg id="s10-radar" class="abs" style="left:0;top:0" width="1920" height="1080" viewBox="0 0 1920 1080">
  <circle cx="{cx}" cy="{cy}" r="{R}" fill="#e9e6e3" stroke="#1d1d1b" stroke-width="3"/>
  {rings}
  <line x1="{cx - R}" y1="{cy}" x2="{cx + R}" y2="{cy}" stroke="#1d1d1b" stroke-opacity=".18" stroke-width="2"/>
  <line x1="{cx}" y1="{cy - R}" x2="{cx}" y2="{cy + R}" stroke="#1d1d1b" stroke-opacity=".18" stroke-width="2"/>
  <g id="s10-sweep"><path d="M{cx} {cy} L{cx + R} {cy} A{R} {R} 0 0 0 {cx + R * math.cos(math.radians(-38)):.1f} {cy + R * math.sin(math.radians(-38)):.1f} Z" fill="#1d1d1b" fill-opacity=".12"/><line x1="{cx}" y1="{cy}" x2="{cx + R}" y2="{cy}" stroke="#1d1d1b" stroke-width="3"/></g>
  {blips}{pings}
  <circle cx="{cx}" cy="{cy}" r="16" fill="#c03f13"/>
  <circle id="s10-ring" cx="{cx}" cy="{cy}" r="30" fill="none" stroke="#c03f13" stroke-width="3"/>
</svg>
<div id="s10-lab" class="abs" style="left:{cx - 220}px;top:{cy + 36}px;width:440px;text-align:center;font-size:30px;letter-spacing:.1em;text-transform:uppercase">Desk · Gemini Nano</div>
<div id="s10-s1" class="stamp" style="left:960px;top:790px">No internet</div>
<div id="s10-s2" class="stamp" style="left:1260px;top:790px">No cost per message</div>
""", "", f"""
blurIn("#s10-n", 0.1); inkWords("#s10-t", 0.3, 0.12);
tl.fromTo("#s10-radar", {{ opacity: 0, scale: 0.96, svgOrigin: "{cx} {cy}" }}, {{ opacity: 1, scale: 1, duration: 0.6, ease: "expo.out" }}, 0.6);
tl.fromTo("#s10-sweep", {{ rotation: 0, svgOrigin: "{cx} {cy}" }}, {{ rotation: 360 * 7, duration: 17.8, ease: "none" }}, 0);
blurIn("#s10-a", 3.2, 0.25); blurIn("#s10-lab", 4.2, 0.25);
tl.fromTo("#s10-ring", {{ attr: {{ r: 20 }}, opacity: 1 }}, {{ attr: {{ r: 70 }}, opacity: 0, duration: 1.4, ease: "power2.out", repeat: 9 }}, 4.2);
tl.to("#s10-radar g[id^='s10-b']", {{ opacity: 1, duration: 0.25, stagger: 0.18 }}, 7.3);
blurIn("#s10-b", 7.3, 0.25);
""" + "\n".join(f'tl.fromTo("#s10-p{i}", {{ opacity: 1, attr: {{ cx: $("#s10-p{i}").getAttribute("cx"), cy: $("#s10-p{i}").getAttribute("cy") }} }}, {{ opacity: 1, attr: {{ cx: {cx}, cy: {cy} }}, duration: 0.9, ease: "power2.in", immediateRender: false }}, {8.6 + i * 0.7:.2f}); tl.set("#s10-p{i}", {{ opacity: 0 }}, {9.5 + i * 0.7:.2f});' for i in range(len(phones))) + """
blurIn("#s10-c", 11.1, 0.25);
stamp("#s10-s1", 14.8); stamp("#s10-s2", 16.0);
""")

# ---------- S11: IV · match, announce, hand over ----------
write_scene("s11", f"""
<div id="s11-n" class="abs it" style="left:192px;top:120px;font-size:110px">IV.</div>
<div id="s11-t" class="abs d" style="left:340px;top:140px;font-size:88px">{words("Match · announce · hand over")}</div>
<div id="s11-m" class="card" style="left:192px;top:300px;width:1536px"><img src="assets/shots/desk-match.png" alt="Desk finds a likely match"/></div>
<div id="s11-a" class="card" style="left:0;top:0;width:1920px;height:1080px;border-radius:0"><img src="assets/shots/announce.png" alt="Hindi announcement" style="width:2240px;height:auto;margin-left:-30px;margin-top:-40px"/></div>
<div id="s11-h" class="card" style="left:560px;top:260px;width:1170px"><img src="assets/shots/handover-wrong.png" alt="Wrong code refused"/></div>
<div id="s11-v" class="phone" style="left:192px;top:200px;width:300px"><img src="assets/shots/volunteer-band.png" alt="Volunteer scans wristband"/></div>
<div id="s11-same" class="stamp" style="left:600px;top:150px;font-size:38px">Same band, same person</div>
<div id="s11-code" class="abs d" style="left:600px;top:780px;font-size:58px">Home only with the <span class="em">family's code</span>.</div>
""", "", """
blurIn("#s11-n", 0.1); inkWords("#s11-t", 0.2, 0.1);
arrive("#s11-m", 1.4, 0, 50, 0.8);
// the desk card becomes the world: the announcement fills the frame
tl.fromTo("#s11-a", { opacity: 0, scale: 0.82 }, { opacity: 1, scale: 1, duration: 0.65, ease: "power2.inOut" }, 6.32);
tl.to(["#s11-m", "#s11-n", "#s11-t"], { opacity: 0, filter: "blur(12px)", duration: 0.3 }, 6.32);
out("#s11-a", 9.95, 0.2);
arrive("#s11-v", 10.08, -60, 0, 0.6);
arrive("#s11-h", 10.4, 60, 0, 0.6);
stamp("#s11-same", 10.6);
blurIn("#s11-code", 12.32, 0.25);
""")

# ---------- S12: cloud when signal returns ----------
write_scene("s12", f"""
<div id="s12-t" class="abs d" style="left:192px;top:140px;font-size:96px">{words("When signal returns")}</div>
<svg id="s12-svg" class="abs" style="left:0;top:0" width="1920" height="1080">
  <path id="s12-l1" d="M420 650 C 620 520, 760 470, 900 450" fill="none" stroke="#1d1d1b" stroke-width="3" stroke-dasharray="8 8"/>
  <path id="s12-l2" d="M960 680 L 960 520" fill="none" stroke="#1d1d1b" stroke-width="3" stroke-dasharray="8 8"/>
  <path id="s12-l3" d="M1500 650 C 1300 520, 1160 470, 1020 450" fill="none" stroke="#1d1d1b" stroke-width="3" stroke-dasharray="8 8"/>
</svg>
<div id="s12-cloud" class="abs" style="left:700px;top:330px;width:520px;height:150px;background:#1d1d1b;color:#e2dedb;border-radius:8px;display:grid;place-items:center;text-align:center;font-size:34px;line-height:1.2">Firebase AI Logic<br/><i style="color:#cdc6be;font-size:28px">cloud Gemini · every desk</i></div>
<div class="sd abs" id="s12-d1" style="left:300px;top:660px">Sector 2</div>
<div class="sd abs" id="s12-d2" style="left:840px;top:690px">Sector 4</div>
<div class="sd abs" id="s12-d3" style="left:1380px;top:660px">Sector 6</div>
<div id="s12-l" class="abs" style="left:192px;top:820px;font-size:42px;font-style:italic">On-device first. The cloud only when there's signal.</div>
""", ".sd{width:240px;height:96px;border:2px solid #1d1d1b;border-radius:4px;display:grid;place-items:center;font-size:32px;background:#cdc6be}", """
inkWords("#s12-t", 0.1, 0.12);
tl.fromTo(".sd", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.4, stagger: 0.12, ease: "expo.out" }, 0.6);
blurIn("#s12-cloud", 1.68, 0.3);
tl.fromTo(["#s12-l1", "#s12-l2", "#s12-l3"], { opacity: 0 }, { opacity: 1, duration: 0.3, stagger: 0.15 }, 2.0);
tl.fromTo(["#s12-l1", "#s12-l2", "#s12-l3"], { strokeDashoffset: 0 }, { strokeDashoffset: -64, duration: 3.5, ease: "none" }, 2.0);
blurIn("#s12-l", 3.4, 0.25);
""")

# ---------- S13: proof ----------
write_scene("s13", f"""
<div id="s13-k" class="abs cap em" style="left:192px;top:130px">Measured, not claimed</div>
<div id="s13-t" class="abs d" style="left:192px;top:180px;font-size:80px;width:1536px">{words("50 lost/found pairs · Hindi · Awadhi · Bhojpuri")}</div>
<div class="abs cap" style="left:192px;top:376px;color:#4f4b47;font-size:28px" id="s13-ax">Families the desk could act on, out of 50</div>
<div class="abs" id="s13-r1l" style="left:192px;top:440px;font-size:40px">Word rules only</div>
<div class="abs bar" id="s13-b1" style="left:620px;top:440px;width:{30 * 18}px;background:#1d1d1b"></div>
<div class="abs d" id="s13-v1" style="left:{620 + 30 * 18 + 24}px;top:426px;font-size:80px">30</div>
<div class="abs" id="s13-r2l" style="left:192px;top:560px;font-size:40px">Gemini Nano + rules</div>
<div class="abs bar" id="s13-b2" style="left:620px;top:560px;width:{37 * 18}px;background:#c03f13"></div>
<div class="abs d em" id="s13-v2" style="left:{620 + 37 * 18 + 24}px;top:546px;font-size:80px">37</div>
<div id="s13-zero" class="stamp" style="left:192px;top:700px;font-size:40px">0 wrong “likely” matches</div>
<div id="s13-pub" class="abs" style="left:780px;top:712px;font-size:42px;font-style:italic">…and we published what failed.</div>
""", ".bar{height:56px;border-radius:2px}", """
blurIn("#s13-k", 0.1); inkWords("#s13-t", 0.4, 0.12);
blurIn("#s13-ax", 5.6, 0.25);
blurIn("#s13-r1l", 6.0, 0.2); tl.fromTo("#s13-b1", { scaleX: 0, transformOrigin: "0% 50%" }, { scaleX: 1, duration: 0.8, ease: "expo.out" }, 6.2); count("#s13-v1", 0, 30, 6.2, 0.8, (v) => String(Math.round(v)));
blurIn("#s13-r2l", 8.8, 0.2); tl.fromTo("#s13-b2", { scaleX: 0, transformOrigin: "0% 50%" }, { scaleX: 1, duration: 0.9, ease: "expo.out" }, 9.0); count("#s13-v2", 0, 37, 9.0, 0.9, (v) => String(Math.round(v)));
stamp("#s13-zero", 12.72);
blurIn("#s13-pub", 15.1, 0.25);
""")

# ---------- S14: close (ink) ----------
write_scene("s14", f"""
<div id="s14-g" class="abs" style="inset:0;background:#1d1d1b"></div>
<svg id="s14-seal" class="abs" viewBox="0 0 24 24" style="left:1690px;top:120px;width:130px;height:130px"><path fill="#c03f13" d="M12 0l2.4 4.6 5.1-1.2-.9 5.1L23 12l-4.4 3.5.9 5.1-5.1-1.2L12 24l-2.4-4.6-5.1 1.2.9-5.1L1 12l4.4-3.5-.9-5.1 5.1 1.2z"/><circle cx="12" cy="12" r="4.2" fill="#1d1d1b"/></svg>
<div id="s14-name" class="abs d" style="left:170px;top:220px;font-size:250px;color:#e2dedb;letter-spacing:-.065em;text-transform:uppercase">{''.join(f'<span class="l">{c}</span>' for c in "Mela Milap")}</div>
<div id="s14-rule" class="rule" style="left:192px;top:500px;width:1536px;background:#69645f"></div>
<div id="s14-tag" class="abs" style="left:192px;top:530px;font-size:54px;color:#e2dedb;width:1560px;white-space:nowrap">{words("When phones can't help, the crowd becomes the network.")}</div>
<div id="s14-nashik" class="abs d em" style="left:192px;top:640px;font-size:76px">Ready for Nashik 2027</div>
<div id="s14-url" class="abs" style="left:192px;top:750px;font-size:44px;color:#cdc6be;font-style:italic">mela-milap.web.app</div>
""", ".l{display:inline-block;white-space:pre}", """
tl.fromTo("#s14-g", { opacity: 0 }, { opacity: 1, duration: 0.4, ease: "power2.inOut" }, 0);
tl.fromTo("#s14-name .l", { opacity: 0.2, filter: "blur(4px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.2, stagger: 0.06 }, 0.15);
tl.fromTo("#s14-seal", { scale: 0, rotation: -90 }, { scale: 1, rotation: 0, duration: 0.6, ease: "back.out(1.6)" }, 0.6);
strike("#s14-rule", 1.1, 0.5);
inkWords("#s14-tag", 1.36, 0.25, "#5a5753", "#e2dedb");
blurIn("#s14-nashik", 4.8, 0.25);
blurIn("#s14-url", 5.6, 0.25);
""", bg="#1d1d1b")

# ---------- captions (script text, transcript timing) ----------
SENT = [
 ("In 2025, the Maha Kumbh at Prayagraj drew 66 crore visits in 45 days.", 0.1, 7.2), ("The largest gathering in human history.", 7.2, 10.16),
 ("More than 50,000 people were separated from their families.", 10.16, 14.72), ("On a single day, Mauni Amavasya, 8,725 people were reunited at the digital lost-and-found desks alone.", 14.72, 25.44),
 ("And it happens again.", 25.44, 26.96), ("The Simhastha Kumbh at Nashik expects 3 to 20 crore pilgrims.", 26.96, 32.64),
 ("The same problem appears at the Hajj, at stadiums, at festivals, and in floods.", 32.64, 39.04),
 ("The people who get lost are the ones a smartphone can't help.", 39.04, 42.88), ("An 80-year-old who can't read and has no phone.", 42.88, 46.56),
 ("A child.", 46.56, 47.6), ("A pilgrim who only speaks Awadhi or Bhojpuri.", 47.6, 51.2),
 ("Today, a volunteer writes her story by hand.", 51.2, 54.8), ("Ten desks can't see each other's notes.", 54.8, 57.76),
 ("A loudspeaker calls out names for hours.", 57.76, 60.88), ("And a child can be handed to the wrong adult.", 60.95, 64.15),
 ("Why isn't this easy to fix?", 64.15, 66.39), ("An app doesn't help the person who has no phone.", 66.39, 69.51),
 ("Networks slow down at the peak.", 69.51, 71.91), ("In 2025, 5G speeds fell by more than 40% on the busiest days,", 71.91, 77.91),
 ("even after hundreds of extra towers.", 77.91, 80.55), ("Cloud AI needs signal, and every message costs money.", 80.55, 84.79),
 ("And face cameras need internet, infrastructure, and raise privacy worries.", 84.79, 89.75),
 ("Mela Milap works with or without internet, in four steps.", 89.75, 94.47),
 ("One. A wristband at the gate.", 94.47, 97.35), ("Families put a QR band on children and elders,", 97.35, 100.55), ("and keep a card with a secret reunion code.", 100.71, 103.83),
 ("Two. Any phone becomes a beacon.", 103.83, 106.79), ("No signal? Her words become a code on the screen.", 106.79, 110.39),
 ("A volunteer's phone scans it, and carries it to the desk.", 110.39, 113.75),
 ("Three. The desk lends its AI.", 113.99, 117.03), ("One laptop runs Google's Gemini Nano, inside Chrome.", 117.03, 121.26),
 ("Cheap phones with no AI borrow it over local Wi-Fi.", 121.26, 125.1), ("So messy Hindi and Awadhi notes are read on the device.", 125.1, 128.78),
 ("No internet. No cost per message.", 128.78, 131.82),
 ("Four. Match, announce, and hand over.", 131.82, 135.18), ("Simple rules find the match, and show why.", 135.18, 138.14),
 ("The desk announces it on the loudspeaker, in Hindi.", 138.14, 141.9), ("Same band, same person.", 141.9, 144.14),
 ("And she goes home only with her family's code.", 144.14, 147.34),
 ("When the signal returns, Firebase AI Logic matches across every desk in the cloud.", 147.34, 153.34),
 ("We tested it on 50 lost-and-found pairs, in mixed Hindi, Awadhi and Bhojpuri.", 153.34, 160.14),
 ("On-device Nano helped the desk act on 37 families instead of 30,", 160.14, 165.82), ("with zero wrong matches marked likely.", 165.82, 168.46),
 ("And we published what failed.", 168.46, 170.3), ("Mela Milap.", 170.3, 171.66),
 ("When phones can't help, the crowd becomes the network.", 171.66, 175.1), ("Ready for Nashik, 2027.", 175.1, 177.98),
]
groups = []
for text, s, e in SENT:
    ws = text.split(); chunks = []; cur = []
    for w in ws:
        cur.append(w)
        if len(cur) >= 6 or (re.search(r"[,;:?]$", w) and len(cur) >= 3):
            chunks.append(cur); cur = []
    if cur:
        if chunks and len(cur) <= 2: chunks[-1] += cur
        else: chunks.append(cur)
    total = sum(len(" ".join(c)) for c in chunks); t = s
    for c in chunks:
        d = (e - s) * len(" ".join(c)) / total
        groups.append((" ".join(c), round(t, 2), round(t + d, 2))); t += d
cap_html = "\n".join(f'<div id="c{i}" class="cg"><span>{html.escape(g)}</span></div>' for i, (g, s, e) in enumerate(groups))
cap_js = "\n".join(
    f'tl.fromTo("#c{i}", {{opacity:0, visibility:"visible"}}, {{opacity:1, duration:0.12, ease:"power2.out"}}, {s}); '
    f'tl.to("#c{i}", {{opacity:0, duration:0.1, ease:"power2.in"}}, {max(s + 0.15, e - 0.1):.2f}); tl.set("#c{i}", {{visibility:"hidden"}}, {e:.2f});'
    for i, (g, s, e) in enumerate(groups))
with open(os.path.join(ROOT, "compositions", "captions.html"), "w", encoding="utf8") as f:
    f.write(f"""<template>
<style>
{FONTS}
#root{{position:absolute;inset:0;pointer-events:none}}
.cg{{position:absolute;left:0;right:0;bottom:100px;text-align:center;opacity:0;visibility:hidden}}
.cg span{{display:inline-block;max-width:1400px;padding:10px 22px 12px;background:#e2dedb;color:#1d1d1b;font-family:"Source Serif 4",Georgia,serif;font-weight:400;font-size:44px;line-height:1.2;letter-spacing:-.01em;border-radius:3px;box-shadow:inset 0 0 0 2px #1d1d1b}}
</style>
<div id="root" data-composition-id="captions" data-width="1920" data-height="1080">
{cap_html}
</div>
<script>
const tl = gsap.timeline({{ paused: true }});
{cap_js}
window.__timelines["captions"] = tl;
</script>
</template>
""")

# ---------- index ----------
hosts = "\n".join(
    f'      <div id="{sid}" data-composition-id="{sid}" data-composition-src="compositions/{sid}.html" data-start="{a}" data-duration="{round(b - a, 2)}" data-track-index="1" data-track-kind="graphics" data-width="1920" data-height="1080" style="z-index:{i + 1}"></div>'
    for i, (sid, (a, b)) in enumerate(BOUNDS.items()))
with open(os.path.join(ROOT, "index.html"), "w", encoding="utf8") as f:
    f.write(f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * {{ margin: 0; padding: 0; box-sizing: border-box; }}
      html, body {{ margin: 0; width: 1920px; height: 1080px; overflow: hidden; background: #e2dedb; }}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="{TOTAL}" data-width="1920" data-height="1080">
{hosts}
      <div id="captions" data-composition-id="captions" data-composition-src="compositions/captions.html" data-start="0" data-duration="{TOTAL}" data-track-index="2" data-track-kind="captions" data-width="1920" data-height="1080" style="z-index:50"></div>
      <audio id="vo" class="clip" src="assets/voiceover.mp3" data-start="0" data-duration="177.99" data-track-index="3" data-volume="1"></audio>
    </div>
    <script>
      window.__timelines = window.__timelines || {{}};
      window.__timelines["main"] = gsap.timeline({{ paused: true }});
    </script>
  </body>
</html>
""")
print(f"{len(BOUNDS)} scenes, {len(groups)} caption groups, {TOTAL}s")
