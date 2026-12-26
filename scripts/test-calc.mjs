#!/usr/bin/env node
// Smoke tests for the present-value engine (src/lib/calc.ts).
// Bundles the TS module with esbuild (already a Vite dependency) and runs
// assertions against the real seed dataset. Run: npm test
import { build } from "esbuild";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const out = join(mkdtempSync(join(tmpdir(), "gpa-")), "calc.mjs");
await build({ entryPoints: ["src/lib/calc.ts"], bundle: true, format: "esm", outfile: out, logLevel: "silent" });
const calc = await import(pathToFileURL(out).href);

const scoreOut = join(mkdtempSync(join(tmpdir(), "gpa-score-")), "score.mjs");
await build({ entryPoints: ["src/lib/score.ts"], bundle: true, format: "esm", outfile: scoreOut, logLevel: "silent" });
const score = await import(pathToFileURL(scoreOut).href);

async function bundleLib(entry, name) {
  const o = join(mkdtempSync(join(tmpdir(), "gpa-" + name + "-")), name + ".mjs");
  await build({ entryPoints: [entry], bundle: true, format: "esm", outfile: o, logLevel: "silent" });
  return import(pathToFileURL(o).href);
}
const actorStats = await bundleLib("src/lib/actorStats.ts", "actorstats");
const complaintsLib = await bundleLib("src/lib/complaints.ts", "complaints");
const assistant = await bundleLib("src/lib/assistant.ts", "assistant");
const verification = await bundleLib("src/lib/verification.ts", "verification");
const institutionsLib = await bundleLib("src/lib/institutions.ts", "institutions");
const metricsLib = await bundleLib("src/lib/metrics.ts", "metrics");
const compareLib = await bundleLib("src/lib/compare.ts", "compare");
const budgetLib = await bundleLib("src/lib/budget.ts", "budget");

const data = JSON.parse(readFileSync("public/data/dataset.json", "utf8"));
const macroOf = (id) => data.macro.find((m) => m.countryId === id);
const decOf = (id) => data.decisions.find((d) => d.id === id);
const us = macroOf("US");
const tr = macroOf("TR");

let pass = 0, fail = 0;
const check = (name, cond, extra = "") => {
  if (cond) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.log(`  ✗ ${name} ${extra}`); }
};
const approx = (a, b, tol = 0.02) => a != null && Math.abs(a - b) / Math.max(1, Math.abs(b)) <= tol;

console.log("Calculation engine tests\n");

// 1. Interpolation over sparse anchors (TRY/USD 2013 between 2010=1.50 and 2015=2.72)
const fx2013 = calc.fxAt(tr, 2013);
check("fxAt interpolates 2013 TRY rate (~2.232)", approx(fx2013.value, 2.232), `got ${fx2013?.value}`);
check("fxAt flags interpolation", fx2013.interpolated === true);
check("fxAt exact anchor not flagged", calc.fxAt(tr, 2010).interpolated === false);

// 2. Marmaray — local TRY amount, Methods A+B+D
const marmaray = calc.analyzeDecision(decOf("tr-marmaray"), tr, 2026, us);
check("Marmaray original USD ≈ TRY 4.6B / 2.232", approx(marmaray.realizedPV.originalUSD, 4.6e9 / 2.232), `got ${marmaray.realizedPV.originalUSD}`);
check("Marmaray inflation-adjusted > original USD", marmaray.realizedPV.inflationAdjustedUSD > marmaray.realizedPV.originalUSD);
check("Marmaray inflationPartial flagged (sparse series)", marmaray.realizedPV.inflationPartial === true);
check("Marmaray cost overrun = 2.7B - 0.77B", marmaray.costOverrunUSD === 2700000000 - 770000000, `got ${marmaray.costOverrunUSD}`);
check("Marmaray overrun % ≈ +250.6%", approx(marmaray.costOverrunPct, 250.649, 0.01), `got ${marmaray.costOverrunPct}`);
check("Marmaray methods A,B,D detected", ["A", "B", "D"].every((m) => marmaray.methods.includes(m)));

// 3. Çanakkale — USD amount must use US CPI, NOT Turkish inflation
const canakkale = calc.analyzeDecision(decOf("tr-canakkale"), tr, 2026, us);
const expectedFactor = 1.08 * 1.041 * 1.03 * 1.027; // US CPI 2022..2025
check("Çanakkale (USD) uses US inflation factor ≈1.189", approx(canakkale.realizedPV.inflationFactor, expectedFactor), `got ${canakkale.realizedPV.inflationFactor}`);
check("Çanakkale inflation-adjusted ≈ $3.33B", approx(canakkale.realizedPV.inflationAdjustedUSD, 2.8e9 * expectedFactor), `got ${canakkale.realizedPV.inflationAdjustedUSD}`);

// 4. Missing data → nulls, never fabricated numbers
const noMacro = calc.computePresentValue({ originalAmount: 100, originalCurrency: "XXX", originalYear: 2010 }, undefined);
check("Missing macro → null USD results", noMacro.originalUSD === null && noMacro.inflationAdjustedUSD === null);
check("Missing macro → explanatory note", noMacro.notes.length > 0);

