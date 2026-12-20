import { readFileSync, appendFileSync, writeFileSync } from "node:fs";
import { open, validatedRows } from "./store.mjs";
import { discover } from "./dynamic.mjs";
import { fresh } from "./retrieval.mjs";
const pages = validatedRows(open());
const name = process.argv[2] || "challenge-v1";
if (
  !["challenge-v1", "quality-v2", "quality-v3", "quality-v4"].includes(name) ||
  !pages.length ||
  pages.some((p) => !fresh(p))
)
  throw Error("Invalid dataset or stale snapshot");
const path = "data/" + name + "-" + Date.now() + ".jsonl";
const output = [];
for (const line of readFileSync(name + ".tsv", "utf8")
  .trim()
  .split(/\r?\n/)) {
  const [category, target, anchors, ...questions] = line.split("\t");
  for (const [i, question] of questions.entries()) {
    const language = ["en", "hi", "mixed"][i],
      id = category + "-" + language;
    const audit = {},
      start = performance.now();
    let result;
    for (const [index, turn] of question.split(" >> ").entries())
      result = await discover(
        turn,
        pages,
        result?.context,
        language,
        undefined,
        index === question.split(" >> ").length - 1 ? audit : undefined,
      );
    const direct = result.results || [],
      expected = target.split(","),
      answerable = anchors !== "-";
    const covers = (urls) =>
      answerable &&
      expected.every((t) => urls.some((u) => u.endsWith("/" + t)));
    const hits = audit.hits || [];
    const row = {
      id,
      language,
      ms: Math.round(performance.now() - start),
      answerable,
      route: result.status,
      kind: direct[0]?.kind || result.outcome || result.status,
      recall: covers(hits.map((h) => h.row.scope)),
      pass: answerable
        ? covers(direct.map((r) => r.scope))
        : result.status === target,
      returned: direct.length,
      exact: direct.filter((r) =>
        pages.some(
          (p) =>
            p.url === r.scope &&
            p.hash === r.hash &&
            JSON.parse(p.passages).includes(r.text),
        ),
      ).length,
      profile: audit.profile,
      proposals: audit.proposals,
      decisions: audit.decisions,
    };
    output.push(row);
    appendFileSync(
      path,
      JSON.stringify({ row, audit, result, question, target, anchors }) + "\n",
    );
    console.log(
      id,
      row.kind,
      row.recall,
      row.pass,
      row.ms,
      direct.map((r) => r.text.slice(0, 32)),
    );
  }
}
writeFileSync(
  "submission/" +
    name +
    (process.argv.includes("--release")
      ? "-release.json"
      : process.argv.includes("--final")
        ? "-final.json"
        : process.argv.includes("--repeat")
          ? "-repeat.json"
          : "-optimized.json"),
  JSON.stringify(output, null, 2) + "\n",
);
