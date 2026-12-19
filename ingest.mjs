import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { article } from "./extract.mjs";
export function restricted(text) {
  return /classifi(?:cation|ed)\s*[-–—:]*\s*(?:restricted|internal|confidential|private)|internal use only|strictly confidential|not for public (?:use|circulation|distribution)/i.test(
    text,
  );
}
export function parseContent(buffer, url) {
  if (buffer.subarray(0, 5).toString() === "%PDF-") {
    const result = execFileSync(
      process.execPath,
      [
        "--max-old-space-size=256",
        fileURLToPath(new URL("./pdf.mjs", import.meta.url)),
      ],
      {
        input: buffer,
        timeout: 15000,
        maxBuffer: 4000000,
        stdio: ["pipe", "pipe", "ignore"],
      },
    );
    if (restricted(result.toString())) throw Error("excluded");
    return {
      target: url,
      title: url.split("/").pop(),
      pdfs: [],
      passages: JSON.parse(result),
    };
  }
  if (/\.pdf$/i.test(url)) throw Error("invalid PDF");
  if (restricted(buffer.toString("utf8").replace(/<[^>]*>/g, " ")))
    throw Error("excluded");
  return article(buffer.toString("utf8"), url);
}
export function savePage(db, id, { target, passages, title }) {
  if (!passages.length) return "empty";
  const data = JSON.stringify(passages),
    hash = createHash("sha256").update(data).digest("hex");
  const changed = db
    .prepare("insert or ignore into versions values(?,?)")
    .run(hash, data).changes;
  const inserted = db
    .prepare("insert or ignore into snapshot values(?,?,?,?)")
    .run(id, target, hash, Date.now()).changes;
  if (inserted)
    db.prepare("insert or replace into titles values(?,?,?)").run(
      id,
      target,
      title,
    );
  return !inserted ? "duplicate" : changed ? "new" : "unchanged";
}
export function enqueue(db, id, links) {
  const add = db.prepare(
    "insert or ignore into outcomes values(?,?,'pending')",
  );
  db.exec("begin immediate");
  try {
    for (const link of links) add.run(id, link);
    db.exec("commit");
  } catch (e) {
    db.exec("rollback");
    throw e;
  }
}
export function next(db, id) {
  return db
    .prepare(
      "select url from outcomes where job=? and state='pending' order by case when url like '%product-disclosure%.pdf' or url like '%grievance%/English.pdf' or url like '%classification-norms.pdf' then 0 when url like '%schedule%charge%' or url like '%/personal-banking/%' or url like '%/business-banking/%' or url like '%/support%' or url like '%faq%' or url like '%/loans/%' or url like '%/cards/%' then 1 else 2 end,rowid limit 1",
    )
    .get(id)?.url;
}
export const curlMetadata =
  "\n%{http_code}\n%{redirect_url}\n%header{retry-after}\t%header{etag}";
export function parseResponse(output) {
  const tail = output.lastIndexOf(10),
    end = output.lastIndexOf(10, tail - 1),
    start = output.lastIndexOf(10, end - 1);
  if (start < 0 || start >= end || end >= tail) throw Error("invalid response");
  const status = output
    .subarray(start + 1, end)
    .toString()
    .trim();
  if (!/^\d{3}$/.test(status)) throw Error("invalid status");
  const [retryAfter, tag] = output
    .subarray(tail + 1)
    .toString()
    .split("\t");
  return {
    ...(tag && /^(W\/)?"[\w.:+-]{1,128}"$/.test(tag) ? { etag: tag } : {}),
    status,
    body: output.subarray(0, start),
    to: output
      .subarray(end + 1, tail)
      .toString()
      .trim(),
    retryAfter: retryAfter.trim(),
  };
}
