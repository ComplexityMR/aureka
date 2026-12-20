import { overview } from "./inventory.mjs";
import { createHash } from "node:crypto";
import { inspectFacts } from "./facts.mjs";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
export function open(path = "data/index.db") {
  mkdirSync("data", { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`pragma busy_timeout=3000; pragma journal_mode=WAL;
create table if not exists jobs(id integer primary key, started integer, finished integer, state text, eligible integer default 0, excluded integer default 0);
create unique index if not exists one_worker on jobs(state) where state='running';
create table if not exists outcomes(job integer,url text,state text,primary key(job,url));
create table if not exists versions(hash text primary key, passages text);
create table if not exists snapshot(job integer,url text,hash text,checked integer,primary key(job,url),unique(job,hash));
create table if not exists active(slot integer primary key check(slot=1),job integer);
create table if not exists titles(job integer,url text,title text,primary key(job,url));
create index if not exists queue on outcomes(job,state);
create table if not exists runs(job integer primary key, scope text, staged integer, paused integer default 0, heartbeat integer);
create table if not exists cooldown(job integer primary key,until_ms integer,code integer);
create table if not exists inventory(job integer,url text,eligible integer,primary key(job,url));
create table if not exists attempts(job integer,url text,status text,primary key(job,url));
create table if not exists validators(url text primary key,hash text,etag text,pdfs text);
create table if not exists releases(job integer primary key);
insert or ignore into releases select job from active;
create table if not exists crawl_detail(job integer,url text,target text,diagnosis text,primary key(job,url));
pragma user_version=8;`);
  return db;
}
export function rows(
  db,
  job = db.prepare("select job from active").get()?.job ?? 0,
) {
  return db
    .prepare(
      "select snapshot.*,versions.passages,titles.title from snapshot join versions using(hash) left join titles using(job,url) where snapshot.job=?",
    )
    .all(job);
}
export function validatedRows(db) {
  return rows(db).filter(
    (row) =>
      createHash("sha256").update(row.passages).digest("hex") === row.hash,
  );
}
export function activate(db, id) {
  const run = db.prepare("select scope,staged from runs where job=?").get(id);
  if (
    run?.staged &&
    !db.prepare("select 1 from releases where job=?").get(id) &&
    (db
      .prepare(
        "select 1 from snapshot s join active using(job) where not exists(select 1 from snapshot t where t.job=? and t.url=s.url) limit 1",
      )
      .get(id) ||
      db
        .prepare("select 1 from outcomes where job=? and state='pending'")
        .get(id))
  )
    throw Error("incomplete snapshot");
  if (
    rows(db, id).some(
      (r) =>
        createHash("sha256").update(r.passages).digest("hex") !== r.hash ||
        r.checked > Date.now(),
    )
  )
    throw Error("invalid snapshot");
  const result = db
    .prepare(
      `insert or replace into active select 1,id from jobs where id=? and state='ready' and (select min(checked) from snapshot where job=jobs.id)>?`,
    )
    .run(id, Date.now() - 86400000);
  if (!result.changes) throw Error("invalid snapshot");
  db.prepare("insert or ignore into releases values(?)").run(id);
}
export function refreshState(db, now = Date.now()) {
  const last = db
    .prepare("select min(checked) t from snapshot join active using(job)")
    .get().t;
  const recent = db
    .prepare(
      "select max(coalesce(finished,started)) t from jobs where state!='ready'",
    )
    .get().t;
  const running = db
    .prepare(
      "select 1 from jobs join runs on jobs.id=runs.job where state='running' and heartbeat>?",
    )
    .get(now - 600000);
  return {
    last,
    overdue: !last || now - last >= 86400000,
    due:
      !running &&
      (!recent || now - recent >= 3600000) &&
      (!last || now - last >= 22 * 3600000) &&
      !blocked(db),
  };
}
export function coverage(db, id) {
  const inventory = db
    .prepare(
      "select count(*) n,sum(eligible) eligible from inventory where job=?",
    )
    .get(id);
  const outcomes = db
    .prepare(
      "select count(*) queued,sum(state='pending') pending,sum(state='duplicate') duplicates,sum(state='canonical') canonical,sum(state in ('new','unchanged','duplicate')) extracted,sum(state not in ('new','unchanged','duplicate','pending','excluded') and state not like 'from job %' and state!='approved export') failed from outcomes where job=?",
    )
    .get(id);
  const indexed = db
    .prepare(
      "select count(*) documents,sum(json_array_length(passages)) chunks,sum(checked<=?) stale from snapshot join versions using(hash) where job=?",
    )
    .get(Date.now() - 86400000, id);
  const fetched = db
    .prepare("select sum(status='200') n from attempts where job=?")
    .get(id).n;
  return {
    ...outcomes,
    ...indexed,
    ...db
      .prepare(
        "select count(*) filter(where state='excluded') excluded,count(*) filter(where state='empty') empty,count(*) filter(where state in ('new','unchanged') or state like 'from job %' or state='approved export') indexedUrls from outcomes where job=?",
      )
      .get(id),
    fetched,
    discovered: inventory.n || null,
    eligible: inventory.eligible,
  };
}
export function report(db) {
  return {
    sitemap: overview(db),
    resumeAfter: resumeAfter(db),
    schedule: refreshState(db),
    facts: inspectFacts(rows(db)),
    jobs: db
      .prepare(
        "select jobs.*,runs.scope,runs.staged from jobs left join runs on jobs.id=runs.job order by id desc limit 20",
      )
      .all()
      .map((job) => ({ ...job, coverage: coverage(db, job.id) })),
    active: db.prepare("select job from active").get()?.job,
    sources: rows(db).map(({ passages, ...s }) => ({
      ...s,
      stale: Date.now() - s.checked >= 86400000,
    })),
    counts: db
      .prepare(
        "select job,state,count(*) n from outcomes group by job,state order by job desc limit 120",
      )
      .all(),
    outcomes: db
      .prepare(
        "select o.*,c.target,c.diagnosis from outcomes o left join crawl_detail c using(job,url) where state!='pending' order by o.job desc,o.rowid desc limit 200",
      )
      .all(),
  };
}
export function resumeAfter(db) {
  const header = db
    .prepare("select max(until_ms) deadline from cooldown")
    .get().deadline;
  const legacy = db
    .prepare(
      "select max(jobs.finished) t from jobs join outcomes on jobs.id=outcomes.job where outcomes.state in ('429','403','503')",
    )
    .get().t;
  return Math.max(header || 0, legacy ? legacy + 86400000 : 0);
}
export function blocked(db) {
  return resumeAfter(db) > Date.now();
}
export function recordBlock(db, id, code, retryAfter = "", now = Date.now()) {
  if (![403, 429, 503].includes(Number(code))) return;
  const seconds = /^\d+$/.test(retryAfter) ? Number(retryAfter) : null;
  const retry =
    seconds === null ? Date.parse(retryAfter) : now + seconds * 1000;
  const until = Math.max(
    now + 86400000,
    Number.isSafeInteger(retry) ? retry : 0,
  );
  db.prepare("insert or replace into cooldown values(?,?,?)").run(
    id,
    until,
    Number(code),
  );
}
export function mustStage(db, id) {
  const missing = db
    .prepare(
      `select 1 from snapshot previous join active on previous.job=active.job
where not exists(select 1 from snapshot fresh where fresh.job=? and fresh.url=previous.url) limit 1`,
    )
    .get(id);
  const failed = db
    .prepare(
      "select 1 from outcomes where job=? and state not in ('new','unchanged','duplicate','empty','excluded') limit 1",
    )
    .get(id);
  return Boolean(missing || failed);
}
