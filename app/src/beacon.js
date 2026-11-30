// Beacon packets: how a report hops between phones with no internet.
// Pilgrim phone shows a QR ("MMB1:...") -> a volunteer phone scans it, carries it, and forwards it to the desk
// (or shows it again so another volunteer can carry it further). The volunteer shows a reply QR ("MMR1:...") back.
import { deflate, inflate } from "./link-rtc.js";

export const KINDS = { lost: "lost", found: "found", self: "found" };   // "I am lost" is a found-type report: a person who needs their family

export async function encodeBeacon(p) {
  const slim = { v: 1, id: p.id, k: p.k, t: String(p.t).slice(0, 600), at: p.at, h: (p.h || []).slice(-6) };
  return "MMB1:" + await deflate(JSON.stringify(slim));
}
// As a link, so a volunteer can also scan it with the phone's normal camera app: it opens the volunteer screen with the beacon.
export async function beaconUrl(p) {
  const base = new URL("index.html", location.href).href;
  return `${base}#beacon=${(await encodeBeacon(p)).slice(5)}`;
}
export async function decodeBeacon(s) {
  const m = String(s).match(/(?:MMB1:|beacon=)([A-Za-z0-9_-]+)/); if (!m) return null;
  const p = JSON.parse(await inflate(m[1]));
  return p && p.v === 1 && p.id && p.t ? p : null;
}
export async function encodeReply(r) { return "MMR1:" + await deflate(JSON.stringify({ v: 1, ...r })); }
export async function decodeReply(s) {
  const m = String(s).match(/MMR1:([A-Za-z0-9_-]+)/); if (!m) return null;
  return JSON.parse(await inflate(m[1]));
}
export const newBeaconId = () => "B" + Date.now().toString(36).toUpperCase().slice(-5) + Math.random().toString(36).slice(2, 4).toUpperCase();

// A short call sign for this phone, e.g. "V-7K2": shown in the hop path.
export function callSign(prefix) {
  const key = `melaMilap.callsign.${prefix}`;
  let c = localStorage.getItem(key);
  if (!c) { c = `${prefix}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`; localStorage.setItem(key, c); }
  return c;
}

// Camera QR scanner. Uses the phone's built-in detector (Android Chrome) or jsQR (needs /vendor/jsQR.js loaded).
// Camera needs a secure page (HTTPS or localhost). Returns stop().
export async function startScanner(video, onText, { facingMode = "environment" } = {}) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode } });
  video.srcObject = stream; video.setAttribute("playsinline", ""); video.muted = true; await video.play();
  const detector = "BarcodeDetector" in self ? new self.BarcodeDetector({ formats: ["qr_code"] }) : null;
  const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true });
  let on = true;
  (async () => {
    while (on) {
      await new Promise((r) => setTimeout(r, 200));
      if (!video.videoWidth) continue;
      let text = null;
      try {
        if (detector) text = (await detector.detect(video))[0]?.rawValue;
        else if (self.jsQR) { c.width = video.videoWidth; c.height = video.videoHeight; g.drawImage(video, 0, 0); const img = g.getImageData(0, 0, c.width, c.height); text = self.jsQR(img.data, c.width, c.height)?.data; }
      } catch {}
      if (text && (await onText(text)) === true) break;
    }
  })();
  return () => { on = false; stream.getTracks().forEach((t) => t.stop()); video.srcObject = null; };
}
