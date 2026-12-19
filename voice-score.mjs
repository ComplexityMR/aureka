import { readFileSync } from "node:fs";
export function edits(a, b) {
  let last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (const [i, x] of a.entries()) {
    const next = [i + 1];
    for (const [j, y] of b.entries())
      next.push(
        Math.min(next[j] + 1, last[j + 1] + 1, last[j] + Number(x !== y)),
      );
    last = next;
  }
  return last.at(-1);
}
export function score(records) {
  const groups = {};
  const words = (t) =>
    t
      .normalize("NFKC")
      .toLowerCase()
      .match(/[\p{L}\p{M}\p{N}]+/gu) || [];
  for (const { language, reference, transcript, intent, correct } of records) {
    if (
      !["en", "hi", "mixed"].includes(language) ||
      !words(reference).length ||
      typeof transcript !== "string" ||
      typeof intent !== "boolean" ||
      typeof correct !== "boolean"
    )
      throw Error("invalid speech record");
    const g = (groups[language] ??= {
      clips: 0,
      words: 0,
      errors: 0,
      intent: 0,
      correct: 0,
    });
    g.clips++;
    g.words += words(reference).length;
    g.errors += edits(words(reference), words(transcript));
    g.intent += Number(intent);
    g.correct += Number(correct);
  }
  return Object.fromEntries(
    Object.entries(groups).map(([lang, g]) => [
      lang,
      {
        ...g,
        wer: g.errors / g.words,
        intentRate: g.intent / g.clips,
        answerRate: g.correct / g.clips,
      },
    ]),
  );
}
if (process.argv[1]?.endsWith("voice-score.mjs")) {
  const data = JSON.parse(readFileSync("data/voice.json", "utf8"));
  console.log(score(data));
}
