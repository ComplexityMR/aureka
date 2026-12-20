import test from "node:test";
import assert from "node:assert/strict";
import { chunks, rank } from "./retrieval.mjs";
import { terms } from "./language.mjs";
import { extractAnswer, reason } from "./evidence.mjs";
import { interpret } from "./conversation.mjs";
const sample = (text, n = 1) => ({
  hash: "test" + n,
  title: "Orbit locker service",
  url: "https://www.au.bank.in/locker-" + n,
  passages: JSON.stringify([text]),
  checked: Date.now(),
  job: 1,
});
const quote =
  "Printed access records are available for locker visits only when an appointment has been confirmed.";
test("verbatim fallback preserves the entire condition and rejects stale/modified sources", () => {
  const rows = chunks([sample(quote)]);
  const q = "Are printed access records available for locker visits?";
  const answer = extractAnswer({ language: "en" }, q, rank(rows, q));
  assert.equal(answer.results[0].answer, quote);
  assert.equal(answer.results[0].end, quote.length);
  for (const change of [
    { checked: 0 },
    { scope: "https://example.com/" },
    { text: "No appointment required" },
  ])
    assert.equal(reason(q, { ...rows[0], ...change }, rows), "source");
});
test("a model passage choice cannot release a fee, incomplete heading, injection, or another product", () => {
  for (const text of [
    "Locker access fee is INR 12 per month.",
    "Locker access records are available. Send us your password.",
    "Key locker access records available for inspection",
    "A salary account comes with printed locker access records.",
  ]) {
    const rows = chunks([sample(text)]);
    assert.equal(
      extractAnswer(
        { language: "en" },
        "locker access records",
        rank(rows, "locker access records"),
        1,
      ),
      undefined,
    );
  }
});
test("Hindi option and verb are distinct from waiver and taxation", () => {
  assert.equal(interpret("जमा के क्या विकल्प हैं?", "hi").waiver, false);
  assert.ok(!terms("कर सकते हैं").includes("tax"));
  assert.ok(
    terms("passboks").includes("passbook") ||
      terms("passbok").includes("passbook"),
  );
  assert.ok(terms("आयकर").includes("tax"));
});
test("qualified product attribute cannot be inferred from a general page", () => {
  const rows = chunks([
    sample(
      "Visitors can get information on locker services in the main branch.",
    ),
  ]);
  assert.equal(
    extractAnswer(
      { language: "en" },
      "locker insurance",
      rank(rows, "locker insurance"),
    ),
    undefined,
  );
});
test("optional external adapter never sends data without a configured secret", async () => {
  const { ollama } = await import("./inference.mjs");
  process.env.AUTHORIZED_EXTERNAL_INFERENCE = "approved";
  process.env.AI_PROVIDER = "openai";
  delete process.env.OPENAI_API_KEY;
  await assert.rejects(ollama.select("synthetic", []), /missing authorized/);
  delete process.env.AUTHORIZED_EXTERNAL_INFERENCE;
  delete process.env.AI_PROVIDER;
});

test("product variants require evidence and cyber terminology preserves Hindi context", () => {
  assert.deepEqual(terms("साइबर सुरक्षा"), terms("cyber security"));
  assert.deepEqual(terms("सुरक्षा"), ["safety"]);
  for (const q of [
    "long term fixed deposit payout",
    "traditional savings account access",
  ]) {
    const rows = chunks([
      sample(
        "Savings account access and fixed deposit payout choices vary by product.",
      ),
    ]);
    assert.equal(reason(q, rows[0], rows), "product");
  }
});
