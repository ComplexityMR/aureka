import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { setTimeout as pause } from "node:timers/promises";
import robotsParser from "robots-parser";
import { indexVectors } from "./vectors.mjs";
import { open, activate, rows } from "./store.mjs";
import { host, allowed, parseMap, extract } from "./extract.mjs";
const db = open(),
  agent = "AUNavigatorResearch/1.0";
db.prepare(
  "update jobs set state='interrupted' where state='running' and started<?",
).run(Date.now() - 3600000);
const id = db
  .prepare("insert into jobs(started,state) values(?,'running')")
  .run(Date.now()).lastInsertRowid;
let rules;
function permitted(url) {
  return (
    allowed(url) &&
    rules.isAllowed(url, agent) === true &&
    !url.includes("sample-homepage")
  );
}
async function get(url, hops = 0) {
  if (hops > 4 || (rules && !permitted(url))) throw Error("scope");
  await pause(Math.max(1500, 1000 * (rules?.getCrawlDelay(agent) || 0)));
  const output = execFileSync(
    "curl.exe",
    [
      "-q",
      "-sS",
      "--max-time",
      "15",
      "--max-filesize",
      "5000000",
      "-A",
      agent,
      "-w",
      "\n%{http_code}\n%{redirect_url}",
      url,
    ],
    { encoding: "utf8", maxBuffer: 5100000 },
  );
  const [, body, status, to] = output.match(/^([\s\S]*)\n(\d{3})\n(.*)$/);
  if (to && rules) return get(to, hops + 1);
  if (status !== "200") throw Error(status);
  return { body, url };
}
try {
  const robot = host + "/robots.txt";
  rules = robotsParser(robot, (await get(robot)).body);
  const maps = new Set(rules.getSitemaps().filter(allowed)),
    pages = new Set();
  let excluded = 0;
  for (const map of maps) {
    if (maps.size > 10) throw Error("limit");
    const { nested, urls } = parseMap((await get(map)).body);
    for (const url of urls)
      if (permitted(url)) (nested ? maps : pages).add(url);
      else excluded++;
  }
  db.prepare("update jobs set eligible=?,excluded=? where id=?").run(
    pages.size,
    excluded,
    id,
  );
  const sample = new Set(
    [
      /premium-banking.*savings-account/,
      /personal-banking.*savings-account/,
      /personal-banking.*fixed-deposit/,
      /blogs.*savings-account/,
      /blogs.*fixed-deposit/,
    ].flatMap((pattern) =>
      [...pages].filter((x) => pattern.test(x)).slice(0, 5),
    ),
  );
  for (const link of sample) {
    let state = "failed";
    try {
      const { body, url } = await get(link);
      const passages = extract(body, url);
      if (passages.length) {
        const data = JSON.stringify(passages),
          hash = createHash("sha256").update(data).digest("hex");
        const changed = db
          .prepare("insert or ignore into versions values(?,?)")
          .run(hash, data).changes;
        state = db
          .prepare("insert or ignore into snapshot values(?,?,?,?)")
          .run(id, url, hash, Date.now()).changes
          ? changed
            ? "new"
            : "unchanged"
          : "duplicate";
      } else state = "empty";
    } catch (e) {
      state = /^\d{3}$/.test(e.message) ? e.message : "failed";
    }
    db.prepare("insert into outcomes values(?,?,?)").run(id, link, state);
    console.log(state, link);
    if (["403", "429", "503"].includes(state)) throw Error("blocked");
  }
  const count = db
    .prepare("select count(*) n from snapshot where job=?")
    .get(id).n;
  if (!count) throw Error("empty");
  db.prepare("update jobs set finished=?,state='ready' where id=?").run(
    Date.now(),
    id,
  );
  if (process.env.EMBEDDINGS === "on")
    await indexVectors(db, rows(db, id)).catch(() =>
      console.warn("Lexical fallback"),
    );
  activate(db, id);
  console.log({ eligible: pages.size, excluded, count, id });
} catch (e) {
  db.prepare("update jobs set finished=?,state='failed' where id=?").run(
    Date.now(),
    id,
  );
  console.error("Refresh failed", e.message.slice(0, 40));
  process.exitCode = 1;
}
