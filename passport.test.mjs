import test from "node:test";
import assert from "node:assert/strict";
import { verify } from "./passport.mjs";
const fee = {
  id: "B",
  scope: "Account X / standard",
  key: "monthly fee INR",
  hash: "v1",
  checked: Date.now(),
  text: "Monthly fee ₹100",
};
const other = { ...fee, id: "C", text: "Monthly fee ₹150" };
const pan = {
  ...fee,
  id: "A",
  key: "documents",
  text: "PAN card and address proof",
};
test("synthetic conflict isolates fee and resolves on refresh", () => {
  const rows = [fee, other, pan];
  assert.equal(verify(fee, rows), "conflict");
  assert.equal(verify(pan, rows), "supported");
  assert.equal(verify(fee, [fee, { ...other, text: fee.text }]), "supported");
  assert.equal(
    verify(fee, [fee, { ...other, scope: "different" }]),
    "supported",
  );
});
test("stale, forged, misquoted or changed evidence", () => {
  assert.equal(verify(fee, [fee], fee.checked + 86400000), "stale");
  for (const change of [
    { id: "Z" },
    { hash: "v0" },
    { text: "Monthly fee ₹10" },
    { scope: "other" },
  ])
    assert.equal(verify({ ...fee, ...change }, [fee]), "unsupported");
});
