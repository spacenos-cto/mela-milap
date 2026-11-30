// One report = one person who is lost (reported by family) or found (brought to a desk by a volunteer).
// The AI (Nano, borrowed Nano or cloud) only fills these fields. Plain code does all matching.
import { DISTRICTS, COLOURS, GARMENTS, RELATIONS, canonical } from "./aliases.js";

// JSON schema given to Gemini Nano / cloud Gemini as the response constraint.
export const FIELDS_SCHEMA = {
  type: "object",
  properties: {
    person_name: { type: "string", description: "Name of the lost/found person, romanised (Latin letters). Empty if not said." },
    gender: { type: "string", enum: ["female", "male", "unknown"] },
    age: { type: "number", description: "Age in years of the lost/found person. 0 if not said." },
    home_district: { type: "string", description: "Home district or town, romanised. Empty if not said." },
    clothes_colours: { type: "array", items: { type: "string" }, description: "Colours of clothes in English, e.g. green" },
    clothes_items: { type: "array", items: { type: "string" }, description: "Clothes in English, e.g. saree, dhoti, shawl" },
    family_name: { type: "string", description: "Name of the family member mentioned (who reported, or who they are looking for), romanised. Empty if none." },
    family_relation: { type: "string", enum: ["son", "daughter", "husband", "wife", "grandson", "granddaughter", "mother", "father", "brother", "daughterinlaw", "other", "unknown"],
      description: "How that family member is related TO the lost/found person." },
  },
  required: ["person_name", "gender", "age", "home_district", "clothes_colours", "clothes_items", "family_name", "family_relation"],
};

export const EXTRACT_PROMPT = (text, kind) => `You help a lost-and-found desk at the Kumbh Mela in India.
Read this ${kind === "lost" ? "report from a family whose relative is missing" : "note from a volunteer about a person they found"}.
It may be in Hindi, Awadhi, Bhojpuri, English or a mix. Fill the fields about the ${kind === "lost" ? "MISSING" : "FOUND"} person.
Write names and places in Latin letters. Use English words for colours and clothes. Do not guess: leave a field empty, 0 or "unknown" if the note does not say it.
family_relation is how the family member is related to the ${kind} person (if the note says "looking for son Ramesh", family_name is Ramesh and family_relation is son).
Note: """${text}"""`;

// Make whatever the model returned safe and canonical.
export function normalizeFields(raw, kind) {
  const r = raw || {};
  const colours = [...new Set((r.clothes_colours || []).map((c) => canonical(COLOURS, c) || null).filter(Boolean))];
  const items = [...new Set((r.clothes_items || []).map((c) => canonical(GARMENTS, c) || null).filter(Boolean))];
  const age = Number(r.age) > 0 && Number(r.age) < 110 ? Math.round(Number(r.age)) : null;
  const g = String(r.gender || "").toLowerCase();
  const rel = canonical(RELATIONS, r.family_relation) || null;
  return {
    kind,
    name: cleanName(r.person_name),
    gender: g.startsWith("f") ? "f" : g.startsWith("m") ? "m" : null,
    age,
    home: canonical(DISTRICTS, r.home_district) || (r.home_district ? String(r.home_district).toLowerCase().trim() || null : null),
    colours,
    items,
    family: { name: cleanName(r.family_name), relation: rel },
    soft: Array.isArray(r._soft) ? r._soft : [],   // fields a model guessed (see mergeRaw)
  };
}

function cleanName(n) {
  const s = String(n || "").trim();
  if (!s || /^(unknown|none|n\/a|not (said|given|known)|-)$/i.test(s)) return null;
  return s;
}

// Nano's job (fast path, no JSON schema: a schema made each read ~3x slower in our test, ~19 s vs ~6 s):
// rewrite a messy note into one short English "desk line" that the plain-code reader understands.
export const NANO_LINE_PROMPT = (text, kind) => `Rewrite this Kumbh Mela lost-and-found note as ONE short English line in exactly this pattern:
<female|male|?>, <age as a number or ?> years, from <home district or ?>, wearing <colours and clothes in English or ?>, name <the ${kind} person's own name or ?>, family <relation word> <Name or ?>
The note is about a ${kind === "found" ? "person a volunteer FOUND" : "MISSING person, written by their family"}. "family" is the relative named in the note and how they are related to the ${kind} person (son, daughter, husband, wife, grandson, father, mother, brother).
Numbers may be words: sattar=70, assi=80, pachattar=75. Copy only what the note says; write ? for anything it does not say. Write nothing else.
Note: ${text}`;

// Plain code reads the note first; Nano's line only fills what code left empty. Nano can't overrule code.
export function mergeRaw(codeRaw, nanoRaw) {
  // Fields the model filled are marked "soft": they can add points to a match but never block or lower one.
  const out = { ...codeRaw, _soft: [] };
  for (const k of Object.keys(nanoRaw || {})) {
    if (k === "_soft") continue;
    const c = codeRaw[k], n = nanoRaw[k];
    const empty = c == null || c === "" || c === 0 || c === "unknown" || (Array.isArray(c) && !c.length);
    const nEmpty = n == null || n === "" || n === 0 || n === "unknown" || (Array.isArray(n) && !n.length);
    if (empty && !nEmpty) { out[k] = n; out._soft.push(k); }
  }
  return out;
}
