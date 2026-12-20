import { allowed } from "./extract.mjs";
import { terms } from "./language.mjs";
const groups = [
  ["charges", /rates?|fees?|schedule-of-charges|charges/],
  ["support", /grievance|contact-us|support|customer-care/],
  ["documents", /eligibility|documents?|documentation/],
  ["faq", /faq|frequently-asked/],
  ["policies", /policy|\.pdf$/],
  ["accounts", /savings?-account|current-account/],
  ["deposits", /fixed-deposit|recurring-deposit|term-deposit/],
  ["cards", /credit-card|debit-card/],
  ["loans", /loan|financ/],
  ["digital", /digital|upi|banking-services|mobile-banking/],
];
export function category(url) {
  const path = new URL(url).pathname.toLowerCase();
  return groups.find(([, re]) => re.test(path))?.[0] || "other";
}
export function priority(url) {
  if (!allowed(url)) return 999;
  const path = new URL(url).pathname;
  return (
    (/\/blogs?\//i.test(path) ? 500 : 0) +
    (category(url) === "other" ? 250 : 0) +
    Math.min(path.length, 200)
  );
}
// Legacy full runs appended linked files after the unique sitemap queue.
// Preserve the distinction between reconstructed paths and observed inventory.
export function catalog(db) {
  const job = db
    .prepare(
      "select id,eligible,excluded from jobs join runs on job=id where scope='full' and eligible>0 and state!='failed' order by id desc limit 1",
    )
    .get();
  if (!job) return;
  let urls = db
    .prepare("select url from inventory where job=? and eligible=1")
    .all(job.id);
  const inferred = !urls.length;
  if (inferred) {
    const all = db
      .prepare("select url from outcomes where job=? order by rowid")
      .all(job.id);
    if (
      all.length < job.eligible ||
      all.slice(job.eligible).some((x) => !/[.]pdf$/i.test(x.url))
    )
      return;
    urls = all.slice(0, job.eligible);
  }
  if (urls.length !== job.eligible) return;
  return { ...job, inferred, urls: urls.map((x) => x.url) };
}
export function overview(db) {
  const c = catalog(db);
  if (!c) return;
  const active = new Set(
    db
      .prepare("select url from snapshot join active using(job)")
      .all()
      .map((x) => x.url),
  );
  const staged = new Set(
    db
      .prepare("select url from snapshot where job=?")
      .all(c.id)
      .map((x) => x.url),
  );
  const status = new Map(
    db
      .prepare("select url,state from outcomes where job=?")
      .all(c.id)
      .map((x) => [x.url, x.state]),
  );
  const totals = { eligible: 0, active: 0, staged: 0, pending: 0 },
    categories = {};
  for (const url of c.urls) {
    const bucket = (categories[category(url)] ??= {
      eligible: 0,
      active: 0,
      staged: 0,
      pending: 0,
    });
    for (const b of [totals, bucket]) {
      b.eligible++;
      b.active += Number(active.has(url));
      b.staged += Number(staged.has(url));
      b.pending += Number(status.get(url) === "pending");
    }
  }
  return {
    job: c.id,
    inferred: c.inferred,
    excluded: c.excluded,
    ...totals,
    categories,
  };
}
export function navigation(db, question) {
  const c = catalog(db);
  if (!c) return [];
  const active = new Set(
    db
      .prepare("select url from snapshot join active using(job)")
      .all()
      .map((x) => x.url),
  );
  const pending = new Set(
    db
      .prepare("select url from outcomes where job=? and state='pending'")
      .all(c.id)
      .map((x) => x.url),
  );
  const q = terms(question);
  if (q.length < 2) return [];
  const matches = [];
  for (const url of c.urls) {
    if (
      !pending.has(url) ||
      active.has(url) ||
      !allowed(url) ||
      /\.pdf$|\/blogs?\/|campaign|consent|form-|register|signup|sign-in|download/i.test(
        url,
      )
    )
      continue;
    const slug = url.split("/").filter(Boolean).at(-1);
    const words = terms(slug);
    const common = words.filter((w) => q.includes(w));
    if (
      common.length < 2 ||
      common.length !== words.length ||
      common.length < q.length * 0.4
    )
      continue;
    matches.push({
      url,
      label: url.slice(23).replaceAll("-", " ").replaceAll("/", " / "),
      score: common.length,
    });
  }
  return matches
    .sort((a, b) => b.score - a.score || a.url.length - b.url.length)
    .slice(0, 2)
    .map(({ url, label }) => ({ url, label }));
}
