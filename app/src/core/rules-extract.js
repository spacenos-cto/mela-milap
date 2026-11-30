// Plain-code field extractor: the floor when no model is reachable at all (no own Nano, no desk, no signal).
// Keyword rules only. It is also the "code only" baseline in the study.
import { DISTRICTS, COLOURS, GARMENTS, FEMALE, MALE, RELATIONS } from "./aliases.js";

const words = (t) => t.toLowerCase().replace(/[.,;:!?()"'\/-]/g, " ").split(/\s+/).filter(Boolean);
const has = (ws, list) => list.some((w) => (w.includes(" ") ? ws.join(" ").includes(w) : ws.includes(w)));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const STOP = new Set(["ko", "ka", "ki", "ke", "hai", "hain", "the", "a", "an", "is", "was", "se", "me", "mein", "and", "aur", "naam", "name",
  "son", "beta", "beti", "pati", "unka", "uska", "inka", "mera", "meri", "hamar", "hamaar", "humra", "dhundh", "khoj", "khoja", "rahi", "raha",
  "looking", "for", "amma", "dadi", "nani", "baba", "ji", "saal", "sal", "years", "year", "old", "from", "village", "gaon", "jila", "district"]);

// Number words people say for ages (Hindi/Awadhi/Bhojpuri and English).
const NUM_WORDS = { baarah: 12, barah: 12, pandrah: 15, solah: 16, bees: 20, tees: 30, chalis: 40, pachas: 50, pachpan: 55,
  painsath: 65, sattar: 70, pachattar: 75, pachhattar: 75, assi: 80, pachasi: 85, nabbe: 90, "पचपन": 55, "साठ": 60, "सत्तर": 70,
  "पचहत्तर": 75, "अस्सी": 80, "नब्बे": 90, ten: 10, twelve: 12, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80,
  ninety: 90, "fifty-five": 55, "sixty-five": 65, "sixty-eight": 68, "seventy-five": 75, "eighty-five": 85 };

export function rulesExtract(text) {
  let t = String(text || "");
  for (const [w, n] of Object.entries(NUM_WORDS)) t = t.replace(new RegExp(`(^|[\\s,])${w}(?=[\\s,.।]|$)`, "gi"), `$1${n}`);
  const ws = words(t);
  const out = { person_name: "", gender: "unknown", age: 0, home_district: "", clothes_colours: [], clothes_items: [], family_name: "", family_relation: "unknown" };

  // Age: "70 saal", "age 70", "70 years", "umar 70", "lagbhag 65"
  const age = t.match(/(\d{1,3})\s*(saal|sal|years?|yrs?|baras|बरस|साल)/i) || t.match(/(?:age|umar|umr|aayu|lagbhag|approx\.?|about)\s*(\d{1,3})/i);
  const range = t.match(/(\d{1,3})\s*(?:-|to|se)\s*(\d{1,3})/i);   // "60-65" -> 63
  if (range && +range[2] >= +range[1] && +range[2] - +range[1] <= 15) out.age = Math.round((+range[1] + +range[2]) / 2);
  else if (age) out.age = Number(age[1]);
  else { const bare = t.match(/(?:^|[\s,])(\d{1,3})(?:\s*\+|\s*ish)?(?=[\s,.]|$)/); if (bare && +bare[1] > 0 && +bare[1] < 110) out.age = Number(bare[1]); }

  // Gender: check who the PERSON is; the first gendered word usually describes them.
  const fIdx = ws.findIndex((w) => FEMALE.includes(w)), mIdx = ws.findIndex((w) => MALE.includes(w));
  if (fIdx >= 0 && (mIdx < 0 || fIdx < mIdx)) out.gender = "female";
  else if (mIdx >= 0) out.gender = "male";
  // Weak fallback: Hindi verb endings when the person speaks about themselves ("main aayi thi" = woman, "main aaya tha" = man).
  if (out.gender === "unknown" && /\b(main|mai|मैं)\b/i.test(t)) {
    if (/\b(aayi|ayi|gayi|gai|rahi|thi|hoon gayi|khoi|bichhdi)\b|आई|गई|थी/i.test(t)) out.gender = "female";
    else if (/\b(aaya|aya|gaya|raha|tha|khoya|bichhda)\b|आया|गया|था/i.test(t)) out.gender = "male";
  }

  for (const [canon, list] of Object.entries(DISTRICTS)) if (has(ws, list) || list.some((a) => /[^\x00-\x7f]/.test(a) && t.includes(a))) { out.home_district = canon; break; }
  for (const [canon, list] of Object.entries(COLOURS)) if (has(ws, list)) out.clothes_colours.push(canon);
  for (const [canon, list] of Object.entries(GARMENTS)) if (has(ws, list)) out.clothes_items.push(canon);

  // Person name: "naam Sita", "name is Sita", "Sita naam", "called Sita"
  const nm = t.match(/(?:naam|name is|name|called|named)\s*(?:hai\s*)?([A-Z][a-z]+)/) || t.match(/([A-Z][a-z]+)\s+naam/);
  if (nm && !STOP.has(nm[1].toLowerCase())) out.person_name = nm[1];
  // "my mother Sita", "meri dadi Kamla", "hamaar babuji Ram": the family describes the missing person by relation + name.
  const allRel = Object.values(RELATIONS).flat().concat(["dadi", "nani", "dada", "nana", "babuji", "maai", "mai", "saas", "grandmother", "grandfather", "mother-in-law"]);
  const mine = t.match(new RegExp(`\\b(?:my|meri|mera|mere|hamaar|hamar|hamaari)\\s+(?:${allRel.join("|")})\\s+([A-Z][a-z]+)`, "i"));
  if (!out.person_name && mine && /^[A-Z]/.test(mine[1]) && !STOP.has(mine[1].toLowerCase())) out.person_name = mine[1];
  // The lost person writing themselves: "I am Sita", "Main Sita, 72 saal".
  const self_ = t.match(/\b(?:I am|I'm|main|mai)\s+([A-Z][a-z]+)/);
  if (!out.person_name && self_ && !STOP.has(self_[1].toLowerCase())) out.person_name = self_[1];

  // Family member: "<relation> <Name>" or "<Name> <relation>"
  for (const [canon, list] of Object.entries(RELATIONS)) {
    for (const r of list) {
      const re1 = new RegExp(`\\b${r}\\s+([A-Z][a-z]+)`, "i"), re2 = new RegExp(`\\b([A-Z][a-z]+)\\s+(?:ko\\s+)?\\(?${r}\\b`, "i");
      const m = t.match(re1) || t.match(re2);
      if (m && /^[A-Z]/.test(m[1]) && !STOP.has(m[1].toLowerCase()) && m[1] !== out.person_name) {
        out.family_name = cap(m[1].toLowerCase()); out.family_relation = canon; break;
      }
    }
    if (out.family_name) break;
  }
  return out;
}
