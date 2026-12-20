import { navigation } from "./inventory.mjs";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import {
  open,
  refreshState,
  report,
  activate,
  validatedRows,
  blocked,
} from "./store.mjs";
import { experiment } from "./lab.mjs";
import { rerank } from "./vectors.mjs";
import { discover } from "./dynamic.mjs";
const db = open(),
  origin = "http://127.0.0.1:3210";
const files = {
  "/lab": "lab.html",
  "/lab.js": "lab.js",
  "/": "index.html",
  "/app.js": "app.js",
  "/style.css": "style.css",
  "/admin": "admin.html",
  "/admin.js": "admin.js",
  "/demo": "demo.html",
  "/v1/widget.js": "widget.js",
};
let budget = 150,
  child;
setInterval(() => (budget = 150), 60000).unref();
function refresh(resume = false) {
  if (
    child ||
    blocked(db) ||
    db
      .prepare(
        "select 1 from jobs join runs on jobs.id=runs.job where state='running' and heartbeat>?",
      )
      .get(Date.now() - 600000)
  )
    return false;
  child = spawn(
    process.execPath,
    resume ? ["crawl.mjs", "--resume"] : ["crawl.mjs"],
    {
      windowsHide: true,
      stdio: "ignore",
    },
  );
  child.once("error", () => (child = null));
  child.once("exit", () => (child = null));
  return true;
}
function schedule() {
  if (!refreshState(db).due) return;
  const paused = db
    .prepare(
      "select scope from jobs join runs on jobs.id=runs.job where state='paused' order by jobs.id desc limit 1",
    )
    .get();
  refresh(
    paused?.scope === (process.env.CRAWL_SCOPE === "full" ? "full" : "sample"),
  );
}
if (process.env.AUTO_REFRESH !== "off") {
  schedule();
  setInterval(schedule, 600000).unref();
}
const server = createServer(async (req, res) => {
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'",
  );
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const fail = (code) => res.writeHead(code).end();
  const send = (data) => {
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(data));
  };
  try {
    if (
      req.headers.host !== "127.0.0.1:3210" ||
      (req.headers.origin && req.headers.origin !== origin)
    )
      return fail(403);
    if (Object.hasOwn(files, req.url)) {
      const file = files[req.url];
      res.setHeader(
        "Content-Type",
        (file.endsWith(".js")
          ? "text/javascript"
          : file.endsWith(".css")
            ? "text/css"
            : "text/html") + "; charset=utf-8",
      );
      return res.end(readFileSync(file));
    }
    if (req.url === "/health")
      return send({
        overdue: refreshState(db).overdue,
        ready: validatedRows(db).some((r) => Date.now() - r.checked < 86400000),
      });
    if (req.url === "/v1/config")
      return send({ enabled: process.env.WIDGET !== "off", version: 1 });
    if (--budget < 0) return fail(429);
    if (["/v1/lab/clear", "/v1/lab/conflict"].includes(req.url))
      return send(experiment(req.url.endsWith("conflict")));
    if (req.url === "/v1/admin") {
      const key = process.env.ADMIN_TOKEN;
      if (
        !key ||
        key.length < 32 ||
        req.headers.authorization !== "Bearer " + key
      )
        return fail(401);
      if (req.method === "GET")
        return send({ ...report(db), blocked: blocked(db) });
      if (req.method !== "POST" || req.headers.origin !== origin)
        return fail(403);
      const action = req.headers["x-action"];
      if (action === "pause") {
        if (
          !db
            .prepare(
              "update runs set paused=1 where job in (select id from jobs where state='running')",
            )
            .run().changes
        )
          return fail(409);
      } else if (action === "refresh" || action === "resume") {
        if (!refresh(action === "resume")) return fail(409);
      } else if (/^rollback-\d+$/.test(action))
        activate(db, Number(action.slice(9)));
      else return fail(400);
      return send({ ...report(db), blocked: blocked(db) });
    }
    if (req.url !== "/v1/ask" || req.method !== "POST") return fail(404);
    if (req.headers["content-type"] !== "application/json") return fail(415);
    let data = "";
    req.setEncoding("utf8");
    for await (const chunk of req) {
      data += chunk;
      if (data.length > 1500) return fail(413);
    }
    const { question, context, locale } = JSON.parse(data);
    if (
      typeof question !== "string" ||
      !question.trim() ||
      question.length > 250
    )
      return fail(400);
    if (
      (context != null &&
        (typeof context !== "string" || context.length > 80)) ||
      (locale != null && !["en", "hi", "mixed", "auto"].includes(locale))
    )
      return fail(400);
    const candidates = await discover(
      question,
      validatedRows(db),
      context,
      locale,
    );
    // A single supported answer cannot change rank. Avoid unnecessary inference.
    const answer =
      !candidates.outcome && candidates.results?.length > 1
        ? await rerank(db, question, candidates)
        : candidates;
    if (answer.links?.length || answer.results?.length) {
      const active = db.prepare("select job from active").get()?.job;
      if (
        [...(answer.results || []), ...(answer.links || [])].some(
          (row) => row.job !== active || Date.now() - row.checked >= 86400000,
        )
      )
        return send({ status: "unknown", results: [] });
      answer.results = answer.results.slice(0, 2);
    }
    if (
      answer.status === "unknown" &&
      !answer.results?.length &&
      !answer.hold &&
      !["clarify", "conflict"].includes(answer.outcome)
    ) {
      answer.navigation = navigation(db, question);
      if (answer.navigation.length && !answer.messages?.some((m) => m.code)) {
        answer.links = [];
        answer.messages = [];
        answer.context = undefined;
        answer.outcome = "navigation";
      }
    }
    send(answer);
  } catch {
    fail(400);
  }
});
server.requestTimeout = 10000;
server.listen(3210, "127.0.0.1");
export { server };
