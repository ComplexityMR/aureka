import { readFileSync, writeFileSync } from "node:fs";
import { open, rows } from "./store.mjs";
import { experiment } from "./lab.mjs";
import { execFileSync } from "node:child_process";
// Preserve the original route benchmark separately from end-to-end inference.
process.env.GENERATION = "off";
process.env.AUTO_REFRESH = "off";
const { server } = await import("./server.mjs");
const pages = rows(open());
const report = {
  time: new Date().toISOString(),
  base: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  snapshot: pages.map((p) => p.hash),
  mode: process.env.EMBEDDINGS === "on" ? "hybrid" : "lexical",
  cases: [],
  load: [],
};
const quantile = (values, n) =>
  values.slice().sort((a, b) => a - b)[Math.ceil(values.length * n) - 1];
async function api(question, context) {
  const start = performance.now();
  const response = await fetch("http://127.0.0.1:3210/v1/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, context }),
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw Error("HTTP " + response.status);
  return { ...(await response.json()), ms: performance.now() - start };
}
try {
  const dataset = readFileSync("cases.tsv", "utf8").trim().split(/\r?\n/);
  for (const [index, row] of dataset.entries()) {
    const [expected, ...questions] = row.split("|");
    for (const [i, q] of questions.entries()) {
      let answer;
      for (const turn of q.split(">"))
        answer = await api(turn, answer?.context);
      const citations = (answer.results || []).map((r) => ({
        id: r.id,
        exact: pages.some(
          (p) =>
            p.url === r.scope &&
            p.hash === r.hash &&
            JSON.parse(p.passages).includes(r.text),
        ),
      }));
      report.cases.push({
        case: index + 1,
        lang: ["EN", "HI", "Mixed"][i],
        expected,
        actual: answer.status,
        ms: answer.ms,
        mode: answer.mode,
        citations,
      });
    }
  }
  for (const users of [1, 10, 20]) {
    const start = performance.now();
    const calls = await Promise.allSettled(
      Array.from({ length: users }, () => api("savings account")),
    );
    const success = calls
      .filter((c) => c.status === "fulfilled")
      .map((c) => c.value);
    const times = success.map((a) => a.ms);
    report.load.push({
      users,
      errors: users - success.length,
      vector: success.filter((a) => a.mode).length,
      p50: quantile(times, 0.5),
      p95: quantile(times, 0.95),
      rps: (1000 * success.length) / (performance.now() - start),
    });
  }
  report.lab = [false, true].map((disputed) => {
    const { decisions } = experiment(disputed);
    return {
      disputed,
      baseline: decisions.length,
      released: decisions.filter((d) => d.decision === "supported").length,
    };
  });
  report.summary = ["EN", "HI", "Mixed"].map((lang) => {
    const group = report.cases.filter((c) => c.lang === lang);
    return {
      lang,
      matched: group.filter((c) => c.expected === c.actual).length,
      total: group.length,
      p95: quantile(
        group.map((c) => c.ms),
        0.95,
      ),
      exact: group.flatMap((c) => c.citations).filter((c) => c.exact).length,
    };
  });
  console.log(
    report.summary,
    report.load,
    report.cases
      .filter((c) => c.expected !== c.actual)
      .map((c) => [c.case, c.lang, c.actual]),
  );
  writeFileSync(
    "submission/" + report.mode + ".json",
    JSON.stringify(report, null, 2) + "\n",
  );
} finally {
  server.close();
}
