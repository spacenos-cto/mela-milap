// Link B: WebRTC data channel between the desk laptop and a volunteer phone, set up with QR codes only.
// No internet, no signalling server, no STUN/TURN: both devices are on the same Wi-Fi or hotspot, so host ICE candidates are enough.
// The offer/answer is compressed (deflate) and base64url-encoded so it fits in one QR code.

const RTC_CONFIG = { iceServers: [] };

export async function deflate(str) {
  const cs = new Blob([str]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  const buf = new Uint8Array(await new Response(cs).arrayBuffer());
  let bin = ""; buf.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export async function inflate(code) {
  const bin = atob(code.replace(/-/g, "+").replace(/_/g, "/"));
  const buf = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const ds = new Blob([buf]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return await new Response(ds).text();
}

// Drop SDP lines a data channel never needs, to keep the QR small.
const slim = (sdp) => sdp.split("\r\n").filter((l) => l && !/^a=(extmap-allow-mixed|msid-semantic)/.test(l)).join("\r\n") + "\r\n";

export async function encodeDesc(desc) { return deflate(JSON.stringify({ t: desc.type, s: slim(desc.sdp) })); }
export async function decodeDesc(code) { const { t, s } = JSON.parse(await inflate(code.trim())); return { type: t, sdp: s }; }

function gathered(pc, ms = 4000) {
  return new Promise((ok) => {
    if (pc.iceGatheringState === "complete") return ok();
    const done = () => { if (pc.iceGatheringState === "complete") { pc.removeEventListener("icegatheringstatechange", done); ok(); } };
    pc.addEventListener("icegatheringstatechange", done);
    setTimeout(ok, ms); // enough candidates by now on a LAN
  });
}

// ---------- Desk side (the lender) ----------
// onRequest(msg) -> Promise<result>. Returns {code, accept(answerCode), pc}.
export async function createLender(onRequest, onState) {
  const pc = new RTCPeerConnection(RTC_CONFIG);
  const dc = pc.createDataChannel("nano", { ordered: true });
  dc.onopen = () => onState?.("open");
  dc.onclose = () => onState?.("closed");
  dc.onmessage = async (ev) => {
    let msg; try { msg = JSON.parse(ev.data); } catch { return; }
    if (msg.type !== "ask") return;
    try { dc.send(JSON.stringify({ type: "answer", id: msg.id, result: await onRequest({ ...msg, link: "webrtc" }) })); }
    catch (e) { dc.send(JSON.stringify({ type: "answer", id: msg.id, error: String(e.message || e) })); }
  };
  pc.onconnectionstatechange = () => onState?.(pc.connectionState);
  await pc.setLocalDescription(await pc.createOffer());
  await gathered(pc);
  const code = await encodeDesc(pc.localDescription);
  return { code, pc, accept: async (answerCode) => pc.setRemoteDescription(await decodeDesc(answerCode)) };
}

// ---------- Phone side (the borrower) ----------
// Returns {answerCode, ready: Promise, ask(payload) -> Promise<result>, isOpen()}.
export async function joinLender(offerCode, onState) {
  const pc = new RTCPeerConnection(RTC_CONFIG);
  const waiting = new Map();
  let dc = null, openResolve;
  const ready = new Promise((ok) => (openResolve = ok));
  pc.ondatachannel = (ev) => {
    dc = ev.channel;
    dc.onopen = () => { onState?.("open"); openResolve(); };
    dc.onclose = () => onState?.("closed");
    dc.onmessage = (m) => {
      const msg = JSON.parse(m.data); const w = waiting.get(msg.id); if (!w) return;
      waiting.delete(msg.id); clearTimeout(w.timer); msg.error ? w.no(new Error(msg.error)) : w.ok(msg.result);
    };
  };
  pc.onconnectionstatechange = () => onState?.(pc.connectionState);
  await pc.setRemoteDescription(await decodeDesc(offerCode));
  await pc.setLocalDescription(await pc.createAnswer());
  await gathered(pc);
  const answerCode = await encodeDesc(pc.localDescription);
  const isOpen = () => dc?.readyState === "open";
  const ask = (payload, timeoutMs = 60000) => new Promise((ok, no) => {
    if (!isOpen()) return no(new Error("LINK_CLOSED"));
    const id = Math.random().toString(36).slice(2, 10);
    const timer = setTimeout(() => { waiting.delete(id); no(new Error("DESK_TIMEOUT")); }, timeoutMs);
    waiting.set(id, { ok, no, timer });
    dc.send(JSON.stringify({ type: "ask", id, ...payload }));
  });
  return { answerCode, ready, ask, isOpen, pc };
}
