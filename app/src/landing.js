// Landing page motion: a radar where reports keep arriving at the desk, and a looping walk-through of one reunion.
import { Radar } from "./radar.js";
import { icon, hydrateIcons } from "./icons.js";

hydrateIcons();
const radar = new Radar(document.getElementById("radar"), { center: "DESK", speed: 0.8 });
const calls = ["V-7K2", "V-72T", "V-Q9M", "V-3HD", "V-P4X"];
calls.forEach((c) => radar.blip({ id: c, label: c }));
let n = 0;
setInterval(() => {
  n++;
  if (n % 3 === 0) {           // a pilgrim beacon appears, then is carried in by a volunteer
    const id = `P-${n}`;
    radar.blip({ id, label: "PILGRIM", kind: "beacon" });
    radar.ping(id);
    setTimeout(() => radar.remove(id), 5000);
  } else radar.ping(calls[n % calls.length]);
}, 1700);

// One reunion, told in four beats.
const STEPS = [
  ["YOU", "Kamla's phone", "Kamla's phone has no signal. It turns her words into a beacon code.", "Nothing is sent over the internet."],
  ["VOLUNTEER", "V-72T", "A volunteer in an orange vest scans the code and carries it.", "The phone adds its call sign: PILGRIM → V-72T."],
  ["DESK", "Sector 4", "At the desk Wi-Fi it hands over. The laptop's Gemini Nano reads the Awadhi note.", "Age 80 · woman · Bahraich · red saree · grandson Sunil."],
  ["MATCH", "Likely", "Sunil reported her missing an hour ago. Likely match: the loudspeaker calls him in Hindi.", "He shows his family card. Code 8531 matches. Reunited."],
];
let step = 0;
function render() {
  const track = document.getElementById("track");
  track.innerHTML = `<div class="fill" style="width:${step * 25}%"></div>` + STEPS.map(([name, who], i) =>
    `<div class="node ${i <= step ? "lit" : ""} ${i === step + 1 ? "now" : ""}"><span class="dot">${icon("check", 14)}</span><span class="name">${name}</span><span class="who">${who}</span></div>`).join("");
  document.getElementById("loopMsg").textContent = STEPS[step][2];
  document.getElementById("loopSub").textContent = STEPS[step][3];
  step = (step + 1) % STEPS.length;
}
render();
setInterval(render, 3200);
