import { open } from "./store.mjs";
import { restricted } from "./ingest.mjs";
const db = open();
db.exec("pragma secure_delete=on;begin immediate");
const hits = db
  .prepare(
    "select snapshot.job,snapshot.url,versions.hash,versions.passages from snapshot join versions using(hash)",
  )
  .all()
  .filter((r) => restricted(r.passages));
for (const row of hits) {
  if (db.prepare("select 1 from active where job=?").get(row.job))
    throw Error("active content requires review");
  db.prepare("delete from snapshot where job=? and hash=?").run(
    row.job,
    row.hash,
  );
  db.prepare("delete from titles where job=? and url=?").run(row.job, row.url);
  db.prepare(
    "delete from versions where hash=? and not exists(select 1 from snapshot where hash=?)",
  ).run(row.hash, row.hash);
  db.prepare("update outcomes set state='excluded' where job=? and url=?").run(
    row.job,
    row.url,
  );
}
db.exec("commit;pragma wal_checkpoint(truncate)");
console.log("Restricted staged records removed", hits.length);
