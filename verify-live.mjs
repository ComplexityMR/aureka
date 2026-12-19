import assert from "node:assert/strict";
import { open, rows } from "./store.mjs";
import { ask } from "./search.mjs";
import { propose } from "./claims.mjs";
import { checkProposal } from "./passport.mjs";
const db = open();
const job = process.argv[2]
  ? Number(process.argv[2])
  : db.prepare("select job from active").get().job;
assert.equal(
  db.prepare("select state from jobs where id=?").get(job)?.state,
  "ready",
);
const pages = rows(db, job);
const response = ask("AU Royale PAN and monthly fee", pages);
assert.equal(response.hold, "fee");
const [row] = response.results;
assert.equal(row.kind, "documents");
assert.match(row.answer, /Video Banking/);
assert.match(row.answer, /PAN card and an Aadhaar card/);
assert.equal(
  ask("AU Royale PAN", pages, null, 2, "hi").results[0].answer.includes("आधार"),
  true,
);
assert.equal(
  ask("Royale ke kagaz", pages).results[0].answer.includes("kholne"),
  true,
);
assert.equal(ask("Documents?", pages, response.context).results[0].id, row.id);
assert.equal(ask("Documents?", pages).status, "unknown");
const claim = propose(row);
assert.equal(
  checkProposal({ ...claim, condition: null }, [row]),
  "unsupported",
);
assert.equal(
  checkProposal({ ...claim, product: "Another product" }, [row]),
  "unsupported",
);
assert.equal(checkProposal(claim, [{ ...row, checked: 0 }]), "stale");
const other = {
  ...row,
  id: row.id + "-simulation",
  text: row.text.replace("PAN Card", "another document"),
};
assert.equal(checkProposal(claim, [row, other]), "conflict");
assert.equal(checkProposal(propose(other), [other]), "unsupported");
const wrong = { ...row, scope: "https://www.au.bank.in/blogs/other" };
assert.equal(checkProposal(propose(wrong), [wrong]), "unsupported");
const locator = ask("NPA", pages).results[0];
assert.equal(locator.kind, "locator");
assert.equal(locator.page, 1);
assert.match(locator.scope, /\.pdf$/);
for (const q of ["DBU", "Aadhaar services", "fixed deposit", "savings account"])
  assert.equal(ask(q, pages).status, "extracts");
console.log("Passed real source and in-memory negative controls", {
  job,
  indexed: pages.length,
});
