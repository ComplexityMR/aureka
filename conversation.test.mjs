import test from "node:test";
import assert from "node:assert/strict";
import { ask } from "./search.mjs";
import { rerank } from "./vectors.mjs";
const url = "https://www.au.bank.in/premium-banking/savings-account/au-royale";
const checklist =
  "Video Banking: You can open an AU Royale Savings Account via Video Banking. You need your PAN Card and Aadhaar Card.";
function fixture(text = checklist, scope = url) {
  return {
    url: scope,
    hash: "fixture-" + scope,
    checked: Date.now(),
    job: 3,
    passages: JSON.stringify([text]),
  };
}
const pages = [fixture()];
test("generic savings cannot inherit a product checklist or a rate", () => {
  const result = ask("What is a savings account?", pages, "royale");
  assert.equal(result.context, "savings");
  assert.deepEqual(result.results, []);
  const rate = ask(
    "Give the guaranteed interest rate for AU Royale today",
    pages,
  );
  assert.equal(rate.messages[0].code, "rate");
  assert.equal(rate.official, url);
  assert.doesNotMatch(rate.messages[0].body, /\d|%/);
  assert.equal(rate.results.length, 0);
});
test("separate fee notice, localized documents and unresolved exception", () => {
  const result = ask("AU Royale monthly fee and PAN?", pages);
  assert.equal(result.results.length, 1);
  assert.equal(result.messages[0].heading, "Monthly fee");
  assert.equal(result.results[0].text, checklist);
  for (const [locale, expected] of [
    ["hi", /आधार/],
    ["mixed", /kholne/],
    ["en", /Video Banking/],
  ]) {
    const follow = ask(
      "Can I open it without those documents?",
      pages,
      result.context,
      2,
      locale,
    );
    assert.equal(follow.messages[0].code, "waiver");
    assert.match(follow.results[0].answer, expected);
    assert.equal(follow.results[0].text, checklist);
  }
  assert.equal(
    ask("Without those documents?", pages).messages[0].code,
    "clarify",
  );
  assert.match(
    ask("AU Royale Savings Account खोलने के लिए कौन-कौन से डॉक्यूमेंट चाहिए?", pages)
      .results[0].answer,
    /पैन कार्ड/,
  );
  assert.equal(
    ask("What is the interest rate?", pages, "royale").context,
    "royale",
  );
});
test("prior topic never revives stale or conflicting claims", () => {
  const stale = { ...fixture(), checked: Date.now() - 86400001 };
  assert.deepEqual(ask("Documents?", [stale], "royale").results, []);
  const conflicting = fixture(
    checklist.replace("PAN Card", "alternative"),
    url + "-other",
  );
  const reply = ask("Documents?", [...pages, conflicting], "royale");
  assert.equal(reply.hold, "conflict");
  assert.deepEqual(reply.results, []);
});
test("unavailable local model keeps the verified lexical answer unchanged", async (t) => {
  const previous = process.env.EMBEDDINGS;
  t.after(() => {
    if (previous === undefined) delete process.env.EMBEDDINGS;
    else process.env.EMBEDDINGS = previous;
  });
  process.env.EMBEDDINGS = "on";
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    throw Error("offline");
  });
  const result = ask("AU Royale PAN", pages);
  const copy = structuredClone(result);
  assert.deepEqual(
    await rerank({ prepare: () => ({}) }, "AU Royale PAN", result),
    copy,
  );
  assert.equal(fetch.mock.callCount(), 1);
});