// 5. Method G what-if
const w = calc.whatIfScenario({ originalAmountUSD: 100, originalYear: 2020, assumedAnnualInflationPct: 10, targetYear: 2025 });
check("What-if 100 × 1.10^5 = 161.05", approx(w.resultUSD, 161.051, 0.001), `got ${w.resultUSD}`);

// 6. Dataset integrity (mirrors build-data validation)
const personIds = new Set(data.persons.map((p) => p.id));
const sourceIds = new Set(data.sources.map((s) => s.id));
check("All decision actors exist", data.decisions.every((d) => d.actorIds.every((a) => personIds.has(a))));
check("All decision sources exist", data.decisions.every((d) => d.sourceIds.every((s) => sourceIds.has(s))));
check("All terms reference real persons", data.terms.every((t) => personIds.has(t.personId)));


// --- Damage score engine (src/lib/score.ts) ---
console.log("\nDamage score tests\n");
const marm = score.decisionDamage(decOf("tr-marmaray"));
check("Marmaray overrun detected (~+250%)", marm.overrunPct != null && marm.overrunPct > 200, String(marm.overrunPct));
check("Marmaray damage points positive", marm.points > 15, String(marm.points));
check("Marmaray excess USD = realized-initial", marm.excessUSD === decOf("tr-marmaray").realizedCostUSD - decOf("tr-marmaray").initialBudgetUSD);
const ranked = score.rankPersons(data.decisions, "total");
check("ranking non-empty and sorted desc", ranked.length > 10 && ranked[0].totalPoints >= ranked[1].totalPoints);
check("displayScore negates points", score.displayScore(37) === -37);
check("worst ranked person is negative", score.displayScore(ranked[0].totalPoints) < 0, String(ranked[0].totalPoints));
const proj = score.rankProjects(data.decisions, "excess");
check("projects by excess: first has max excess", proj[0].excessUSD == null || proj.every((x) => (x.excessUSD ?? -1) <= (proj[0].excessUSD ?? -1) + 1));
const ctr = score.rankCountries(data.decisions);
check("country ranking sorted desc", ctr.length > 5 && ctr[0].totalPoints >= ctr[1].totalPoints);
const clean = score.decisionDamage({ id: "x", countryId: "TR", year: 2020, title: "t", institution: "i", actorIds: ["tr-erdogan"], purpose: "p", initialBudgetUSD: 100, realizedCostUSD: 95, status: "completed", completionPct: 100, method: "A", assumptions: [], sourceIds: [] });
check("under-budget completed project gets credit (<=0 pts)", clean.points <= 0, String(clean.points));


// --- Actor stats / complaints / assistant ---
console.log("\nActor, complaint & assistant tests\n");
const erStats = actorStats.actorStats("tr-erdogan", data.decisions, data.promises ?? []);
check("Erdoğan stats: >=5 projects", erStats.projectsTotal >= 5, String(erStats.projectsTotal));
check("Erdoğan stats: completed >= 2", erStats.completed >= 2, String(erStats.completed));
check("Erdoğan stats: announced budget > 0", erStats.announcedBudgetUSD > 0);
check("Erdoğan promises tracked >= 4", erStats.promisesTotal >= 4, String(erStats.promisesTotal));
check("dataset has promises", (data.promises ?? []).length >= 30, String((data.promises ?? []).length));
const redacted = complaintsLib.redactPII("Bana 0532 111 22 33 ve ornek@eposta.com adresinden ulaşın");
check("PII redaction masks phone", redacted.includes("[telefon gizlendi]") && !redacted.includes("0532"));
check("PII redaction masks email", redacted.includes("[e-posta gizlendi]") && !redacted.includes("eposta.com"));
const sim = complaintsLib.findSimilar(
  [{ id: "c1", title: "Kaldırım işgali yayaları zorluyor", description: "Kaldırımlar araçlar tarafından işgal ediliyor yaya güvenliği tehlikede", category: "transport", status: "open", supports: 0, createdAt: "", updatedAt: "" }],
  "Kaldırım işgali ve yaya güvenliği", "Araçlar kaldırımları işgal ediyor yayalar zorlanıyor");
check("similar complaint detection", sim.length === 1 && sim[0].score >= 0.25);
const aData = { persons: data.persons, countries: data.countries, decisions: data.decisions, promises: data.promises ?? [], years: data.years, terms: data.terms, sources: data.sources };
const aPerson = assistant.answerQuestion("Recep Tayyip Erdoğan projeleri", aData, "tr");
check("assistant person summary mentions name", aPerson.text.includes("Erdoğan") && aPerson.intent.startsWith("person"), aPerson.intent);
const aMissing = assistant.answerQuestion("Eksik veriler neler", aData, "tr");
check("assistant missing-data report", aMissing.intent === "missing-data" && aMissing.text.includes("Toplam kişi"), aMissing.intent);
const aUnknown = assistant.answerQuestion("Bugün hava nasıl olacak", aData, "tr");
check("assistant refuses unknown (no fabrication)", aUnknown.intent === "fallback", aUnknown.intent);
const aRank = assistant.answerQuestion("En büyük bütçeli projeler", aData, "tr");
check("assistant largest-budget intent", aRank.intent === "largest-budget" && aRank.cites.length >= 1, aRank.intent);
const aCompare = assistant.answerQuestion("Dönem karşılaştır", aData, "tr");
check("assistant term comparison intent", aCompare.intent === "term-compare" && aCompare.cites.length >= 1, aCompare.intent);

