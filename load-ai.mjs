import { writeFileSync } from "node:fs";
process.env.AUTO_REFRESH = "off";
const { server } = await import("./server.mjs");
const load = [];
try {
  for (const users of [1, 10, 20]) {
    const start = performance.now();
    const rows = await Promise.all(
      Array.from({ length: users }, async () => {
        const t = performance.now();
        try {
          const response = await fetch("http://127.0.0.1:3210/v1/ask", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              question: "Explain tenure diversification",
            }),
            signal: AbortSignal.timeout(125000),
          });
          const answer = await response.json();
          return {
            ms: Math.round(performance.now() - t),
            error: !response.ok,
            links: !!answer.links?.length,
            degraded: !!answer.degraded,
            extracted: answer.results?.some((r) => r.kind === "span") || false,
            generated:
              answer.results?.some((r) => r.kind === "generated") || false,
          };
        } catch {
          return { ms: Math.round(performance.now() - t), error: true };
        }
      }),
    );
    const elapsed = performance.now() - start;
    const sorted = rows.map((r) => r.ms).sort((a, b) => a - b);
    const stats = {
      users,
      ms: Math.round(elapsed),
      rps: (users * 1000) / elapsed,
      p50: sorted[Math.ceil(users * 0.5) - 1],
      p95: sorted[Math.ceil(users * 0.95) - 1],
      slowest: sorted.at(-1),
      errors: rows.filter((r) => r.error).length,
      withLinks: rows.filter((r) => r.links).length,
      degraded: rows.filter((r) => r.degraded).length,
      extracted: rows.filter((r) => r.extracted).length,
      generated: rows.filter((r) => r.generated).length,
      nodeRssMiB: Math.round(process.memoryUsage().rss / 1048576),
    };
    console.log(stats);
    load.push(stats);
  }
  writeFileSync(
    `submission/load-${Date.now()}.json`,
    JSON.stringify(load, null, 2) + "\n",
  );
} finally {
  server.close();
}
