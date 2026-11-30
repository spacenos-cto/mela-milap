import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nameKey, namesMatch, score, candidates } from "../app/src/core/matcher.js";
import { normalizeFields } from "../app/src/core/fields.js";
import { rulesExtract } from "../app/src/core/rules-extract.js";
import { evaluate, summary } from "../app/src/core/study.js";

const data = JSON.parse(readFileSync(new URL("../app/data/reports.json", import.meta.url), "utf8")).reports;
const f = (raw, kind) => normalizeFields(raw, kind);

test("name spellings collapse", () => {
  assert.equal(nameKey("Ramesh Kumar"), nameKey("Rames"));
  assert.ok(namesMatch("Seeta", "Sita"));
  assert.ok(namesMatch("Shambhu", "Sambhu"));
  assert.ok(namesMatch("Pooja", "Puja"));
  assert.ok(namesMatch("Om Prakash", "Omprakash"));
  assert.ok(namesMatch("Ram Kishore", "Ramkishor"));
  assert.ok(namesMatch("Anjali Das", "Anjali"));
  assert.ok(!namesMatch("Ramesh", "Mahesh"));
});

test("gender or big age gap blocks a match", () => {
  const a = f({ gender: "female", age: 70 }, "lost"), b = f({ gender: "male", age: 70 }, "found");
  assert.equal(score(a, b).blocked, true);
  const c = f({ gender: "female", age: 30 }, "found");
  assert.equal(score(a, c).blocked, true);
});

test("family clue + home + clothes make a strong match", () => {
  const lost = f({ person_name: "Sita", gender: "female", age: 72, home_district: "Gonda", clothes_colours: ["green"], clothes_items: ["saree"], family_name: "Ramesh", family_relation: "son" }, "lost");
  const found = f({ gender: "female", age: 70, home_district: "gonde", clothes_colours: ["hari"], clothes_items: ["sari"], family_name: "Rames", family_relation: "beta" }, "found");
  const r = score(lost, found);
  assert.ok(r.score >= 7, JSON.stringify(r));
});

test("distractor with a different son is not the top match", () => {
  const pool = [
    { id: "L", fields: f({ gender: "female", age: 72, home_district: "Gonda", clothes_colours: ["green"], family_name: "Ramesh", family_relation: "son" }, "lost") },
    { id: "F", fields: f({ gender: "female", age: 70, home_district: "Gonda", clothes_colours: ["green"], family_name: "Ramesh", family_relation: "son" }, "found") },
    { id: "D", fields: f({ gender: "female", age: 70, home_district: "Gonda", clothes_colours: ["green"], family_name: "Mahesh", family_relation: "son" }, "found") },
  ];
  assert.equal(candidates(pool[0], pool)[0].report.id, "F");
});

test("rules extractor reads a hurried volunteer note", () => {
  const r = f(rulesExtract("old lady approx 70, hari saree, safed chadar, Gonda ki hai, beta Ramesh ko dhundh rahi"), "found");
  assert.equal(r.gender, "f");
  assert.equal(r.age, 70);
  assert.equal(r.home, "gonda");
  assert.deepEqual(r.colours.sort(), ["green", "white"]);
  assert.equal(r.family.name, "Ramesh");
  assert.equal(r.family.relation, "son");
});

test("code-only baseline on the 40 synthetic pairs (prints the study line)", () => {
  const reports = data.map((r) => ({ ...r, fields: f(rulesExtract(r.text), r.kind) }));
  const e = evaluate(reports);
  console.log("  " + summary("code only", e));
  for (const row of e.rows.filter((x) => !x.verdict.includes("✓"))) console.log(`    ${row.id} -> ${row.top} (${row.verdict})`);
  assert.equal(e.total, 50);
  const hard = evaluate(reports.filter((r) => !r.pair || r.pair > 40 || r.kind === "found"));
  console.log("  " + summary("code only, hard 10 only", { ...hard, total: 10, rows: [] }));
});

test("a model's guess can't veto a match", () => {
  const lost = f({ gender: "female", age: 70, home_district: "Gonda", family_name: "Ramesh", family_relation: "son" }, "lost");
  const found = f({ gender: "male", age: 0, home_district: "Gonda", family_name: "Ramesh", family_relation: "son", _soft: ["gender"] }, "found");
  const r = score(lost, found);
  assert.equal(r.blocked, false);
  assert.ok(r.score >= 7);
});

test("same wristband = certain match, even with sparse fields", () => {
  const lost = { ...f({ person_name: "Kamla", gender: "female", age: 80 }, "lost"), bandId: "MM-ABCDE" };
  const found = { ...f({ gender: "unknown" }, "found"), bandId: "MM-ABCDE" };
  const r = score(lost, found);
  assert.equal(r.score, 99); assert.equal(r.named, true);
  const other = { ...found, bandId: "MM-ZZZZZ" };
  assert.ok(score(lost, other).score < 7);
});
