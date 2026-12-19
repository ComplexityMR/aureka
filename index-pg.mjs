import { open, validatedRows } from "./store.mjs";
import { indexVectors, key, model } from "./vectors.mjs";
import { postgres, chunks, retrieve, normalize } from "./retrieval.mjs";
const db = open(),
  pages = validatedRows(db),
  rows = chunks(pages);
if (!rows.length) throw Error("Empty index");
if (process.argv[2]) {
  const q = normalize(process.argv.slice(2).join(" "));
  console.log(JSON.stringify({ q, hits: await retrieve(pages, q) }, null, 2));
} else {
  await indexVectors(db, pages);
  const client = await postgres().connect();
  try {
    await client.query("begin");
    await client.query(
      "create extension if not exists vector; create table if not exists au_chunks(job bigint,ref text,scope text,title text,digest text,checked bigint,passage text,model text,embedding vector(1024),primary key(job,ref));create index if not exists au_chunks_job on au_chunks(job)",
    );
    await client.query("delete from au_chunks where job=$1", [rows[0].job]);
    const read = db.prepare(
      "select vector from vectors where model=? and digest=?",
    );
    for (const r of rows) {
      const b = read.get(model, key(r.text)).vector;
      const v = new Float32Array(b.slice().buffer);
      await client.query(
        "insert into au_chunks values($1,$2,$3,$4,$5,$6,$7,$8,$9)",
        [
          r.job,
          r.ref,
          r.scope,
          r.title,
          r.hash,
          r.checked,
          r.text,
          model,
          JSON.stringify([...v]),
        ],
      );
    }
    await client.query("commit");
    console.log({
      job: rows[0].job,
      documents: pages.length,
      chunks: rows.length,
      model,
    });
  } finally {
    client.release();
    await postgres().end();
  }
}
