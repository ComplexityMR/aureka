import test from "node:test";
import assert from "node:assert/strict";
import { fact, inspectFacts } from "./facts.mjs";
const now = Date.parse("2026-12-19T11:00Z");
const row =
  "Product = Example | Segment = Adult | Condition = Standard | Monthly fee = INR 100";
const page = (text, i) => ({
  url: "synthetic",
  hash: "test" + i,
  checked: now,
  passages: JSON.stringify([text]),
});
test("same scope conflicts and dates use India civil time", () => {
  const other = row.replace("100", "150");
  assert.deepEqual(
    inspectFacts([row, other].map(page), now).map((x) => x.reason),
    ["conflict", "conflict"],
  );
  for (const distinct of [
    other.replace("Adult", "Senior"),
    other.replace("Monthly", "Annual"),
    other.replace("Standard", "Waiver"),
  ])
    assert.ok(
      inspectFacts([row, distinct].map(page), now).every(
        (x) => x.reason === "review",
      ),
    );
  const dated = [
    row + " | Valid until = 2026-12-18",
    other + " | Effective from = 2026-12-19",
  ].map((text, i) => ({
    ...page(text, i),
    checked: Date.parse("2026-12-18T18:29Z"),
  }));
  assert.equal(inspectFacts([page(row, 0)], now - 1)[0].reason, "stale");
  assert.equal(inspectFacts([page(row, 0)], now + 86400000)[0].reason, "stale");
  assert.deepEqual(
    inspectFacts(dated, Date.parse("2026-12-18T18:30Z")).map((x) => x.reason),
    ["expired", "review"],
  );
});
test("numeric extraction rejects guessed units, ambiguous conditions and invalid dates", () => {
  assert.equal(
    fact(row.replace("Monthly fee = INR 100", "Interest rate p.a. = 2.5%"))
      .unit,
    "% p.a.",
  );
  for (const invalid of [
    row.replace("INR", "USD"),
    row.replace("INR 100", "100"),
    row.replace("Segment", "Other"),
    row + " | Effective from = 2026-02-30",
    row + " | Tax = additional",
  ])
    assert.equal(fact(invalid), undefined);
});
