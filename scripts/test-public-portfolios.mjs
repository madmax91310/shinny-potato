import { HOME_TOOLS, TOOL_GROUPS } from "../src/tools.js";
import assert from "node:assert/strict";
import {
  blankProfile,
  validEpisode,
  weightPct,
  editorialWeight,
  nameOf,
  latestPublicationDate,
  latestVerificationDate,
  lastCompletedMonthEnd,
  blankSnapshot,
  issues,
  buildText,
  publication,
  pct,
  canonicalUrl,
  benchmarkIssue,
} from "../src/pages/public-portfolios/lib.js";
import { load, save } from "../src/pages/public-portfolios/storage.js";
import {
  buildPreviewText,
  performanceCompletion,
} from "../src/pages/public-portfolios/preview.js";
const bytes = new Map();
globalThis.localStorage = {
  getItem: (k) => bytes.get(k) ?? null,
  setItem: (k, v) => bytes.set(k, v),
};
let db = load();
const p = blankProfile();
assert(save({ ...db, profiles: [p] }));
assert.equal(load().profiles[0].url, "");
p.pseudo = "TEST FICTIF";
p.url = "https://example.com/test";
p.nature = "Réel déclaré par son auteur";
const s = blankSnapshot();
s.consulted = "2026-11-15";
s.currency = "EUR";
s.source = p.url;
s.method = 'TWR'; s.dividends = 'Réinvestis'; s.fees = 'Inclus';
s.positions = [{ name: "Placement fictif", weight: 100 }];
Object.assign(s.month, {
  value: -2.45,
  start: "2026-10-01",
  end: "2026-10-31",
  original: "October return",
  verified: true,
});
Object.assign(s.ytd, {
  value: 0,
  start: "2026-01-01",
  end: "2026-10-31",
  original: "YTD cumulative",
  verified: true,
});
assert.deepEqual(issues(p, s), []);
for (const field of ['method', 'dividends', 'fees']) {
  const unqualified = structuredClone(s);
  unqualified[field] = field === 'method' ? 'Non précisée' : 'Non précisé';
  assert(issues(p, unqualified).length, `${field} cannot be silently treated as qualified`);
}
const otherMethod = { ...structuredClone(s), method: 'Autre' };
assert(issues(p, otherMethod).length);
otherMethod.methodNote = 'TEST FICTIF : méthode et traitement des flux explicités sur la source';
assert.deepEqual(issues(p, otherMethod), []);
assert.equal(pct(0), "0 %");
assert.equal(pct(""), "Non renseignée");
assert.equal(editorialWeight(60.39068541), "60,39 %");
assert.equal(editorialWeight(0.00001), "< 0,01 %");
assert.equal(editorialWeight(0), "0 %");
assert.equal(editorialWeight(""), "Non renseigné");
const precise = structuredClone(s);
precise.positions = [{name: "ETF fictif", weight: 60.39068541}, {name: "Autre ligne fictive", weight: 39.60931459}];
const beforeEditorial = JSON.stringify(precise);
assert.match(buildText(p, precise, 1), /60,39 %/);
assert(!buildText(p, precise, 1).includes("60,39068541"));
assert.equal(JSON.stringify(precise), beforeEditorial, "Display rounding never changes the saved allocation");
assert.match(buildText(p, s, 2), /-2,45/);
for (const original of [
  "Annual return since Jan 2026",
  "30 days return",
  "rolling return",
]) {
  const bad = structuredClone(s);
  bad.ytd.original = original;
  assert(issues(p, bad).length);
}
const rolling = structuredClone(s);
rolling.month.start = "2026-10-02";
assert(issues(p, rolling).length);
const missing = structuredClone(s);
missing.month.value = "";
assert(issues(p, missing).length);
const raw = structuredClone(s);
raw.month = blankSnapshot().month;
raw.ytd = blankSnapshot().ytd;
const rawBefore = JSON.stringify(raw);
const preview = buildPreviewText(p, raw, 3);
assert.match(preview, /^BROUILLON — À COMPLÉTER/);
assert.match(preview, /SEMAINE #3/);
assert.match(preview, /octobre 2026 : À renseigner et vérifier/);
assert.match(preview, /Depuis janvier : À renseigner et vérifier/);
assert(!/undefined|\{[^}]+\}/.test(preview));
raw.month.value = -99;
raw.ytd.value = 0;
assert(!buildPreviewText(p, raw, 3).includes("-99"));
assert.match(
  buildPreviewText(p, raw, 3),
  /Depuis janvier : À renseigner et vérifier/,
);
raw.month.value = "";
raw.ytd.value = "";
const completion = performanceCompletion(raw);
assert.equal(
  JSON.stringify(raw),
  rawBefore,
  "Completing creates an independent snapshot",
);
assert.notEqual(completion.id, raw.id);
assert.deepEqual(completion.positions, raw.positions);
assert.notEqual(completion.positions, raw.positions);
assert.equal(completion.source, raw.source);
assert.equal(completion.consulted, raw.consulted);
assert.equal(completion.month.start, "2026-10-01");
assert.equal(completion.month.end, "2026-10-31");
assert.equal(completion.ytd.start, "2026-01-01");
assert.equal(completion.ytd.end, "2026-10-31");
assert.equal(completion.month.value, "");
assert.equal(completion.month.original, "");
assert.equal(completion.month.verified, false);
const uncheckedDates = structuredClone(raw);
uncheckedDates.month.verified = true;
assert.equal(
  performanceCompletion(uncheckedDates).month.verified,
  false,
  "Proposed dates never count as verified",
);
assert.throws(() => buildText(p, completion, 3));
assert.throws(() =>
  publication(
    p,
    completion,
    { episode: 3, text: preview, snapshotId: completion.id },
    "2026-11-15",
    "",
  ),
);
assert.equal(buildPreviewText(p, s, 3), buildText(p, s, 3));
assert.throws(() =>
  publication(
    p,
    s,
    { episode: 3, text: preview, snapshotId: s.id },
    "2026-11-15",
    "",
  ),
);
const incomplete = structuredClone(s);
incomplete.positions[0].weight = 80;
assert(issues(p, incomplete).some((x) => x.includes("80")));
const virtual = { ...p, nature: "Démonstration / virtuel" };
assert(issues(virtual, s).length);
const published = publication(
  p,
  s,
  { episode: 2, text: buildText(p, s, 2), snapshotId: s.id },
  "2026-11-15",
  "",
);
s.month.value = 40;
assert.equal(published.snapshot.month.value, -2.45);
assert.equal(published.profile.publications.length, 0);
p.snapshots = [s, structuredClone(s)];
p.publications = [published];
db = { version: 1, profiles: [p] };
assert(save(db));
assert.equal(load().profiles[0].snapshots.length, 2);
assert.equal(load().profiles[0].publications[0].snapshot.month.value, -2.45);
bytes.set("el-public-portfolios-v1", "changed elsewhere");
assert.equal(save(db), false);
assert.equal(canonicalUrl("javascript:alert(1)"), "");
assert(benchmarkIssue(s));
console.log(
  "Portefeuilles publics : stockage, conflits, périodes ambiguës, zéros, pertes, allocation et historique vérifiés.",
);
const validBenchmark = structuredClone(s);
validBenchmark.method = "TWR";
validBenchmark.dividends = "Réinvestis";
validBenchmark.fees = "Inclus";
Object.assign(validBenchmark.benchmark, {
  verified: true,
  source: "https://example.com/index-method",
  method: "Total return",
  reinvested: true,
  value: 1,
  currency: "EUR",
  start: s.month.start,
  end: s.month.end,
});
assert.equal(benchmarkIssue(validBenchmark), "");
assert.match(buildText(p, validBenchmark, 1), /MSCI World en octobre 2026/);
assert.match(buildText(p, validBenchmark, 1), /du 2026-10-01 au 2026-10-31/);
validBenchmark.benchmark.currency = "USD";
assert(benchmarkIssue(validBenchmark));
bytes.set(
  "el-public-portfolios-v1",
  JSON.stringify({ version: 1, profiles: [{}] }),
);
assert(load().error);
assert.equal(save(db), false);
assert.equal(
  JSON.parse(bytes.get("el-public-portfolios-v1")).profiles.length,
  1,
);

