// All model calls go through Firebase AI Logic. Firebase files are stored in /vendor so the app loads with no internet.
//  - extractOnDevice: Gemini Nano in THIS browser (InferenceMode.ONLY_ON_DEVICE). Used by the desk, and by a phone that has Nano.
//  - extractInCloud:  cloud Gemini (InferenceMode.ONLY_IN_CLOUD). Used only when there is signal.
//  - secondLook:      cloud Gemini re-reads two "maybe" reports from different desks and says same person / not / unsure.
import { initializeApp } from "../vendor/firebase-app.js";
import { initializeAppCheck, ReCaptchaV3Provider } from "../vendor/firebase-app-check.js";
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } from "../vendor/firebase-ai.js";
import { firebaseConfig, recaptchaSiteKey, appCheckDebugToken, debugTokenOnLiveSite, CLOUD_MODEL } from "./firebase-config.js";
import { FIELDS_SCHEMA, EXTRACT_PROMPT, NANO_LINE_PROMPT, normalizeFields, mergeRaw } from "./core/fields.js";
import { rulesExtract } from "./core/rules-extract.js";

export let app = null;
let ai = null;
try {
  app = initializeApp(firebaseConfig);
  const local = ["localhost", "127.0.0.1"].includes(location.hostname);
  if (appCheckDebugToken && (local || debugTokenOnLiveSite)) self.FIREBASE_APPCHECK_DEBUG_TOKEN = appCheckDebugToken;
  initializeAppCheck(app, { provider: new ReCaptchaV3Provider(recaptchaSiteKey || "debug-only"), isTokenAutoRefreshEnabled: true });
  ai = getAI(app, { backend: new GoogleAIBackend() });
} catch (e) { console.warn("Firebase not ready:", e); }

const parseJSON = (s) => { const m = String(s).match(/\{[\s\S]*\}/); return JSON.parse(m ? m[0] : s); };

export async function nanoStatus() {
  if (!("LanguageModel" in self)) return "missing";
  try { return await self.LanguageModel.availability({ expectedInputs: [{ type: "text", languages: ["en"] }], expectedOutputs: [{ type: "text", languages: ["en"] }] }); }
  catch { try { return await self.LanguageModel.availability(); } catch { return "unavailable"; } }
}

// One Nano call at a time on this device: a second phone waits in line instead of failing.
let chain = Promise.resolve();
const oneAtATime = (fn) => { const p = chain.then(fn, fn); chain = p.catch(() => {}); return p; };

// Nano reads the note into one short English line (no JSON schema: much faster on a laptop), plain code parses that line,
// and the result only fills fields that plain code could not read from the original note.
export function extractOnDevice(text, kind, timeoutMs = 30000) {
  return oneAtATime(async () => {
    if ((await nanoStatus()) !== "available") throw new Error("NANO_UNAVAILABLE");
    const t0 = performance.now();
    const ac = new AbortController(); const timer = setTimeout(() => ac.abort(), timeoutMs);
    let line;
    try {
      if (ai) {
        const model = getGenerativeModel(ai, { mode: InferenceMode.ONLY_ON_DEVICE, onDeviceParams: {
          createOptions: { signal: ac.signal }, promptOptions: { signal: ac.signal } } });
        const r = await model.generateContent(NANO_LINE_PROMPT(text, kind));
        if (r.response.inferenceSource && r.response.inferenceSource !== "on_device") throw new Error("LEFT_DEVICE"); // tripwire
        line = r.response.text();
      } else {
        const s = await self.LanguageModel.create({ signal: ac.signal });
        line = await s.prompt(NANO_LINE_PROMPT(text, kind), { signal: ac.signal });
        s.destroy();
      }
    } catch (e) { if (ac.signal.aborted) throw new Error("NANO_TIMEOUT"); throw e; }
    finally { clearTimeout(timer); ac.abort(); }
    line = String(line).split(/\r?\n/).find((l) => l.trim()) || "";
    const raw = mergeRaw(rulesExtract(text), rulesExtract(line.replace(/\?/g, " ")));
    return { fields: normalizeFields(raw, kind), ms: Math.round(performance.now() - t0), line: line.trim() };
  });
}

export async function extractInCloud(text, kind) {
  if (!ai) throw new Error("CLOUD_NOT_CONFIGURED");
  if (!navigator.onLine) throw new Error("OFFLINE");
  const t0 = performance.now();
  const model = getGenerativeModel(ai, { mode: InferenceMode.ONLY_IN_CLOUD, inCloudParams: { model: CLOUD_MODEL,
    generationConfig: { responseMimeType: "application/json", responseSchema: FIELDS_SCHEMA } } });
  const r = await model.generateContent(EXTRACT_PROMPT(text, kind));
  // Same rule as on the device: plain code first, the model fills gaps.
  return { fields: normalizeFields(mergeRaw(rulesExtract(text), parseJSON(r.response.text())), kind), ms: Math.round(performance.now() - t0) };
}

const SECOND_LOOK_SCHEMA = { type: "object", properties: {
  verdict: { type: "string", enum: ["same", "different", "unsure"] }, reason: { type: "string" } }, required: ["verdict", "reason"] };

export async function secondLook(lostText, foundText) {
  if (!ai || !navigator.onLine) throw new Error("OFFLINE");
  const model = getGenerativeModel(ai, { mode: InferenceMode.ONLY_IN_CLOUD, inCloudParams: { model: CLOUD_MODEL,
    generationConfig: { responseMimeType: "application/json", responseSchema: SECOND_LOOK_SCHEMA } } });
  const prompt = `Two lost-and-found desks at the Kumbh Mela wrote these notes. Could they be the SAME person?
Notes may mix Hindi, Awadhi, Bhojpuri, English; ages are guesses; spellings vary. Say "unsure" unless the notes clearly agree or clearly conflict.
A family reported missing: """${lostText}"""
A volunteer found: """${foundText}"""
Answer with verdict and a one-sentence reason a desk volunteer can check.`;
  const r = await model.generateContent(prompt);
  return parseJSON(r.response.text());
}
