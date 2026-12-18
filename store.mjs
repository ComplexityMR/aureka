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
pragma user_version=1;`);
  return db;
}
export function rows(
  db,
  job = db.prepare("select job from active").get()?.job ?? 0,
) {
  return db
    .prepare("select * from snapshot join versions using(hash) where job=?")
    .all(job);
}
export function activate(db, id) {
  const result = db
    .prepare(
      `insert or replace into active select 1,id from jobs where id=? and state='ready' and (select min(checked) from snapshot where job=jobs.id)>?`,
    )
    .run(id, Date.now() - 86400000);
  if (!result.changes) throw Error("invalid snapshot");
}
export function report(db) {
  return {
    jobs: db.prepare("select * from jobs order by id desc limit 20").all(),
    active: db.prepare("select job from active").get()?.job,
    sources: rows(db).map(({ passages, ...s }) => ({
      ...s,
      stale: Date.now() - s.checked >= 86400000,
    })),
    outcomes: db
      .prepare("select * from outcomes order by job desc limit 100")
      .all(),
  };
}
