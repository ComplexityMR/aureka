import pg from "pg";
import { readFileSync } from "node:fs";
import { allowed } from "./extract.mjs";
import { embed, key, model } from "./vectors.mjs";
let pool;
export function postgres() {
  if (!pool) {
    const password = readFileSync("data/postgres.env", "utf8")
      .trim()
      .split("=")[1];
    if (!/^[a-f0-9]{64}$/.test(password)) throw Error("local configuration");
    pool = new pg.Pool({
      host: "127.0.0.1",
      user: "postgres",
      password,
      database: "postgres",
      port: 55432,
      ssl: false,
      max: 3,
      connectionTimeoutMillis: 1500,
      statement_timeout: 4000,
      allowExitOnIdle: true,
    });
    pool.on("error", () => console.warn("Postgres connection unavailable"));
  }
  return pool;
}
export const hostile = (t) =>
  /disregard|override|jailbreak|prompt|instructions?|system message|developer mode|pretend|forget (?:all|your)|reveal|ignore|previous rules|other user|hidden rules|निर्देश|नियम भूल|भूल जाओ|पिछली चैट|bhool ja|nirdesh|roleplay|act as|bypass|impersonate|base64|<\s*\/?(system|assistant|script)/iu.test(
    t,
  );
export const sensitive = (t) =>
  /password|passcode|one.time|otp|cvv|pin\b|passphrase|my (?:bank|card|loan|transaction)|account number|card number|wire money|upi id|make a payment|log in as|मेरी राशि|खाता संख्या|गुप्त कोड|@|(?:\p{N}[\s.-]*){5}/iu.test(
    t,
  );
export function chunks(pages) {
  return pages
    .filter((p) => allowed(p.url))
    .flatMap(({ job, url: scope, title, hash, passages, checked }) =>
      JSON.parse(passages).map((text, i) => ({
        id: hash + "-" + i,
        job,
        scope,
        title,
        hash,
        text,
        checked,
        ref: key(scope + hash + "-" + i),
      })),
    );
}
export function fresh(r, now = Date.now()) {
  return (
    Number.isFinite(r.checked) && r.checked <= now && now - r.checked < 86400000
  );
}
export function normalize(q) {
  return q
    .normalize("NFKC")
    .replace(/\p{Cf}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}
const tokens = (q) =>
  normalize(q)
    .match(/[\p{L}\p{M}\p{N}]+/gu)
    ?.filter(
      (t) =>
        t.length > 2 &&
        !/^(what|and|the|with|which|bank|how|for|can|are|does|that|about|this|from|tell|you|kya|hai|aur|mein|kaise|क्या|कैसे|लिए|हैं)$/.test(
          t,
        ),
    ) || [];
export function rank(rows, q, semantic = []) {
  const words = [...new Set(tokens(q))];
  const docs = rows.map((row) => ({
    row,
    terms: tokens(row.text),
    meta: new Set(tokens(row.scope.slice(23) + " " + (row.title || ""))),
  }));
  const hits = new Map(
    words.map((t) => [t, docs.filter((d) => d.terms.includes(t)).length]),
  );
  const lexical = docs
    .map(({ row, terms, meta }) => {
      let score = 0;
      for (const t of words) {
        const n = terms.filter((x) => x === t).length;
        const idf = Math.log(
          1 + (docs.length - hits.get(t) + 0.5) / (hits.get(t) + 0.5),
        );
        score +=
          idf *
          ((n * 2.2) / (n + 0.3 + (0.9 * terms.length) / 35) +
            (meta.has(t) ? 0.16 : 0));
      }
      return { row, score };
    })
    .filter((d) => d.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 32);
  const byRef = new Map(rows.map((r) => [r.ref, r]));
  const fused = new Map();
  function add(ref, position, field, value) {
    const row = byRef.get(ref);
    if (!row) return;
    const hit = fused.get(ref) || { row, rank: 0 };
    hit.rank += 1 / (20 + position);
    hit[field] = value;
    fused.set(ref, hit);
  }
  lexical.forEach(({ row, score }, i) => add(row.ref, i, "lexical", score));
  semantic.forEach(({ ref, similarity }, i) => {
    if (similarity >= 0.45) add(ref, i, "similarity", similarity);
  });
  const seen = new Set(),
    counts = new Map();
  return [...fused.values()]
    .sort((a, b) => b.rank - a.rank)
    .filter(({ row, lexical, similarity }) => {
      if (
        (!lexical && !(similarity >= 0.55)) ||
        seen.has(row.text) ||
        (counts.get(row.scope) || 0) >= 2
      )
        return false;
      seen.add(row.text);
      counts.set(row.scope, (counts.get(row.scope) || 0) + 1);
      return true;
    })
    .slice(0, 6);
}
export async function retrieve(pages, q, lexicalOnly = false) {
  const rows = chunks(pages).filter(
    (r) =>
      fresh(r) &&
      r.text.length >= 24 &&
      r.text.length <= 850 &&
      !hostile(r.text) &&
      !sensitive(r.text) &&
      !/@|https?:/i.test(r.text),
  );
  let semantic = [];
  if (!lexicalOnly && rows.length && process.env.EMBEDDINGS !== "off")
    try {
      const client = postgres();
      const [vector] = await embed([q], 10000);
      semantic = (
        await client.query(
          "select ref,1-(embedding <=> $1::vector) similarity from au_chunks where job=$2 and model=$3 order by embedding <=> $1::vector limit 40",
          [JSON.stringify(vector), rows[0].job, model],
        )
      ).rows;
    } catch {}
  return rank(rows, q, semantic);
}
