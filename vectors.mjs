import { createHash } from "node:crypto";
export const model = "qwen3-embedding:0.6b";
export const key = (text) => createHash("sha256").update(text).digest("hex");
let busy = 0;
export async function embed(input, timeout) {
  const result = await fetch("http://127.0.0.1:11434/api/embed", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      input,
      truncate: false,
      options: { num_ctx: 1024, num_gpu: 0, num_thread: 4 },
    }),
    signal: AbortSignal.timeout(timeout),
  });
  if (!result.ok) throw Error("provider unavailable");
  const { embeddings } = await result.json();
  if (
    embeddings.length !== input.length ||
    embeddings.some((v) => v.length !== 1024 || !v.every(Number.isFinite))
  )
    throw Error("embedding shape");
  return embeddings;
}
export async function indexVectors(db, pages) {
  db.exec(
    "create table if not exists vectors(model text, digest text, vector blob, primary key(model,digest))",
  );
  const exists = db.prepare("select 1 from vectors where model=? and digest=?");
  const save = db.prepare("insert or ignore into vectors values(?,?,?)");
  const todo = [
    ...new Set(pages.flatMap((p) => JSON.parse(p.passages))),
  ].filter((t) => !exists.get(model, key(t)));
  for (let i = 0; i < todo.length; i += 8) {
    const batch = todo.slice(i, i + 8),
      vectors = await embed(batch, 60000);
    vectors.forEach((v, j) =>
      save.run(model, key(batch[j]), new Float32Array(v)),
    );
  }
  return todo.length;
}
export async function rerank(db, question, answer) {
  if (
    answer.status !== "extracts" ||
    process.env.EMBEDDINGS !== "on" ||
    busy >= 2
  )
    return answer;
  busy++;
  try {
    const find = db.prepare(
      "select vector from vectors where model=? and digest=?",
    );
    const [query] = await embed([question], 5500);
    const scores = answer.results.map((row, i) => {
      const bytes = find.get(model, key(row.text))?.vector;
      if (!bytes || bytes.length !== 4096) throw Error("missing vector");
      const vector = new Float32Array(bytes.slice().buffer);
      return {
        row,
        i,
        similarity: vector.reduce((s, x, j) => s + x * query[j], 0),
      };
    });
    scores.sort((a, b) => b.similarity - a.similarity);
    scores.forEach((s, j) => (s.rank = 1 / (61 + s.i) + 1 / (61 + j)));
    scores.sort((a, b) => b.rank - a.rank || b.similarity - a.similarity);
    return { ...answer, mode: model, results: scores.map((s) => s.row) };
  } catch {
    return answer;
  } finally {
    busy--;
  }
}
