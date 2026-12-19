import { test } from "node:test";
import assert from "node:assert/strict";
import { score } from "./voice-score.mjs";
test("synthetic transcript scoring handles Devanagari and missing words", () => {
  const s = score([
    {
      language: "hi",
      reference: "मेरा सवाल क्या है",
      transcript: "सवाल क्या है",
      intent: true,
      correct: false,
    },
  ]);
  assert.equal(s.hi.wer, 0.25);
  assert.equal(s.hi.intentRate, 1);
  assert.equal(s.hi.answerRate, 0);
});
