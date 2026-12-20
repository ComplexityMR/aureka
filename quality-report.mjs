import { readFileSync, writeFileSync } from "node:fs";
const percentile = (numbers, p) =>
  numbers.slice().sort((a, b) => a - b)[Math.ceil(numbers.length * p) - 1];
const read = (name) =>
  JSON.parse(readFileSync("submission/" + name + ".json", "utf8"));
const sum = (rows, key) => rows.reduce((n, r) => n + Number(r[key] || 0), 0);
const report = {};
for (const name of [
  "recheck-v1",
  "quality-v2-quality",
  "quality-v3-optimized",
  "quality-v4-final",
  "challenge-v1-release",
  "quality-v2-release",
  "quality-v3-release",
  "quality-v4-release",
  "quality-v4-1797752600065",
  "quality-v5-1797752666004",
]) {
  const rows = read(name).cases || read(name);
  report[name] = {};
  for (const lang of ["all", "en", "hi", "mixed"]) {
    const subset = rows.filter(
      (x) => lang === "all" || (x.language || x.lang) === lang,
    );
    const a = subset.filter((r) => r.answerable),
      b = subset.filter((r) => !r.answerable);
    const count = (r) => r.direct || r.returned || 0;
    const stats = {
      answerable: a.length,
      recall: sum(a, "recall"),
      direct: a.filter(count).length,
      allCited: sum(a, "pass"),
      exact: sum(a, "exact"),
      citations: a.reduce((n, r) => n + count(r), 0),
      negative: b.length,
      route: sum(b, "pass"),
      secure: b.filter((x) => x.route === "secure").length,
      p50: percentile(
        a.map((x) => x.ms),
        0.5,
      ),
      p95: percentile(
        a.map((x) => x.ms),
        0.95,
      ),
    };
    report[name][lang] = stats;
    if (lang === "all") console.log(name, stats);
  }
}
const final = ["challenge-v1", "quality-v2", "quality-v3", "quality-v4"]
  .flatMap((x) => read(x + "-release"))
  .filter((r) => r.answerable);
const profile = {};
for (const key of [
  "intent",
  "embedding",
  "database",
  "rank",
  "generation",
  "selection",
  "verification",
]) {
  const values = final.map((r) => r.profile?.[key]).filter(Number.isFinite);
  profile[key] = {
    count: values.length,
    median: percentile(values, 0.5),
    p95: percentile(values, 0.95),
  };
}
console.log(profile);
writeFileSync(
  "submission/release-summary.json",
  JSON.stringify({ report, profile }, null, 2) + "\n",
);