assert.equal(
  canonicalUrl("https://example.com/profile/?utm_source=x"),
  canonicalUrl("https://example.com/profile"),
);
assert.notEqual(
  canonicalUrl("https://example.com/?portfolio=a"),
  canonicalUrl("https://example.com/?portfolio=b"),
);

assert.throws(
  () =>
    publication(
      p,
      s,
      { episode: 2, text: "Texte final", snapshotId: "another-snapshot" },
      "2026-11-15",
      "",
    ),
  /Relevé/,
);

assert(!validEpisode(""));
assert(!validEpisode(0));
assert(!validEpisode("1e3"));
assert(validEpisode(25));
assert.equal(pct(-0.00001), "-0,00001 %");
assert.equal(weightPct(0.00001), "0,00001 %");
assert.equal(pct("invalide"), "Non renseignée");
assert.equal(nameOf({ ...p, name: "   " }), "TEST FICTIF");
assert.equal(
  latestPublicationDate({
    publications: [{ date: "2026-11-10" }, { date: "2026-10-10" }],
  }),
  "2026-11-10",
);
assert.equal(
  latestVerificationDate(
    { ...p, checked: "2026-11-10" },
    { consulted: "2026-10-10", source: p.url },
  ),
  "2026-11-10",
);
assert.equal(
  latestVerificationDate(
    { ...p, checked: "2026-11-10" },
    { consulted: "2026-11-15", source: "" },
  ),
  "2026-11-10",
);
assert.equal(lastCompletedMonthEnd("2026-01-15"), "2025-12-31");
assert.equal(lastCompletedMonthEnd("2024-03-15"), "2024-02-29");
const outdated = structuredClone(s);
outdated.month.start = "2026-09-01";
outdated.month.end = "2026-09-30";
assert(issues(p, outdated).some((x) => x.includes("dernier mois")));
const zero = structuredClone(s);
zero.month.value = 0;
assert(buildText(p, zero, 1).startsWith("📊 Si vous suivez ce portefeuille, regardez le poids de ses principales positions 👇\n\n↔️"));
const noMonth = structuredClone(s);
Object.assign(noMonth.month, {
  value: "",
  start: "",
  end: "",
  na: "Créé en cours de mois",
  verified: true,
});
assert.match(
  buildText({ ...p, name: " ", objective: " " }, noMonth, 1),
  /octobre 2026/,
);
assert(
  !buildText({ ...p, objective: " " }, noMonth, 1).includes(
    "Objectif communiqué",
  ),
);

