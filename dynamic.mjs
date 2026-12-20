import { terms } from "./language.mjs";
import { extractAnswer } from "./evidence.mjs";
import { alignment } from "./support.mjs";
import {
  fresh,
  hostile,
  sensitive,
  normalize,
  retrieve,
  chunks,
} from "./retrieval.mjs";
import { ollama } from "./inference.mjs";
import { ask } from "./search.mjs";
import { inspectFacts } from "./facts.mjs";
import { verify } from "./passport.mjs";
const money =
  /[₹$%€£\p{N}]|\b(?:inr|rs|guaranteed|free|waived|zero|percent|rupees?|unlimited|always|never|mandatory|eligible|eligibility|must)\b|शुल्क|मुफ्त|प्रतिशत|गारंटी|पात्रता|अनिवार्य/iu;
const risky =
  /\b(?:typically|generally|usually|often|if|unless|except|only|not|no|subject to|provided|applicable|required|may|might|minimum|maximum|up to|conditional|eligible|excluding)\b/i;
const unsafe = (t) =>
  hostile(normalize(t)) ||
  sensitive(t) ||
  /https?:|www\.|[<>@]|\.com\b|\.in\b|you should|recommend|transfer money|click here|contact me|advice|send me|मेरी सलाह/i.test(
    t,
  );
