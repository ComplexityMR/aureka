import { readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { open, validatedRows } from "./store.mjs";
import { discover } from "./dynamic.mjs";
import { fresh } from "./retrieval.mjs";
const data = readFileSync("challenge-v1.tsv", "utf8").replaceAll("\r\n", "\n");
const digest = createHash("sha256").update(data).digest("hex");
if (
  digest !== "ce01df0c27e4ea7423ea25eb4ed137eade439fd10fc03d4a9b1b27cb667b1fa9"
)
  throw Error("dataset changed");
const pages = validatedRows(open());
if (!pages.length || pages.some((p) => !fresh(p)))
  throw Error("Need fresh index");
const path = "data/paired-" + Date.now() + ".jsonl";
const cases = [];
for (const line of data.trim().split("\n")) {
  const [category, target, anchors, ...questions] = line.split("\t");
  for (const [i, question] of questions.entries()) {
    const lang = ["en", "hi", "mixed"][i],
      id = category + "-" + lang;
    const turns = question.split(" >> "),
      audit = {},
      start = performance.now();
    let result;
    for (const [j, turn] of turns.entries())
      result = await discover(
        turn,
        pages,
        result?.context,
        lang,
        undefined,
        j === turns.length - 1 ? audit : undefined,
      );
    const ms = Math.round(performance.now() - start);
    const answerable = anchors !== "-",
      paths = target.split(",");
    const sources = audit.hits?.map((h) => h.row.scope) || [];
    const released = result.results || [];
    const exact = released.filter((r) =>
      pages.some(
        (p) =>
          p.hash === r.hash &&
          p.url === r.scope &&
          JSON.parse(p.passages).includes(r.text),
      ),
    ).length;
    const covers = (urls) =>
      paths.every((t) => urls.some((u) => u.endsWith("/" + t)));
    const draft = audit.draft || [],
      matched = draft.filter((c) => audit.rows?.[c.source - 1]);
    const row = {
      linked: covers((result.links || []).map((r) => r.scope)),
      hasLinks: !!result.links?.length,
      outcome: result.outcome,
      id,
      lang,
      answerable,
      ms,
      route: result.status,
      pass: answerable
        ? covers(released.map((r) => r.scope))
        : result.status === target,
      recall: answerable && covers(sources),
      direct: released.length,
      exact,
      drafts: draft.length,
      matched: matched.length,
      accepted: released.filter((r) => r.kind === "generated").length,
      decisions: audit.decisions || [],
      verificationMs: Math.round(audit.verificationMs || 0),
      degraded: !!result.degraded,
    };
    cases.push(row);
    appendFileSync(
      path,
      JSON.stringify({ question, target, anchors, row, audit, result }) + "\n",
    );
    console.log(id, row.route, ms, row.decisions);
  }
}
writeFileSync(
  "submission/recheck-v1.json",
  JSON.stringify({ digest, snapshot: pages[0].job, cases }, null, 2) + "\n",
);
