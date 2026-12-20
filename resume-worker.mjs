import { open, resumeAfter } from "./store.mjs";
import { crawl } from "./crawl.mjs";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";

export function plan(db, job, now = Date.now()) {
  const item = db
    .prepare(
      "select state,scope,staged,paused from jobs join runs on jobs.id=runs.job where job=?",
    )
    .get(job);
  if (
    item?.scope !== "full" ||
    item.state !== "paused" ||
    !item.staged ||
    item.paused ||
    db.prepare("select 1 from jobs where state='running'").get()
  )
    return { state: "stop" };
  const delay = resumeAfter(db) - now;
  return delay > 0 ? { state: "waiting", delay } : { state: "eligible" };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const job = Number(process.argv[2]);
  if (!Number.isSafeInteger(job) || job <= 0)
    throw Error("Pass a staged full job number");
  const db = open();
  try {
    let current = plan(db, job);
    console.log(JSON.stringify({ job, pid: process.pid, ...current }));
    while (current.state === "waiting") {
      await sleep(Math.min(current.delay + 1000, 60000));
      current = plan(db, job);
    }
    if (current.state === "eligible") {
      await crawl(
        db,
        undefined,
        { RESUME_JOB: String(job), CRAWL_DELAY_MS: "5000", EMBEDDINGS: "on" },
        true,
      );
    }
  } finally {
    db.close();
  }
}
