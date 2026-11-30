// Wristbands and family cards, made at the entry gate before anyone is lost.
//  Wristband (worn by the child/elder):  MMW1 = { id, name, age, g, home, wear, fam, rel }  -> no secret on it
//  Family card (kept by the family):     MMF1 = band data + 4-digit reunion code           -> proves who may take the person home
// Both are QR codes that work with no internet: everything the desk needs is inside the code.
import { deflate, inflate } from "./link-rtc.js";
import { rulesExtract } from "./core/rules-extract.js";

const ALPH = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";      // no 0/O/1/I confusion when read aloud
export const newBandId = () => "MM-" + Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => ALPH[b % ALPH.length]).join("");
export const newReunionCode = () => String(1000 + (crypto.getRandomValues(new Uint16Array(1))[0] % 9000));

const pick = (b) => ({ v: 1, id: b.id, name: b.name || "", age: Number(b.age) || 0, g: b.g || "", home: b.home || "", wear: b.wear || "", fam: b.fam || "", rel: b.rel || "" });

export async function encodeBand(b) { return "MMW1:" + await deflate(JSON.stringify(pick(b))); }
export async function encodeFamily(b) { return "MMF1:" + await deflate(JSON.stringify({ ...pick(b), code: b.code })); }
const dec = (tag) => async (s) => {
  const m = String(s).match(new RegExp(`(?:${tag}:|${tag === "MMW1" ? "band" : "family"}=)([A-Za-z0-9_-]+)`)); if (!m) return null;
  const p = JSON.parse(await inflate(m[1])); return p && p.v === 1 && p.id ? p : null;
};
export const decodeBand = dec("MMW1");
export const decodeFamily = dec("MMF1");

// As links, so any phone camera app opens the right screen.
export async function bandUrl(b) { return `${new URL("index.html", location.href).href}#band=${(await encodeBand(b)).slice(5)}`; }
export async function familyUrl(b) { return `${new URL("desk.html", location.href).href}#family=${(await encodeFamily(b)).slice(5)}`; }

// Band data -> the raw field shape the matcher reads (same as the AI/rules extractors produce).
export function bandToRaw(b) {
  return { person_name: b.name, gender: b.g === "f" ? "female" : b.g === "m" ? "male" : "unknown", age: b.age || 0, home_district: b.home,
    clothes_colours: b.wear ? rulesExtract(b.wear).clothes_colours : [], clothes_items: b.wear ? rulesExtract(b.wear).clothes_items : [],
    family_name: b.fam, family_relation: b.rel || "unknown" };
}
export const relLabel = { son: "son", daughter: "daughter", husband: "husband", wife: "wife", grandson: "grandson", granddaughter: "granddaughter", father: "father", mother: "mother", brother: "brother", other: "family" };
export function bandText(b, kind) {
  const who = `${b.name || "Unknown"}${b.age ? `, ${b.age}` : ""}${b.g ? `, ${b.g === "f" ? "female" : "male"}` : ""}${b.home ? `, from ${b.home}` : ""}${b.wear ? `. Wearing ${b.wear}` : ""}.`;
  return kind === "found" ? `Wristband ${b.id} scanned. ${who} Family: ${relLabel[b.rel] || "family"} ${b.fam || "?"}.`
    : `Family card ${b.id}. Missing: ${who} Reported by ${relLabel[b.rel] || "family"} ${b.fam || "?"}.`;
}
