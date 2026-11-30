// Live radar scope (canvas). The signature motif of Mela Milap: phones and beacons show up as blips.
//   const r = new Radar(canvas, { color: "#39e1ff" });
//   r.blip({ label: "V-7K2", angle, dist, kind: "phone" }); r.ping(id) // flash a blip and send a pulse to the centre
// Respects prefers-reduced-motion (draws a still scope).
export class Radar {
  constructor(canvas, opts = {}) {
    this.c = canvas; this.g = canvas.getContext("2d");
    this.color = opts.color || "#BFD6F6"; this.accent = opts.accent || "#60A5FA";
    this.rings = opts.rings ?? 4; this.speed = opts.speed ?? 0.9;          // radians per second
    this.labels = opts.labels ?? true; this.center = opts.center || null;   // label at the centre ("DESK")
    this.blips = new Map(); this.pulses = [];
    this.a = 0; this.t0 = performance.now();
    this.still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.resize(); new ResizeObserver(() => this.resize()).observe(canvas);
    this.loop = this.loop.bind(this); requestAnimationFrame(this.loop);
  }
  resize() {
    const d = devicePixelRatio || 1, r = this.c.getBoundingClientRect();
    this.w = r.width; this.h = r.height; this.c.width = r.width * d; this.c.height = r.height * d; this.g.setTransform(d, 0, 0, d, 0, 0);
  }
  // A blip at a stable spot derived from its id, unless angle/dist are given.
  blip(b) {
    const h = [...String(b.id)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
    const prev = this.blips.get(b.id);
    this.blips.set(b.id, { angle: (h % 628) / 100, dist: 0.35 + ((h >> 10) % 55) / 100, born: performance.now(), ...prev, ...b, seen: performance.now() });
  }
  remove(id) { this.blips.delete(id); }
  // Flash a blip and send a packet travelling to the centre.
  ping(id) {
    const b = this.blips.get(id); if (!b) return;
    b.flash = performance.now(); this.pulses.push({ from: b, t: performance.now() });
  }
  loop(now) {
    const dt = (now - (this.last || now)) / 1000; this.last = now;
    if (!this.still) this.a = (this.a + dt * this.speed) % (Math.PI * 2);
    this.draw(now); requestAnimationFrame(this.loop);
  }
  draw(now) {
    const { g, w, h } = this; const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 6;
    g.clearRect(0, 0, w, h);
    // grid
    g.strokeStyle = this.rgba(0.14); g.lineWidth = 1;
    for (let i = 1; i <= this.rings; i++) { g.beginPath(); g.arc(cx, cy, (R * i) / this.rings, 0, Math.PI * 2); g.stroke(); }
    g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
    g.strokeStyle = this.rgba(0.07);
    for (let k = 0; k < 12; k++) { const t = (k * Math.PI) / 6; g.beginPath(); g.moveTo(cx + Math.cos(t) * R * 0.92, cy + Math.sin(t) * R * 0.92); g.lineTo(cx + Math.cos(t) * R, cy + Math.sin(t) * R); g.stroke(); }
    // sweep with a fading trail
    if (!this.still) {
      const trail = 1.1;
      const grad = g.createConicGradient(this.a - trail, cx, cy);
      grad.addColorStop(0, this.rgba(0)); grad.addColorStop(trail / (Math.PI * 2), this.rgba(0.16)); grad.addColorStop(trail / (Math.PI * 2) + 0.0001, this.rgba(0));
      g.fillStyle = grad; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, this.a - trail, this.a); g.closePath(); g.fill();
      g.strokeStyle = this.rgba(0.85); g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(this.a) * R, cy + Math.sin(this.a) * R); g.stroke();
    }
    // pulses travelling to the centre
    this.pulses = this.pulses.filter((p) => now - p.t < 1100);
    for (const p of this.pulses) {
      const k = (now - p.t) / 1100, x0 = cx + Math.cos(p.from.angle) * p.from.dist * R, y0 = cy + Math.sin(p.from.angle) * p.from.dist * R;
      const x = x0 + (cx - x0) * k, y = y0 + (cy - y0) * k;
      g.strokeStyle = this.rgba(0.35 * (1 - k)); g.setLineDash([3, 4]); g.beginPath(); g.moveTo(x0, y0); g.lineTo(cx, cy); g.stroke(); g.setLineDash([]);
      g.fillStyle = this.accentRgba(1 - k * 0.5); g.beginPath(); g.arc(x, y, 3.5, 0, Math.PI * 2); g.fill();
      if (k > 0.85) { g.strokeStyle = this.accentRgba((1 - k) * 4); g.beginPath(); g.arc(cx, cy, 10 + (k - 0.85) * 120, 0, Math.PI * 2); g.stroke(); }
    }
    // blips: bright when the sweep passes, then fade
    for (const b of this.blips.values()) {
      const x = cx + Math.cos(b.angle) * b.dist * R, y = cy + Math.sin(b.angle) * b.dist * R;
      let since = ((this.a - b.angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      let glow = this.still ? 0.8 : Math.max(0.25, 1 - since / 4);
      const flash = b.flash && now - b.flash < 1600 ? 1 - (now - b.flash) / 1600 : 0;
      const col = b.kind === "beacon" ? this.accentRgba.bind(this) : this.rgba.bind(this);
      g.fillStyle = col(0.18 * glow + flash * 0.3); g.beginPath(); g.arc(x, y, 9 + flash * 10, 0, Math.PI * 2); g.fill();
      g.fillStyle = col(glow); g.beginPath(); g.arc(x, y, 3.5, 0, Math.PI * 2); g.fill();
      if (flash) { g.strokeStyle = col(flash); g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 6 + (1 - flash) * 22, 0, Math.PI * 2); g.stroke(); }
      if (this.labels && b.label) { g.fillStyle = this.rgba(0.35 + glow * 0.5); g.font = "600 11px system-ui, \"Segoe UI\", Roboto, sans-serif"; g.fillText(b.label, x + 8, y - 6); }
    }
    // centre
    g.fillStyle = this.accentRgba(1); g.beginPath(); g.arc(cx, cy, 4.5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = this.accentRgba(0.5 + 0.5 * Math.sin(now / 400)); g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, 9, 0, Math.PI * 2); g.stroke();
    if (this.center) { g.fillStyle = this.rgba(0.7); g.font = "700 11px system-ui, \"Segoe UI\", Roboto, sans-serif"; g.textAlign = "center"; g.fillText(this.center, cx, cy + 24); g.textAlign = "start"; }
  }
  rgba(a) { return this.hexA(this.color, a); }
  accentRgba(a) { return this.hexA(this.accent, a); }
  hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a))})`; }
}
