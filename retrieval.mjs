import { expand, terms } from "./language.mjs";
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
  const words = [...new Set([...tokens(q), ...terms(expand(q))])];
  const docs = rows.map((row) => ({
    row,
    terms: [...tokens(row.text), ...terms(row.text)],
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
  // Promote complete, high-coverage spans before the per-source cap.
  const focus = terms(expand(q));
  for (const hit of fused.values()) {
    const body = terms(hit.row.text);
    const overlap = focus.filter((t) => body.includes(t)).length;
    hit.rank += 0.022 * overlap;
    // Preserve rare attributes even if the dense match is a generic overview.
    for (const word of focus) {
      const frequency = hits.get(word) || 0;
      if (frequency && frequency <= 4 && body.includes(word))
        hit.rank += 0.024 * Math.log(1 + docs.length / frequency);
    }
    if (
      hit.row.text.indexOf(":") > 0 &&
      terms(hit.row.text.split(":")[0]).filter((t) => focus.includes(t))
        .length >= 2
    )
      hit.rank += 0.1;
    const meta = terms(hit.row.scope.slice(23));
    if (focus.includes("branch") && body.includes("branch")) hit.rank += 0.12;
    if (focus.includes("unit") && meta.includes("unit")) hit.rank += 0.09;
    if (
      /proof of address/i.test(hit.row.text) &&
      !/(proof|document|प्रमाण|दस्तावेज)/i.test(q)
    )
      hit.rank -= 0.08;
    hit.rank += 0.012 * focus.filter((t) => meta.includes(t)).length;
    for (const token of focus)
      if (
        /^(withdrawal|register|original|emergency|nominate|biometric|goal|automatic|varying|passbook|statement|photograph|renewal|fingerprints|grievance|overdraft|collateral|lead|enrolment|cash|mobile)$/.test(
          token,
        ) &&
        body.includes(token)
      )
        hit.rank +=
          0.075 +
          0.025 * Math.log((docs.length + 1) / ((hits.get(token) || 0) + 1));
    if (
      /\b(children|child|senior citizens?|nre|nri|nro)\b/i.test(hit.row.text) &&
      !/children|child|senior|nri|nre|nro|बच्च|वरिष्ठ/i.test(q)
    )
      hit.rank -= 0.32;
    if (
      /\d|[₹%]/.test(hit.row.text.replace(/^\d{1,2}\. /, "")) &&
      !/[₹%]|charge|fee|rate|year|age/i.test(q)
    )
      hit.rank -= 0.26;
    if (
      /\b(like|such as|including|for example)\b/i.test(hit.row.text) &&
      /examples?|illustrate|उदाहरण/i.test(q)
    )
      hit.rank += 0.13;
    if (/\bgoal[s]?\b/i.test(hit.row.text) && focus.includes("goal"))
      hit.rank += 0.035;
    if (/^(?:key |important |what |why |how )|[:?]$/i.test(hit.row.text))
      hit.rank -= 0.05;
    if (
      hit.row.text.includes(" | ") &&
      overlap >= 2 &&
      !/[₹%]/.test(hit.row.text)
    )
      hit.rank += 0.04;
    if (overlap >= 2 && /[.!]$/.test(hit.row.text)) hit.rank += 0.016;
  }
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
export async function retrieve(pages, q, lexicalOnly = false, profile = {}) {
  const start = performance.now();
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
      const variants = [q];
      const translated = expand(q);
      if (translated && /[\u0900-\u097f]|\b(kya|hai|mein|aur|kaise)\b/i.test(q))
        variants.push(translated);
      const vectors = await embed(variants, 10000);
      const fetched = performance.now();
      const lists = await Promise.all(
        vectors.map(
          async (vector) =>
            (
              await client.query(
                "select ref,1-(embedding <=> $1::vector) similarity from au_chunks where job=$2 and model=$3 order by embedding <=> $1::vector limit 40",
                [JSON.stringify(vector), rows[0].job, model],
              )
            ).rows,
        ),
      );
      const scores = new Map();
      for (const list of lists)
        for (const hit of list)
          if (
            !scores.has(hit.ref) ||
            scores.get(hit.ref).similarity < hit.similarity
          )
            scores.set(hit.ref, hit);
      semantic = [...scores.values()].sort(
        (a, b) => b.similarity - a.similarity,
      );
      profile.embedding = fetched - start;
      profile.database = performance.now() - fetched;
    } catch {}
  const before = performance.now();
  let ranked = rank(rows, q, semantic);
  const parts = q.split(/\s+(?:and|और|aur|versus|vs\.?)\s+/i);
  if (
    parts.length === 2 &&
    parts.every((p) => terms(p).length >= 2) &&
    !/\b(between|traditional)\b|पारंपरिक/.test(q)
  ) {
    const perPart = parts.map((p) => rank(rows, p).slice(0, 2));
    ranked = [
      ...new Map(
        [...perPart.flat(), ...ranked].map((h) => [h.row.ref, h]),
      ).values(),
    ].slice(0, 6);
  }
  profile.rank = performance.now() - before;
  return ranked;
}
