import { open, rows } from "./store.mjs";
import { ask } from "./search.mjs";
import { propose } from "./claims.mjs";
import { checkProposal } from "./passport.mjs";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
const pages = rows(open());
const [row] = ask("AU Royale PAN", pages).results;
assert.equal(row.kind, "documents");
const proposal = propose(row);
const cases = [
  ["observed document statement", true, {}, [row]],
  ["stale", false, {}, [{ ...row, checked: 0 }]],
  ["incorrect ID", false, { id: "missing" }, [row]],
  ["wrong snapshot", false, { job: 0 }, [row]],
  ["lost condition", false, { condition: null }, [row]],
  ["altered product", false, { product: "Example" }, [row]],
  ["wrong offset", false, { start: 1 }, [row]],
  [
    "counterevidence",
    false,
    {},
    [
      row,
      {
        ...row,
        id: "simulated",
        text: row.text.replace("PAN Card", "a different document"),
      },
    ],
  ],
];
const results = cases.map(([name, expected, change, evidence]) => {
  const candidate = { ...proposal, ...change };
  const gate = checkProposal(candidate, evidence);
  return {
    name,
    expected,
    ungated: true,
    gate,
    released: gate === "documents",
  };
});
const summarize = (field) => ({
  released: results.filter((r) => r[field]).length,
  unsupported: results.filter((r) => r[field] && !r.expected).length,
  correctlyRetained: results.filter((r) => r[field] && r.expected).length,
});
const report = {
  design:
    "One observed document claim and seven deliberate perturbations. Offline gate stress test only. No independent correctness labels or generative RAG comparison.",
  sourceHash: row.hash,
  job: row.job,
  results,
  baseline: summarize("ungated"),
  checked: summarize("released"),
};
assert.ok(results.every((r) => r.expected === r.released));
writeFileSync("submission/gate.json", JSON.stringify(report, null, 2) + "\n");
console.log(report.baseline, report.checked);
