import { test } from "node:test";
import assert from "node:assert/strict";
import {
  open,
  coverage,
  validatedRows,
  refreshState,
  activate,
} from "./store.mjs";
import { crawl } from "./crawl.mjs";
import { host } from "./extract.mjs";
import { retrieve } from "./retrieval.mjs";
test("full nested scope, robot exclusions, pause, redirect, duplicate, searchable refresh and rollback", async () => {
  process.env.EMBEDDINGS = "off";
  const db = open(":memory:");
  const map = ["locker", "copy", "excluded", "old"]
    .map((p) => "<url><loc>" + host + "/" + p + "</loc></url>")
    .join("");
  let version = "evenings";
  const fetchLocal = (url) => {
    let to = "";
    const body = {
      "/robots.txt":
        "User-agent: *\nDisallow: /excluded\nSitemap: " + host + "/map.xml",
      "/map.xml":
        "<sitemapindex><sitemap><loc>" +
        host +
        "/inner.xml</loc></sitemap></sitemapindex>",
      "/inner.xml": "<urlset>" + map + "</urlset>",
      "/old": "",
      "/cards":
        "<main><p>The Orbit plastic card comes with personalised printed artwork.</p></main>",
      "/locker":
        "<main><p>The synthetic vault has locker access available in the " +
        version +
        ".</p></main>",
      "/copy":
        "<main><p>The synthetic vault has locker access available in the " +
        version +
        ".</p></main>",
    }[new URL(url).pathname];
    assert.notEqual(body, undefined);
    if (url.endsWith("/old")) to = host + "/cards";
    return Buffer.from(body + "\n" + (to ? "301" : "200") + "\n" + to + "\n");
  };
  const env = { CRAWL_SCOPE: "full", CRAWL_BATCH: "1" };
  assert.ok(refreshState(db).due);
  const id = await crawl(db, fetchLocal, env, false);
  assert.equal(coverage(db, id).pending, 2);
  assert.equal(validatedRows(db).length, 0);
  env.CRAWL_BATCH = "12";
  await crawl(db, fetchLocal, env, true);
  const c = coverage(db, id);
  assert.deepEqual(
    [c.discovered, c.eligible, c.duplicates, c.documents, c.chunks, c.pending],
    [4, 3, 1, 2, 2, 0],
  );
  assert.equal(refreshState(db).due, false);
  assert.ok(refreshState(db, Date.now() + 86400001).overdue);
  assert.match(
    (await retrieve(validatedRows(db), "locker access"))[0].row.text,
    /evenings/,
  );
  version = "mornings";
  await crawl(db, fetchLocal, env, false);
  assert.match(
    (await retrieve(validatedRows(db), "locker access"))[0].row.text,
    /mornings/,
  );
  activate(db, id);
  assert.match(
    (await retrieve(validatedRows(db), "locker access"))[0].row.text,
    /evenings/,
  );
  db.close();
});
test("conditional recheck accepts only a matching stored validator and reuses the active digest", async () => {
  const db = open(":memory:");
  const env = { CRAWL_SCOPE: "full" };
  let calls = 0;
  const transport = (url, headers) => {
    if (url.endsWith("robots.txt"))
      return Buffer.from(
        "User-agent: *\nAllow: /\nSitemap: " + host + "/s.xml\n200\n\n",
      );
    if (url.endsWith(".xml"))
      return Buffer.from(
        "<urlset><url><loc>" + host + "/example</loc></url></urlset>\n200\n\n",
      );
    if (++calls === 1)
      return Buffer.from(
        '<main><p>Example storage service accepts sealed containers on weekdays.</p></main>\n200\n\n\t"one"',
      );
    assert.deepEqual(headers, ["-H", 'If-None-Match: "one"']);
    return Buffer.from("\n304\n\n");
  };
  await crawl(db, transport, env, false);
  const old = validatedRows(db)[0];
  await crawl(db, transport, env, false);
  assert.equal(calls, 2);
  const fresh = validatedRows(db)[0];
  assert.equal(fresh.hash, old.hash);
  assert.notEqual(fresh.job, old.job);
  db.close();
});
test("delayed worker honors legacy and extended blocks, pause and challenge", async () => {
  const { plan } = await import("./resume-worker.mjs");
  const db = open(":memory:");
  const now = Date.now();
  db.exec(
    "insert into jobs(id,state) values(1,'paused'),(2,'failed');insert into runs(job,scope,staged) values(1,'full',1);insert into outcomes values(2,'limited','429'),(1,'pending','pending')",
  );
  db.prepare("update jobs set finished=? where id=2").run(now);
  assert.equal(plan(db, 1, now).delay, 86400000);
  db.prepare("insert into cooldown values(2,?,429)").run(now + 172800000);
  assert.equal(plan(db, 1, now).delay, 172800000);
  assert.equal(plan(db, 1, now + 172800001).state, "eligible");
  db.exec("update runs set paused=1");
  assert.equal(plan(db, 1).state, "stop");
  db.exec(
    "update runs set paused=0;update jobs set finished=0; update cooldown set until_ms=0",
  );
  await assert.rejects(
    crawl(
      db,
      () => Buffer.from("Verify you are human\n200\n\n"),
      { RESUME_JOB: "1" },
      true,
    ),
    /403/,
  );
  assert.equal(plan(db, 1).state, "waiting");
  db.close();
});
