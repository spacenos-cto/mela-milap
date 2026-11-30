// Plain-code matcher: lost report vs found report. No AI here, so every match can be explained line by line.
// Weights and thresholds can be overridden from Remote Config (key "match_config").
export const DEFAULT_CONFIG = { strong: 7, maybe: 4, maxAgeGap: 12 };

// "Ramesh Kumar" / "Rames" / "RAMESH" -> "ramesh"; "Seeta" ~ "Sita"; "Shyamlal" -> "syamlal".
export function nameKey(name, whole = false) {
  if (!name) return null;
  let s = String(name).toLowerCase().normalize("NFKD").replace(/[^a-z\s]/g, " ").trim();
  const parts = s.replace(/(ji|kumar|devi|prasad|bai|ben|shri|smt|sri)/g, " ").trim().split(/\s+/).filter(Boolean);
  s = whole ? parts.join("") : parts[0] || "";
  s = s.replace(/sh/g, "s").replace(/ee/g, "i").replace(/oo/g, "u").replace(/aa/g, "a").replace(/w/g, "v")
    .replace(/ph/g, "f").replace(/(.)\1+/g, "$1").replace(/h/g, "").replace(/[aeiou]$/, "");
  return s.length >= 2 ? s : null;
}

// Same person name? Tries the first name ("Anjali Das" ~ "Anjali") and the joined name ("Om Prakash" ~ "Omprakash").
export function namesMatch(a, b) {
  const close = (x, y) => !!x && !!y && (x === y || (x.length >= 4 && y.length >= 4 && editDistance(x, y) <= 1));
  const a1 = nameKey(a), b1 = nameKey(b), aw = nameKey(a, true), bw = nameKey(b, true);
  return close(a1, b1) || close(aw, bw) || (a1 && a1.length >= 4 && close(a1, bw)) || (b1 && b1.length >= 4 && close(aw, b1));
}

function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

// Score one lost vs one found report. Returns {score, reasons[], blocked}.
export function score(lost, found, cfg = DEFAULT_CONFIG) {
  // Same wristband (made at the entry gate) = the same person. No guessing needed.
  if (lost.bandId && found.bandId && lost.bandId === found.bandId)
    return { score: 99, reasons: [`same wristband ${found.bandId} (+99)`], blocked: false, named: true };
  const reasons = [];
  let s = 0;
  // A model's guess ("soft" field) may add evidence but may not veto or lower a match: only plain-code readings can.
  const hard = (k) => !(lost.soft || []).includes(k) && !(found.soft || []).includes(k);
  if (lost.gender && found.gender && lost.gender !== found.gender && hard("gender"))
    return { score: -99, reasons: ["gender differs"], blocked: true };
  if (lost.age && found.age && Math.abs(lost.age - found.age) > cfg.maxAgeGap && hard("age"))
    return { score: -99, reasons: [`age differs by ${Math.abs(lost.age - found.age)} years`], blocked: true };

  if (lost.gender && found.gender && lost.gender === found.gender) { s += 1; reasons.push("same gender (+1)"); }
  if (lost.age && found.age && Math.abs(lost.age - found.age) <= cfg.maxAgeGap) {
    const gap = Math.abs(lost.age - found.age);
    if (gap <= 5) { s += 2; reasons.push(`age within ${gap} years (+2)`); }
    else { s += 1; reasons.push(`age within ${gap} years (+1)`); }
  }
  if (lost.home && found.home) {
    if (lost.home === found.home) { s += 3; reasons.push(`both from ${lost.home} (+3)`); }
    else if (hard("home_district")) { s -= 3; reasons.push(`home differs: ${lost.home} vs ${found.home} (-3)`); }
  }
  if (lost.name && found.name) {
    if (namesMatch(lost.name, found.name)) { s += 3; reasons.push(`name ${found.name} matches (+3)`); }
    else if (hard("person_name")) { s -= 2; reasons.push(`name differs: ${lost.name} vs ${found.name} (-2)`); }
  }
  // Strongest clue: the found person asks for "son Ramesh", and Ramesh (her son) filed the lost report.
  const lf = lost.family || {}, ff = found.family || {};
  if (lf.name && ff.name && namesMatch(lf.name, ff.name)) {
    const relOk = !lf.relation || !ff.relation || lf.relation === ff.relation;
    if (relOk) { s += 4; reasons.push(`family name ${ff.name}${ff.relation ? " (" + ff.relation + ")" : ""} matches (+4)`); }
    else { s += 1; reasons.push(`family name ${ff.name} matches but relation differs (+1)`); }
  }
  const sharedColours = (lost.colours || []).filter((c) => (found.colours || []).includes(c));
  if (sharedColours.length) { const p = Math.min(2, sharedColours.length); s += p; reasons.push(`clothes colour ${sharedColours.join(", ")} (+${p})`); }
  const sharedItems = (lost.items || []).filter((c) => (found.items || []).includes(c));
  if (sharedItems.length) { s += 1; reasons.push(`wearing ${sharedItems.join(", ")} (+1)`); }
  // "Strong" needs a name clue (the person's own name or the family member's), not just look-alike details:
  // two 70-year-old women from Gonda in green sarees are common at the Kumbh.
  const named = reasons.some((r) => r.startsWith("name ") && r.includes("matches") || r.startsWith("family name") && r.includes("(+4)"));
  return { score: s, reasons, blocked: false, named };
}

// Best candidates for one report among the other kind. Returns sorted [{report, score, reasons, level}].
export function candidates(report, pool, cfg = DEFAULT_CONFIG) {
  const other = pool.filter((p) => p.fields && p.fields.kind !== report.fields.kind && !p.reunited);
  return other
    .map((p) => {
      const r = report.fields.kind === "lost" ? score(report.fields, p.fields, cfg) : score(p.fields, report.fields, cfg);
      return { report: p, ...r, level: r.score >= cfg.strong && r.named ? "strong" : r.score >= cfg.maybe ? "maybe" : "none" };
    })
    .filter((c) => !c.blocked && c.level !== "none")
    .sort((a, b) => b.score - a.score);
}
