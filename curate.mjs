// Build a distinct reviewed release without changing the source jobs or their check times.
import { open, rows } from "./store.mjs";
import { restricted } from "./ingest.mjs";
import { allowed } from "./extract.mjs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
const db = open(),
  ids = process.argv.slice(2).map(Number);
if (!ids.length) throw Error("Supply reviewed job IDs");
const selected = new Map();
for (const id of ids) {
  const job = db.prepare("select * from jobs where id=?").get(id);
  if (!job || !["paused", "ready"].includes(job.state))
    throw Error("Unusable job");
  for (const row of rows(db, id)) {
    if (
      job.state === "paused" &&
      !/\/(digital-banking-units|aadhaar-services|asset-classification-norms.pdf)$/.test(
        row.url,
      )
    )
      continue;
    if (
      !allowed(row.url) ||
      restricted(row.passages) ||
      /prepaid-card|salary-account/.test(row.url)
    )
      continue;
    if (createHash("sha256").update(row.passages).digest("hex") !== row.hash)
      throw Error("Digest mismatch");
    if (Date.now() - row.checked >= 86400000 || Date.now() < row.checked)
      throw Error("Expired");
    selected.set(row.url, row);
  }
}
db.exec("begin immediate");
const now = Date.now();
const job = db
  .prepare(
    "insert into jobs(started,finished,state,eligible) values(?,?,'ready',?)",
  )
  .run(now, now, selected.size).lastInsertRowid;
db.prepare("insert into runs values(?,'reviewed',1,0,?)").run(job, now);
for (const row of selected.values()) {
  db.prepare("insert into snapshot values(?,?,?,?)").run(
    job,
    row.url,
    row.hash,
    row.checked,
  );
  db.prepare("insert into titles values(?,?,?)").run(job, row.url, row.title);
  db.prepare("insert into outcomes values(?,?,?)").run(
    job,
    row.url,
    "from job " + row.job,
  );
}
db.exec("commit");
try {
  execFileSync(process.execPath, ["verify-live.mjs", String(job)], {
    stdio: "inherit",
  });
} catch (error) {
  db.prepare("update jobs set state='failed' where id=?").run(job);
  throw error;
}
console.log("Reviewed release ready for activation", job);
