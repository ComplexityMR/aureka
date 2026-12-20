import test from "node:test";
import assert from "node:assert/strict";
import { stage, approve, imported } from "./expand.mjs";
import { open, activate, rows } from "./store.mjs";
import { key } from "./vectors.mjs";
import { variantMatch } from "./dynamic.mjs";
const bytes = Buffer.from(
  "<main><p>Orbit locker records are available to visitors during the published opening hours.</p></main>",
);
const rec = {
  url: "https://www.au.bank.in/locker",
  format: "html",
  checked: Date.now() - 1000,
  sha256: key(bytes),
};
test("approved export integrity, authority, restriction, freshness and canonical checks", () => {
  for (const patch of [
    { url: "https://other.invalid/x" },
    { url: "https://www.au.bank.in/login" },
    { checked: 0 },
    { sha256: "wrong" },
    { format: "pdf" },
  ])
    assert.throws(() => imported({ ...rec, ...patch }, bytes));
  for (const html of [
    "<main>Strictly confidential</main>",
    "<main></main>",
    '<link rel="canonical" href="/other">' + bytes,
  ]) {
    const b = Buffer.from(html);
    assert.throws(() => imported({ ...rec, sha256: key(b) }, b));
  }
});
test("increment stays inactive, preserves checks and supports rollback", () => {
  const db = open(":memory:"),
    a = imported(rec, bytes);
  const one = stage(db, [a]).job;
  assert.throws(() => activate(db, one));
  approve(db, one);
  activate(db, one);
  assert.throws(() => stage(db, [a]));
  const b = Buffer.from(bytes.toString().replace("Orbit", "Nova"));
  const two = stage(db, [
    imported({ ...rec, url: rec.url + "-new", sha256: key(b) }, b),
  ]).job;
  approve(db, two);
  assert.equal(rows(db).length, 1);
  activate(db, two);
  assert.equal(rows(db).length, 2);
  assert.equal(rows(db)[0].checked, rec.checked);

  activate(db, one);
  assert.equal(rows(db).length, 1);
  db.close();
});
test("account variants cannot share availability evidence", () => {
  const row = {
    text: "Priority Savings Account: This product variant is available at selected locations",
  };
  assert.ok(variantMatch("प्रायोरिटी बचत खाता", row));
  assert.ok(!variantMatch("Priority Plus Savings Account", row));
  assert.ok(!variantMatch("savings account", row));
});

test("same-digest revalidation can renew an expired baseline without deleting its history", () => {
  const db = open(":memory:"),
    a = imported(rec, bytes);
  const one = stage(db, [a]).job;
  approve(db, one);
  activate(db, one);
  db.prepare("update snapshot set checked=1 where job=?").run(one);
  const two = stage(db, [a]).job;
  approve(db, two);
  activate(db, two);
  assert.equal(rows(db)[0].checked, rec.checked);
  assert.equal(rows(db, one)[0].checked, 1);
  db.close();
});
