import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { gunzipSync } from "node:zlib";
import { setTimeout as pause } from "node:timers/promises";
import robotsParser from "robots-parser";
import { indexVectors } from "./vectors.mjs";
import {
  open,
  activate,
  rows,
  blocked,
  recordBlock,
  mustStage,
} from "./store.mjs";
import { host, allowed, parseMap } from "./extract.mjs";
import {
  enqueue,
  next,
  parseContent,
  savePage,
  curlMetadata,
  parseResponse,
} from "./ingest.mjs";

export async function crawl(
  db,
  transport,
  env = process.env,
  resume = process.argv.includes("--resume"),
) {
  const agent = "AUNavigatorResearch/1.0";
  if (blocked(db))
    throw Error(
      "Crawl paused after a site block. Review scope before retrying after 24 hours.",
    );
  db.prepare(
    "update jobs set state='paused' where state='running' and id in (select job from runs where heartbeat<?) and exists(select 1 from outcomes where job=jobs.id and state='pending')",
  ).run(Date.now() - 600000);
  db.prepare(
    "update jobs set state='interrupted' where state='running' and started<? and id not in (select job from runs where heartbeat>=?)",
  ).run(Date.now() - 3600000, Date.now() - 600000);

  const id = resume
    ? db.prepare("select max(id) id from jobs where state='paused'").get().id
    : db
        .prepare("insert into jobs(started,state) values(?,'running')")
        .run(Date.now()).lastInsertRowid;
  if (resume && env.RESUME_JOB && Number(env.RESUME_JOB) !== id)
    throw Error("Paused job changed");
  if (
    resume &&
    (!id ||
      !db
        .prepare(
          "update jobs set state='running' where id=? and state='paused'",
        )
        .run(id).changes)
  )
    throw Error("No paused run");
  if (!resume)
    db.prepare("insert into runs values(?,?,?,0,?)").run(
      id,
      env.CRAWL_SCOPE === "full" ? "full" : "sample",
      Number(env.STAGE_ONLY === "on"),
      Date.now(),
    );
  const run = db.prepare("select * from runs where job=?").get(id);
  const full = run.scope === "full";
  db.prepare("update runs set paused=0 where job=?").run(id);
  let remaining = Number(env.CRAWL_BATCH || Infinity);
  const minDelay = Number(env.CRAWL_DELAY_MS || 3500);
  let pressure = 1;
  let rules,
    stop = false;
  if (!transport) process.once("SIGINT", () => (stop = true));
  const permitted = (url) =>
    allowed(url) && rules.isAllowed(url, agent) === true;
  async function get(url, hops = 0, retry = 0) {
    if (hops > 4 || (rules && !permitted(url))) throw Error("scope");
    if (!transport)
      await pause(
        Math.max(
          1500,
          Number.isFinite(minDelay) ? minDelay : 3500,
          1000 * (rules?.getCrawlDelay(agent) || 0),
        ) *
          pressure *
          2 ** retry,
      );
    const cached =
      rules &&
      db
        .prepare(
          "select v.*,t.title,d.passages from validators v join snapshot s on v.url=s.url and v.hash=s.hash join active a on a.job=s.job join versions d on d.hash=s.hash left join titles t on t.url=s.url and t.job=s.job where v.url=?",
        )
        .get(url);
    const headers = cached ? ["-H", "If-None-Match: " + cached.etag] : [];
    const output = transport
      ? await transport(url, headers)
      : execFileSync(
          "curl.exe",
          [
            "-q",
            "-sS",
            "--max-time",
            "18",
            "--max-filesize",
            "5000000",
            "-A",
            agent,
            ...headers,
            "-w",
            curlMetadata,
            url,
          ],
          { maxBuffer: 5100000, timeout: 22000 },
        );
    const { status, body, to, retryAfter, etag } = parseResponse(output);
    if (
      status === "200" &&
      /captcha challenge|verify you are human|access denied|request blocked|cf-chl-/i.test(
        body.subarray(0, 4096).toString("utf8"),
      )
    ) {
      recordBlock(db, id, 403, retryAfter);
      throw Error("403");
    }
    recordBlock(db, id, status, retryAfter);
    if (rules)
      db.prepare("insert or replace into attempts values(?,?,?)").run(
        id,
        url,
        status,
      );
    db.prepare("update runs set heartbeat=? where job=?").run(Date.now(), id);
    if (to && rules && /^30[12378]$/.test(status)) return get(to, hops + 1);
    if (["502", "504"].includes(status) && retry < 2) {
      pressure = Math.min(4, pressure * 1.5);
      return get(url, hops, retry + 1);
    }
    pressure = Math.max(1, pressure * 0.95);
    if (
      status === "304" &&
      cached &&
      createHash("sha256").update(cached.passages).digest("hex") === cached.hash
    )
      return {
        url,
        reused: {
          target: url,
          title: cached.title,
          passages: JSON.parse(cached.passages),
          pdfs: JSON.parse(cached.pdfs),
        },
      };
    if (status !== "200") throw Error(status);
    return { body, url, etag };
  }
  try {
    const robot = host + "/robots.txt";
    rules = robotsParser(robot, (await get(robot)).body.toString());
    if (!resume) {
      const maps = new Set(rules.getSitemaps().filter(allowed)),
        pages = new Set();
      let excluded = 0;
      for (const map of maps) {
        if (maps.size > 100) throw Error("limit");
        const { body } = await get(map);
        const xml =
          body[0] === 31
            ? gunzipSync(body, { maxOutputLength: 15000000 })
            : body;
        const { nested, urls } = parseMap(xml.toString());
        for (const url of urls) {
          const ok = permitted(url);
          if (!nested && !/[?#@]/.test(url))
            db.prepare("insert or ignore into inventory values(?,?,?)").run(
              id,
              url,
              Number(ok),
            );
          if (ok) (nested ? maps : pages).add(url);
          else excluded++;
        }
      }
      db.prepare("update jobs set eligible=?,excluded=? where id=?").run(
        pages.size,
        excluded,
        id,
      );
      const sample = [
        /\/digital-banking-units$/,
        /\/aadhaar-services$/,
        /premium-banking.*savings-account/,
        /personal-banking.*savings-account/,
        /personal-banking.*fixed-deposit/,
        /blogs.*savings-account/,
        /blogs.*fixed-deposit/,
        /\.pdf$/i,
      ].flatMap((pattern) =>
        [...pages].filter((x) => pattern.test(x)).slice(0, 5),
      );
      enqueue(db, id, full ? pages : sample);
    }
    let link;
    while ((link = next(db, id))) {
      db.prepare("update runs set heartbeat=? where job=?").run(Date.now(), id);
      if (
        stop ||
        remaining-- <= 0 ||
        db.prepare("select paused from runs where job=?").get(id).paused
      ) {
        db.prepare("update jobs set state='paused' where id=?").run(id);
        return id;
      }
      let state, diagnosis, target, vectorPage;
      try {
        if (
          /signator|direct-selling-agent|employee|unclaimed|defaulter/i.test(
            link,
          )
        )
          throw Error("excluded");
        const { body, url, reused, etag } = await get(link);
        const page = reused || parseContent(body, url);
        target = allowed(page.target) ? page.target : null;
        if (!page.passages.length) {
          const html = body.toString("utf8");
          diagnosis = /^%PDF-/.test(html)
            ? "no printable PDF lines"
            : /<script\b/i.test(html) && !/<(?:p|li|table|dd)\b/i.test(html)
              ? "possible script shell"
              : /<(?:p|li|table|dd)\b/i.test(html)
                ? "no eligible passages after filtering"
                : "no supported content blocks";
        }
        if (page.target.replace(/\/$/, "") !== url.replace(/\/$/, ""))
          throw Error("canonical");
        if (!permitted(page.target)) throw Error("canonical");
        enqueue(
          db,
          id,
          page.pdfs.filter(
            (u) =>
              permitted(u) &&
              (full || /asset-classification-norms\.pdf$/i.test(u)),
          ),
        );
        state = savePage(db, id, page);
        if (["new", "unchanged"].includes(state))
          vectorPage = { passages: JSON.stringify(page.passages) };
        if (!reused) {
          db.prepare("delete from validators where url=?").run(url);
          if (etag && page.target === url)
            db.prepare(
              "insert into validators select url,hash,?,? from snapshot where job=? and url=?",
            ).run(etag, JSON.stringify(page.pdfs), id, url);
        }
      } catch (e) {
        if (e.message === "invalid PDF") diagnosis = "non-PDF payload";
        if (e.message === "scope") diagnosis = "robots or redirect scope";
        state = ["excluded", "canonical", "scope"].includes(e.message)
          ? e.message
          : /^\d{3}$/.test(e.message)
            ? e.message
            : /\.pdf$/i.test(link)
              ? "unreadable-pdf"
              : "failed";
      }
      db.prepare("insert or replace into crawl_detail values(?,?,?,?)").run(
        id,
        link,
        target ?? null,
        diagnosis ?? null,
      );
      if (["403", "429", "503"].includes(state)) throw Error("blocked");
      db.prepare("update outcomes set state=? where job=? and url=?").run(
        state,
        id,
        link,
      );
      console.log(id, state);
      if (vectorPage && env.EMBEDDINGS === "on")
        await indexVectors(db, [vectorPage]).catch(() =>
          console.warn("Embedding deferred"),
        );
      if (vectorPage) {
        const total = db
          .prepare("select count(*) n from snapshot where job=?")
          .get(id).n;
        if ([100, 300, 1000].includes(total))
          console.log(JSON.stringify({ job: id, indexed: total }));
      }
    }
    const count = db
      .prepare("select count(*) n from snapshot where job=?")
      .get(id).n;
    if (!count) throw Error("empty");
    if (mustStage(db, id))
      db.prepare("update runs set staged=1 where job=?").run(id);
    if (env.EMBEDDINGS === "on")
      await indexVectors(db, rows(db, id)).catch(() =>
        console.warn("Lexical fallback"),
      );
    db.prepare("update jobs set finished=?,state='ready' where id=?").run(
      Date.now(),
      id,
    );
    if (!db.prepare("select staged from runs where job=?").get(id).staged)
      activate(db, id);
    console.log({ count, id });
    return id;
  } catch (e) {
    const resumable =
      blocked(db) &&
      db
        .prepare("select 1 from outcomes where job=? and state='pending'")
        .get(id);
    db.prepare("update jobs set finished=?,state=? where id=?").run(
      Date.now(),
      resumable ? "paused" : "failed",
      id,
    );
    console.error("Refresh failed", e.message.slice(0, 40));
    throw e;
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const db = open();
  try {
    const id = await crawl(db);
    if (
      process.env.PG_INDEX === "on" &&
      db.prepare("select job from active").get()?.job === id
    )
      await import("./index-pg.mjs");
  } catch {
    process.exitCode = 1;
  }
}