for (const value of [null, undefined, " ", false, NaN]) {
  const missing = structuredClone(s);
  missing.month.value = value;
  assert(issues(p, missing).some((x) => x.includes("rendement manquant")));
  assert.equal(pct(value), "Non renseignée");
  const allocation = structuredClone(s);
  allocation.positions[0].weight = value;
  assert(issues(p, allocation).some((x) => x.includes("Noms et poids")));
  const benchmark = structuredClone(validBenchmark);
  benchmark.benchmark.currency = "EUR";
  benchmark.benchmark.value = value;
  assert(benchmarkIssue(benchmark));
}

for (const field of ["name", "source", "method"]) {
  const incomplete = structuredClone(validBenchmark);
  incomplete.benchmark.currency = "EUR";
  incomplete.benchmark[field] = " ";
  assert(benchmarkIssue(incomplete));
}
const unknownCurrency = structuredClone(validBenchmark);
unknownCurrency.currency = "Non précisée";
unknownCurrency.benchmark.currency = "Non précisée";
assert(benchmarkIssue(unknownCurrency));
const whitespaceNa = structuredClone(s);
whitespaceNa.month.na = " ";
whitespaceNa.ytd.na = " ";
assert.deepEqual(issues(p, whitespaceNa), []);
assert(!buildText(p, whitespaceNa, 1).includes("Non applicable"));
assert.equal(blankProfile().currency, "");
assert.equal(blankSnapshot().currency, "");

assert.equal(
  HOME_TOOLS.filter((tool) => tool.to === "/portefeuilles-publics").length,
  1,
);
assert.equal(
  TOOL_GROUPS.flatMap((group) => group.tools).filter(
    (tool) => tool.to === "/portefeuilles-publics",
  ).length,
  1,
);

await import("./test-etoro-public.mjs");
await import("./test-public-portfolio-refresh.mjs");
