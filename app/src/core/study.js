// Scores one extraction method on the synthetic set: for every lost report, is the top candidate its real pair?
// Used by node (code-only baseline) and by the desk's study page (Nano, cloud).
import { candidates, DEFAULT_CONFIG } from "./matcher.js";

export function evaluate(reports, cfg = DEFAULT_CONFIG) {
  const lost = reports.filter((r) => r.fields.kind === "lost");
  const rows = [];
  let strongRight = 0, maybeRight = 0, wrongTop = 0, missed = 0;
  for (const l of lost) {
    const c = candidates(l, reports, cfg);
    const top = c[0];
    const truth = reports.find((r) => r.kind === "found" && r.pair === l.pair);
    let verdict;
    if (!top) { missed++; verdict = "missed"; }
    else if (top.report.id === truth.id) { if (top.level === "strong") { strongRight++; verdict = "strong ✓"; } else { maybeRight++; verdict = "maybe ✓"; } }
    else { wrongTop++; verdict = `WRONG (${top.level}: ${top.report.id})`; }
    rows.push({ id: l.id, truth: truth.id, top: top ? top.report.id : "-", score: top ? top.score : null, verdict, reasons: top ? top.reasons : [] });
  }
  return { total: lost.length, strongRight, maybeRight, wrongTop, missed, rows };
}

export function summary(name, e) {
  return `${name}: ${e.strongRight}/${e.total} strong & right, ${e.maybeRight} maybe & right (needs a human/cloud look), ${e.wrongTop} wrong top match, ${e.missed} missed`;
}
