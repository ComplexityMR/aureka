import { readFileSync } from "node:fs";
const read = (f) =>
  JSON.parse(readFileSync("submission/" + f + ".json", "utf8"));
const cases = read("challenge-v1").cases,
  labels = read("paired-review");
const sum = (rows, k) => rows.reduce((n, c) => n + Number(c[k]), 0);
const quantile = (set, p) =>
  set.slice().sort((a, b) => a - b)[Math.ceil(set.length * p) - 1];
for (const lang of ["en", "hi", "mixed", "all"]) {
  const rows = cases.filter((r) => lang === "all" || r.lang === lang);
  const a = rows.filter((r) => r.answerable),
    b = rows.filter((r) => !r.answerable);
  console.log(lang, {
    n: rows.length,
    allSourcesAt6: sum(a, "recall"),
    requiredSourcesReturned: sum(a, "pass"),
    answered: a.filter((x) => x.direct).length,
    expectedAbstainRoute: sum(b, "pass"),
    exact: sum(rows, "exact"),
    direct: sum(rows, "direct"),
    p50: quantile(
      rows.map((x) => x.ms),
      0.5,
    ),
    p95: quantile(
      rows.map((x) => x.ms),
      0.95,
    ),
  });
}
const gen = cases.filter((x) => x.drafts);
console.log(
  "Drafted cases",
  gen.length,
  "p50 verification ms",
  quantile(
    gen.map((x) => x.verificationMs),
    0.5,
  ),
  "p95",
  quantile(
    gen.map((x) => x.verificationMs),
    0.95,
  ),
);
for (const mode of ["draft", "first", "released"]) {
  const keep = labels.filter((x) => mode === "draft" || x[mode]);
  const unique = (rows) => new Set(rows.map((x) => x.id)).size;
  console.log(mode, {
    claims: keep.length,
    unsupported: keep.filter((x) => x.grade === "U").length,
    irrelevant: keep.filter((x) => x.grade === "I").length,
    answered: unique(keep),
    useful: unique(keep.filter((x) => x.grade === "S")),
    fullySupportedRelevant: unique(
      keep.filter((x) => !keep.some((y) => y.id === x.id && y.grade !== "S")),
    ),
  });
}
console.log(
  "Replay retained",
  labels.filter((r) => r.released),
);
