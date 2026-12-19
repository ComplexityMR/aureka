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
