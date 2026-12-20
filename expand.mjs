import { open, rows } from "./store.mjs";
import { allowed } from "./extract.mjs";
import { parseContent, restricted, savePage } from "./ingest.mjs";
import { key, indexVectors } from "./vectors.mjs";
import { pathToFileURL } from "node:url";
import { readFileSync, realpathSync, statSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { inspectFacts } from "./facts.mjs";

function validate(r) {
  if (
    !allowed(r.url) ||
    restricted(r.passages) ||
    key(r.passages) !== r.hash ||
    !JSON.parse(r.passages).length ||
    !Number.isSafeInteger(r.checked) ||
    r.checked > Date.now() ||
    r.checked <= Date.now() - 86400000
  )
    throw Error("Invalid, restricted or expired document");
}
export function stage(db, additions) {
  if (!additions.length) throw Error("Empty batch");
  const now = Date.now();
  db.exec("begin immediate");
  try {
    // Only allow a revalidated copy to replace an inherited version.
    const renewal = new Map(additions.map((x) => [x.url, x]));
    const current = rows(db).filter((old) => {
      const candidate = renewal.get(old.url);
      if (!candidate) return true;
      if (candidate.hash !== old.hash || candidate.checked <= old.checked)
        throw Error("Duplicate or changed baseline requires a separate review");
      return false;
    });
    const job = db
      .prepare(
        "insert into jobs(started,finished,state,eligible) values(?,?,'review',?)",
      )
      .run(now, now, current.length + additions.length).lastInsertRowid;
    db.prepare("insert into runs values(?,'increment',1,0,?)").run(job, now);
    for (const r of [...current, ...additions]) {
      validate(r);
      if (
        savePage(db, job, {
          target: r.url,
          title: r.title,
          passages: JSON.parse(r.passages),
        }) === "duplicate"
      )
        throw Error("Duplicate URL or digest");
      db.prepare("update snapshot set checked=? where job=? and url=?").run(
        r.checked,
        job,
        r.url,
      );
      db.prepare("insert into outcomes values(?,?,?)").run(
        job,
        r.url,
        r.job ? "from job " + r.job : "approved export",
      );
    }
    const conflicts = inspectFacts(rows(db, job)).filter(
      (x) => x.reason === "conflict",
    ).length;
    db.exec("commit");
    return { job, conflicts };
  } catch (e) {
    db.exec("rollback");
    throw e;
  }
}
export function imported(record, bytes) {
  if (
    !allowed(record.url) ||
    !["html", "pdf"].includes(record.format) ||
    bytes.length > 5000000 ||
    key(bytes) !== record.sha256 ||
    (record.format === "pdf") !==
      (bytes.subarray(0, 5).toString() === "%PDF-") ||
    (record.format === "html" &&
      !/<(?:html|main|article|body)\b/i.test(bytes.toString()))
  )
    throw Error("Invalid export");
  const p = parseContent(bytes, record.url);
  if (p.target !== record.url) throw Error("Canonical mismatch");
  const passages = JSON.stringify(p.passages);
  const r = {
    url: p.target,
    title: p.title,
    passages,
    hash: key(passages),
    checked: record.checked,
  };
  validate(r);
  return r;
}
export function approve(db, id) {
  db.exec("begin immediate");
  try {
    const batch = rows(db, id);
    if (
      !batch.length ||
      rows(db).some(
        (old) =>
          !batch.some(
            (r) =>
              r.url === old.url &&
              r.hash === old.hash &&
              r.checked >= old.checked,
          ),
      ) ||
      inspectFacts(batch).some((x) => x.reason === "conflict")
    )
      throw Error("Review active baseline or conflicts");
    batch.forEach(validate);
    if (
      !db
        .prepare(
          "update jobs set state='ready' where id=? and state='review' and eligible=?",
        )
        .run(id, batch.length).changes
    )
      throw Error("Invalid batch");
    db.exec("commit");
  } catch (e) {
    db.exec("rollback");
    throw e;
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const db = open(),
    [mode, arg, ...urls] = process.argv.slice(2);
  if (mode === "approve") {
    const id = Number(arg);
    await indexVectors(db, rows(db, id));
    approve(db, id);
    console.log("Staged only", id);
  } else if (mode === "recover") {
    const source = rows(db, Number(arg));
    console.log(
      stage(
        db,
        urls.map((url) => {
          const r = source.find((r) => r.url === url);
          if (!r) throw Error("Unknown source");
          return r;
        }),
      ),
    );
  } else if (mode === "export") {
    const root = realpathSync("data"),
      manifest = realpathSync(resolve(root, "approved.json"));
    if (dirname(manifest) !== root || statSync(manifest).size > 5000000)
      throw Error("Invalid manifest");
    const raw = readFileSync(manifest);
    if (key(raw) !== arg) throw Error("Require approved manifest digest");
    const records = JSON.parse(raw);
    console.log(
      stage(
        db,
        records.map((r) => {
          if (!/^[a-f0-9]{64}$/.test(r.sha256)) throw Error("Invalid digest");
          const file = realpathSync(resolve(root, r.sha256));
          if (dirname(file) !== root || statSync(file).size > 5000000)
            throw Error("Invalid file");
          return imported(r, readFileSync(file));
        }),
      ),
    );
  } else throw Error("Use recover, export or approve");
}