// --- Extended modules: verification, institutions, metrics, compare, budget ---
console.log("\nExtended module tests\n");
const sourceMap = new Map(data.sources.map((s) => [s.id, s]));
const countryMap = new Map(data.countries.map((c) => [c.id, c]));
const marmarayDecision = decOf("tr-marmaray");
const vMarmaray = verification.recordVerification(marmarayDecision, sourceMap, 2026, { ongoing: false });
check("verification: sourced project is verified", ["official-verified", "multi-source"].includes(vMarmaray.status), vMarmaray.status);
const vEmpty = verification.recordVerification({ sourceIds: [] }, sourceMap, 2026);
check("verification: no source => insufficient", vEmpty.status === "insufficient", vEmpty.status);
const gaps = verification.projectGaps(marmarayDecision, sourceMap);
check("gaps: contractor listed as missing", gaps.items.some((g) => g.key === "contractor" && g.state === "missing"));

const institutions = institutionsLib.buildInstitutions(data.decisions, data.promises ?? [], new Map(data.persons.map((p) => [p.id, p])), 2026);
check("institutions built", institutions.length > 10, String(institutions.length));
check("institution keys unique", new Set(institutions.map((i) => i.key)).size === institutions.length);
check("every institution has a project or promise", institutions.every((i) => i.projectIds.length + i.promiseIds.length > 0));
check("no institution has negative budget", institutions.every((i) => i.announcedUSD >= 0 && i.realizedUSD >= 0));

const termsByPerson = new Map();
for (const t of data.terms) {
  if (!termsByPerson.has(t.personId)) termsByPerson.set(t.personId, []);
  termsByPerson.get(t.personId).push(t);
}
const met = metricsLib.actorMetrics({
  personId: "tr-erdogan",
  person: data.persons.find((p) => p.id === "tr-erdogan"),
  currentYear: 2026,
  terms: termsByPerson.get("tr-erdogan") ?? [],
  decisions: data.decisions,
  promises: data.promises ?? [],
  sourceMap,
  complaints: [],
});
check("metrics: project count matches actorStats", met.projectsTotal === erStats.projectsTotal, `${met.projectsTotal}/${erStats.projectsTotal}`);
check("metrics: coverage between 0 and 1", met.gaps.ratio >= 0 && met.gaps.ratio <= 1);
check("metrics: all numbers finite", Object.values(met).every((v) => typeof v !== "number" || Number.isFinite(v)));

const cmp = compareLib.compareTerms({
  countryId: "TR",
  terms: data.terms,
  decisions: data.decisions,
  promises: data.promises ?? [],
  personMap: new Map(data.persons.map((p) => [p.id, p])),
  sourceMap,
  complaints: [],
  currentYear: 2026,
});
check("term comparison: TR rows exist", cmp.length > 0, String(cmp.length));
check("term comparison: sorted by start year", cmp.every((r, i) => i === 0 || cmp[i - 1].startYear <= r.startYear));
check("term comparison: coverage bounded", cmp.every((r) => r.coverage >= 0 && r.coverage <= 1));

const brows = budgetLib.budgetRows(data.decisions, countryMap, sourceMap, 2026);
check("budget rows cover all decisions", brows.length === data.decisions.length);
const btot = budgetLib.budgetTotals(brows);
check("budget totals: withBoth <= count", btot.withBoth <= btot.count && btot.withBoth >= 1);
check("budget totals: overrun only when both budgets exist", btot.overrunCount <= btot.withBoth);

// --- Referential integrity ---
console.log("\nData integrity tests\n");
const knownPersonIds = new Set(data.persons.map((p) => p.id));
const knownSourceIds = new Set(data.sources.map((s) => s.id));
check("decision ids unique", new Set(data.decisions.map((d) => d.id)).size === data.decisions.length);
check("all decision actors exist", data.decisions.every((d) => d.actorIds.every((a) => knownPersonIds.has(a))));
check("all decision sources exist", data.decisions.every((d) => d.sourceIds.every((s) => knownSourceIds.has(s))));
check("all promise persons exist", (data.promises ?? []).every((p) => knownPersonIds.has(p.personId)));
check("all promise sources exist", (data.promises ?? []).every((p) => p.sourceIds.every((s) => knownSourceIds.has(s))));
check("all term persons exist", data.terms.every((t) => knownPersonIds.has(t.personId)));
check("all term parties exist", data.terms.every((t) => !t.partyId || data.parties.some((p) => p.id === t.partyId)));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
