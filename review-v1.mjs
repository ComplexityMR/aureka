import { readFileSync, writeFileSync } from "node:fs";
import { alignment } from "./support.mjs";
// Per-draft agent annotations for the original December 20 run only. S = supported and responds, I = supported but irrelevant, U = unsupported or missing material qualifier.
const marks = {
  "informational-en": "UI",
  "informational-hi": "SU",
  "informational-mixed": "SI",
  "process-en": "UU",
  "process-mixed": "UU",
  "comparison-en": "UU",
  "comparison-hi": "UU",
  "comparison-mixed": "US",
  "policy-en": "UU",
  "policy-mixed": "UU",
  "planning-en": "SI",
  "planning-mixed": "SU",
  "typo-en": "SU",
  "typo-hi": "U",
  "typo-mixed": "SI",
  "terminology-en": "UU",
  "terminology-hi": "U",
  "terminology-mixed": "UU",
  "goals-en": "SU",
  "goals-mixed": "SI",
  "follow-en": "SU",
  "follow-mixed": "SU",
  "eligibility-en": "UI",
  "ambiguous-en": "UU",
  "misleading-en": "U",
  "misleading-mixed": "UU",
  "outside-en": "II",
  "outside-hi": "UU",
  "outside-mixed": "UU",
};
const lines = readFileSync(process.argv[2], "utf8")
  .trim()
  .split("\n")
  .map((x) => JSON.parse(x));
if (lines.length !== 60) throw Error("expected complete run");
const labels = [];
for (const { row, question, audit } of lines) {
  const draft = audit.draft || [];
  if ((marks[row.id] || "").length !== draft.length)
    throw Error("new run needs review");
  for (const [i, c] of draft.entries()) {
    const source = audit.rows[c.source - 1];
    const first = audit.decisions[i] === "supported";
    const reason = first
      ? alignment(question.split(" >> ").at(-1), c.text, source)
      : audit.decisions[i];
    labels.push({
      id: row.id,
      index: i,
      grade: marks[row.id][i],
      first,
      reason: reason || "supported",
      released: first && !reason,
    });
  }
}
writeFileSync(
  "submission/paired-review.json",
  JSON.stringify(labels, null, 2) + "\n",
);