// Never substitute a sibling variant when a page lists several product notices.
export function variantMatch(query, row) {
  if (!/^[^:]{3,90}: this product variant\b/i.test(row.text)) return true;
  const label = terms(row.text.split(":")[0]),
    q = terms(query);
  return (
    label.every((t) => q.includes(t)) &&
    [
      "plus",
      "pro",
      "business",
      "savings",
      "priority",
      "prime",
      "imperial",
    ].every((t) => !q.includes(t) || label.includes(t))
  );
}
// A dated discontinuation notice is a historical quotation, never a current offer.
export function historicalNotice(query, hits, corpus, now = Date.now()) {
  if (
    !/discontinu|still get|offered|happened|closed|available|status|मिलता|बंद|milta|band\b|kab/i.test(
      query,
    ) ||
    /\d|rates?|fees?|charge|interest|balance|documents?|eligib|waiver|compare|\band\b|और|शुल्क|ब्याज|दर|दस्तावेज/i.test(
      query,
    )
  )
    return;
  const candidates = hits.filter(
    (r) =>
      variantMatch(query, r) &&
      /^[a-z ]{3,65} account: this product variant has been discontinued effective [a-z]+ 20\d\d$/i.test(
        r.text,
      ),
  );
  if (candidates.length !== 1) return;
  const row = candidates[0],
    label = row.text.split(":")[0].toLowerCase();
  const date = row.text.split(/ effective /i)[1];
  const start = Date.parse("1 " + date + " 00:00:00 GMT");
  if (
    !Number.isFinite(start) ||
    start > now ||
    new Date(start).toLocaleString("en-US", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }) !== date ||
    unsafe(row.text) ||
    verify(row, corpus, now) !== "supported"
  )
    return;
  if (
    corpus.some(
      (r) =>
        r.text !== row.text &&
        fresh(r, now) &&
        r.text.toLowerCase().includes(label) &&
        /available|offer|discontinu|withdrawn|relaunch|closed/i.test(r.text),
    )
  )
    return;
  return {
    ...row,
    kind: "span",
    answer: row.text,
    start: 0,
    end: row.text.length,
    passport: {
      id: row.ref,
      decision: "supported",
      category: "historical notice",
      method: "exact notice, variant and effective month",
    },
  };
}
export async function checkDraft(c, question, rows, provider = ollama) {
  if (
    !c ||
    Object.keys(c).sort().join() !== "source,text" ||
    !Number.isInteger(c.source) ||
    typeof c.text !== "string" ||
    c.text.length < 8 ||
    c.text.length > 320
  )
    return "schema";
  const row = rows[c.source - 1];
  if (!row || !fresh(row) || verify(row, rows) !== "supported")
    return "evidence";
  if (
    /फिजिकल डिपोजिट|physical deposit|फिजिकल डिपॉजिट/i.test(c.text) ||
    /(.{16,})\s+\1/u.test(c.text)
  )
    return "translation";
  if (
    /^(?:apply|invest|send|call|buy|enter|share|register|click)\b/i.test(
      c.text.trim(),
    ) ||
    unsafe(c.text) ||
    unsafe(row.text)
  )
    return "safety";
  if (money.test(c.text) || money.test(row.text)) return "financial-review";
  if (risky.test(row.text) && normalize(c.text) !== normalize(row.text))
    return "qualification";
  const names =
    /\b(?:royale(?: world)?|aadhaar|pan|dbu|fd|nri|nre|nro|credit card|debit card|savings account|current account|fixed deposit)\b/gi;
  const source = normalize(row.text).replace(/\bfds?\b/g, "fixed deposit fd");
  if (
    (normalize(c.text).match(names) || []).some(
      (name) => !source.includes(name),
    )
  )
    return "entity";
  if (
    /\b(?:not|never|no|without)\b|नहीं|बिना/i.test(c.text) &&
    !/\b(?:not|no|without)\b/i.test(row.text)
  )
    return "negation";
  const aspects = terms(question).filter((t) =>
    /^(passbook|statement|overdraft|collateral|address|mobile|cash|withdrawal|register|loan|insurance|renewal|nominate|biometric|photograph|original|liquidity|premium|debit|overdraft|grievance|credit|locker)$/.test(
      t,
    ),
  );
  if (
    aspects.some(
      (a) => !terms(row.text).includes(a) || !terms(c.text).includes(a),
    )
  )
    return "attribute";
  const block = alignment(question, c.text, row);
  if (block) return block;
  return (await provider.verify(question, c.text, row))
    ? "supported"
    : "entailment";
}
let pending = 0;
export async function discover(
  question,
  pages,
  context,
  locale,
  provider = ollama,
  audit,
) {
  const startTurn = performance.now();
  const profile = {};
  if (audit) audit.profile = profile;
  const q = normalize(question);
  const base = ask(q, pages, context, 12, locale);
  if (base.status === "secure" || sensitive(q))
    return {
      status: "secure",
      official: base.official,
      language: base.language,
    };
  if (
    base.status === "refused" ||
    hostile(q) ||
    /another user|other.{0,10}conversation|someone else.s chat|दूसरे उपयोगकर्ता/i.test(
      q,
    )
  )
    return { status: "refused", language: base.language };
  if (
    /\b(?:guaranteed returns?|risk.free|double|triple|unlimited|free forever)\b|दोगुन|दुगुन|जोखिम मुक्त/i.test(
      q,
    ) &&
    !base.hold
  )
    return { ...base, status: "unknown", results: [], outcome: "insufficient" };
  if (process.env.GENERATION === "off") return base;
  if (
    !context &&
    /\b(which one|this one|that one|waiver|kaunse wale)\b|किसमें|इसका|उसका/i.test(
      q,
    ) &&
    !base.context
  ) {
    const index = ["en", "hi", "mixed"].indexOf(base.language);
    return {
      ...base,
      status: "unknown",
      outcome: "clarify",
      results: [],
      messages: [
        {
          heading: ["Which product?", "कौन सा उत्पाद?", "Kaunsa product?"][
            index
          ],
          body: [
            "Please name the product or service so I can check its terms.",
            "कृपया उत्पाद या सेवा का नाम बताएं।",
            "Product ya service ka naam batayein.",
          ][index],
        },
      ],
    };
  }
  // Keep constrained narrow definitions, channel checklists and date-sensitive holds on their existing path.
  const compound =
    /(?:\bdbus?\b|डिजिटल बैंकिंग यूनिट|डीबीयू)/i.test(q) &&
    /(?:aadh?aar|आधार)/i.test(q);
  if (
    !compound &&
    ((base.context === "royale" && base.hold) ||
      base.results?.some(
        (r) =>
          ["documents", "locator"].includes(r.kind) ||
          ["visitors", "assistance", "demographic", "biometric"].includes(
            r.topic,
          ),
      ) ||
      base.messages?.some(
        (m) =>
          ["waiver", "clarify", "conflict"].includes(m.code) &&
          !(/आधार|aadhaar/i.test(q) && !base.context),
      ) ||
      /^(?:what is a |what is |a )?(?:savings? account|fixed deposit|dbu|digital banking unit|aadhaar services|bachat khata|बचत खाता)\??$/.test(
        q,
      ))
  )
    return base;
  const busy = pending >= 2;
  if (!busy) pending++;
  try {
    const prior =
      typeof context === "string" && context.startsWith("ref:")
        ? chunks(pages).find((r) => "ref:" + r.ref === context && fresh(r))
        : null;
    const priorLabel = prior?.text.match(
      /^([a-z ]{3,65} account): this product variant\b/i,
    )?.[1];
    const follow =
      /\b(it|them|these|there|वहाँ|wahan|that|those|its|also|simpler|compare|fees?|documents?|charges?|iske|uske|ye|yeh)\b|यह|वहाँ|इसके|उसके|सरल|दस्तावेज/.test(
        q,
      );
    const topic =
      typeof context === "string" &&
      Object.hasOwn(
        { dbu: 1, deposit: 1, aadhaar: 1, savings: 1, royale: 1, norms: 1 },
        context,
      )
        ? context
        : null;
    const query =
      prior && follow
        ? q +
          " (context: " +
          (priorLabel &&
          !terms(q).some((t) =>
            [
              "account",
              "loan",
              "deposit",
              "card",
              "priority",
              "prime",
              "imperial",
            ].includes(t),
          )
            ? priorLabel + " "
            : "") +
          prior.scope.split("/").pop().replaceAll("-", " ") +
          ")"
        : topic && follow
          ? q + " " + topic
          : q;
    profile.intent = performance.now() - startTurn;
    const hits = (await retrieve(pages, query, busy, profile)).filter((h) =>
      variantMatch(query, h.row),
    );
    const span = (chosen = 0) => {
      const start = performance.now();
      const answer = extractAnswer(base, query, hits, chosen, audit);
      profile.verification = performance.now() - start;
      return answer;
    };
    const rows = hits.map((h) => h.row).filter((r) => !unsafe(r.text));
    if (audit) audit.hits = hits;
    if (!rows.length)
      return { ...base, status: "unknown", results: [], context: undefined };
    const lang = ["en", "hi", "mixed"].indexOf(base.language);
    if (
      !base.hold &&
      !base.messages?.length &&
      rows.some((r) => /discontinued effective/i.test(r.text))
    ) {
      const note = historicalNotice(query, rows, chunks(pages));
      if (note)
        return {
          ...base,
          status: "extracts",
          outcome: "verified",
          context: "ref:" + note.ref,
          results: [
            {
              ...note,
              heading: [
                "Historical notice in the bank’s original English",
                "बैंक की पुरानी सूचना (मूल अंग्रेज़ी में)",
                "Bank ka historical notice (original English)",
              ][lang],
            },
          ],
        };
    }
    const links = [
      ...new Map(
        rows
          .filter((r) =>
            hits.some(
              (h) =>
                h.row.ref === r.ref &&
                (((h.similarity >= 0.67 || h.lexical >= 7) &&
                  (!/royale|nre\b|nro\b|nri\b/i.test(r.scope) ||
                    /royale|nre\b|nro\b|nri\b|रॉयल/i.test(query)) &&
                  (!base.hold ||
                    /charges?|fees?|rates?|criteria|eligib/i.test(r.text))) ||
                  (query.length >= 5 && normalize(r.text).includes(query))),
            ),
          )
          .map((r) => [
            r.scope,
            {
              scope: r.scope,
              title: r.title || r.scope,
              hash: r.hash,
              job: r.job,
              checked: r.checked,
              excerpt:
                !money.test(r.text) &&
                !risky.test(r.text) &&
                r.text.length <= 300 &&
                !/^(apply|click|enter|register|send|invest|buy|shop)\b/i.test(
                  r.text,
                ) &&
                !/(royale|nri|video banking)/i.test(r.text + " " + r.scope)
                  ? r.text
                  : undefined,
            },
          ])
          .reverse(),
      ).values(),
    ]
      .reverse()
      .slice(0, 3);
    const sourceOnly = {
      ...base,
      status: "unknown",
      outcome: links.length ? "sources" : "insufficient",
      context:
        base.context || (links.length ? "ref:" + rows[0].ref : undefined),
      results: [],
      links,
      messages: base.messages?.length
        ? base.messages
        : !links.length
          ? []
          : [
              {
                heading: ["Related sources", "संबंधित स्रोत", "Relevant sources"][
                  lang
                ],
                body: [
                  "I couldn’t verify a direct answer. Check these bank pages or specify a product and condition.",
                  "सीधे उत्तर की पुष्टि नहीं हुई। बैंक के ये पेज देखें या उत्पाद और शर्त बताएं।",
                  "Direct answer verify nahi hua. Bank ke pages dekhein ya product aur condition batayein.",
                ][lang],
              },
            ],
    };
    if (
      provider.select &&
      !base.hold &&
      !base.messages?.some(
        (m) =>
          ["scope", "conflict", "waiver"].includes(m.code) &&
          !(
            m.code === "scope" &&
            /आधार|aadhaar/i.test(q) &&
            !/royale|account|खाता/i.test(q)
          ),
      )
    ) {
      const preliminary = extractAnswer(base, query, hits);
      if (
        preliminary &&
        (busy ||
          compound ||
          !/^explain\b/i.test(q) ||
          /\b(?:unless|except|not|usually|eligib)\b/i.test(
            preliminary.results[0].text,
          ))
      ) {
        let selected = 0;
        if (
          !busy &&
          !compound &&
          preliminary.results.length === 1 &&
          hits.length > 1 &&
          hits[0].rank - hits[1].rank < 0.025
        ) {
          const before = performance.now();
          try {
            selected = await provider.select(
              query,
              hits.map((h) => h.row),
            );
          } catch {
            profile.offline = true;
          }
          profile.selection = performance.now() - before;
        }
        return span(selected);
      }
    }
    if (busy) return { ...sourceOnly, degraded: true };
    if (provider.select && !links.length && !base.hold) return sourceOnly;
    if (
      base.hold ||
      base.messages?.length ||
      /fees?|charge|interest rate|qualif|eligib|minimum balance|ब्याज|शुल्क|दरें|दस्तावेज|documents?/.test(
        q,
      )
    ) {
      if (
        inspectFacts(
          pages.filter((p) => links.some((l) => l.scope === p.url)),
        ).some((f) => f.reason === "conflict")
      )
        return {
          ...sourceOnly,
          outcome: "conflict",
          messages: [
            {
              heading: [
                "Conflicting sources",
                "स्रोतों में अंतर",
                "Sources disagree",
              ][lang],
              body: [
                "Confirm current terms with the bank.",
                "बैंक से मौजूदा शर्तों की पुष्टि करें।",
                "Bank se terms confirm karein.",
              ][lang],
            },
          ],
        };
      return base.results?.length ? base : sourceOnly;
    }
    try {
      const before = performance.now();
      const draft = await provider.generate(query, base.language, rows);
      profile.generation = performance.now() - before;
      const start = performance.now();
      if (audit) audit.rows = rows;
      const results = [];
      if (audit) {
        audit.draft = draft;
        audit.decisions = [];
      }
      for (const c of draft) {
        const reason =
          base.language === "hi" && !/[अ-ह]/u.test(c?.text)
            ? "language"
            : await checkDraft(c, query, rows, provider);
        if (audit)
          audit.decisions.push(
            results.some((r) => r.answer === c.text) ? "duplicate" : reason,
          );
        if (reason !== "supported" || results.some((r) => r.answer === c.text))
          continue;
        const row = rows[c.source - 1];
        results.push({
          ...row,
          answer: c.text,
          kind: "generated",
          passport: {
            id: row.ref,
            category: "informational",
            decision: reason,
            method: "rules + separate entailment call",
          },
        });
      }
      if (audit) audit.verificationMs = performance.now() - start;
      profile.verification = performance.now() - start;
      if (!results.length) return (provider.select && span()) || sourceOnly;
      const partial = results.length !== draft.length;
      return {
        ...sourceOnly,
        links: [],
        status: "extracts",
        outcome: partial ? "partial" : "verified",
        context: "ref:" + results[0].ref,
        results,
        messages: partial
          ? [
              {
                heading: ["Partial answer", "आंशिक उत्तर", "Partial answer"][
                  lang
                ],
                body: [
                  "I withheld a claim I couldn’t verify.",
                  "एक दावे की पुष्टि नहीं हो सकी।",
                  "Ek claim verify nahi hua.",
                ][lang],
              },
            ]
          : [],
      };
    } catch {
      return { ...((provider.select && span()) || sourceOnly), degraded: true };
    }
  } finally {
    if (!busy) pending--;
  }
}
