import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
// Single-agent assessment of the frozen release traces, one symbol per subquestion.
// S directly responsive, I irrelevant, P generic or incomplete, - withheld.
const labels = {
  booking: ["SS", "SS", "SS"],
  education: ["SS", "S-", "SS"],
  payout: ["I-", "IP", "IP"],
  comparison: ["SS", "SP", "SS"],
  joint: ["", "IS SS", "IS SS"],
  follow: ["IS", "SS", "IS"],
};
const rows = JSON.parse(
  readFileSync("submission/quality-v4-release.json"),
).filter((x) => x.answerable);
assert.equal(rows.length, 18);
const pairs = rows.flatMap((r) => {
  const [category, language] = r.id.split("-");
  const grades = labels[category][["en", "hi", "mixed"].indexOf(language)]
    .split(" ")
    .filter(Boolean);
  assert.equal(grades.length, r.proposals?.length || 0);
  assert.equal(grades.filter((g) => g[1] !== "-").length, r.returned);
  return grades.map((grade, i) => {
    const p = r.proposals[i];
    assert.ok(p.ref);
    assert.equal(!!p.released, grade[1] !== "-");
    return {
      id: r.id,
      grade,
      reason: p.reason,
      retained: p.ref === p.released,
    };
  });
});
for (const side of [0, 1]) {
  const full = rows.filter(
    (r) =>
      pairs.some((p) => p.id === r.id) &&
      pairs.filter((p) => p.id === r.id).every((p) => p.grade[side] === "S"),
  );
  console.log(
    side ? "verified" : "draft",
    Object.fromEntries(
      ["S", "I", "P", "-"].map((k) => [
        k,
        pairs.filter((p) => p.grade[side] === k).length,
      ]),
    ),
    full.length,
    "complete of",
    rows.length,
  );
}
console.log(
  "retained unchanged",
  pairs.filter((p) => p.retained && p.grade[0] === "S").length,
  "ms for verification",
  rows.reduce((sum, r) => sum + (r.profile?.verification || 0), 0),
);
