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
for (const [question, expected] of [
  ["Who can visit a DBU and can staff help?", ["visitors", "assistance"]],
  ["Aadhaar mobile update and biometrics?", ["demographic", "biometric"]],
]) {
  for (const lang of ["en", "hi", "mixed"]) {
    const answer = ask(question, pages, null, 2, lang);
    assert.deepEqual(
      answer.results.map((r) => r.topic),
      expected,
    );
    for (const r of answer.results) {
      if (lang === "hi") assert.match(r.answer, /[अ-ह]/);
      const proposal = { ...propose(r), kind: "definition", product: r.topic };
      assert.equal(checkProposal(proposal, [r]), "definition");
      assert.equal(checkProposal(proposal, [{ ...r, checked: 0 }]), "stale");
      const altered = { ...r, text: r.text + " Exclusions apply." };
      assert.equal(
        checkProposal(
          { ...propose(altered), kind: "definition", product: r.topic },
          [altered],
        ),
        "unsupported",
      );
    }
  }
}
for (const q of [
  "AU Royale World PAN",
  "AU Royale documents at a branch",
  "NRI AU Royale documents",
]) {
  const answer = ask(q, pages);
  assert.equal(answer.results.length, 0);
  assert.equal(answer.context, undefined);
}
assert.equal(
  ask("Can staff help?", pages, "dbu").results[0].topic,
  "assistance",
);
assert.equal(
  ask("Biometric updates?", pages, "aadhaar").results[0].topic,
  "biometric",
);
console.log("Passed real source and in-memory negative controls", {
  job,
  indexed: pages.length,
});
