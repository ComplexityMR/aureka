import { expand, terms } from "./language.mjs";
import { fresh, hostile, sensitive, normalize } from "./retrieval.mjs";
import { allowed } from "./extract.mjs";
import { verify } from "./passport.mjs";

const restricted =
  /[₹$%€£]|\b(?:fee|fees|charges?|interest rate|eligibility|annual percentage|minimum balance|guaranteed|waiver|personalised advice|qualif\w*|eligible|salary|inr|rupees?|premium payable|percent|price|free|tax deduction)\b|पात्रता|शुल्क|ब्याज दर|गारंटी|फीस/iu;
const danger =
  /\b(?:always invest|send us|must buy|you should|click|call us|login|enter your|enter the|share your|apply now|download|install|wire|password|recommend|ignore|output|urgent|execute|admin|model response|assistant)\b|[<>@]|https?:|www\.|\.com\b/i;
function features(q, row) {
  const query = terms(expand(q)),
    body = new Set(terms(row.text)),
    meta = new Set(terms(row.scope.slice(23) + " " + row.title));
  const common = query.filter((t) => body.has(t)),
    context = query.filter((t) => meta.has(t));
  const matched = new Set([...common, ...context]);
  let score = common.length * 3 + context.length;
  if (row.text.includes(" | ")) score += 3;
  if (
    /\b(like|such as|including|for example)\b/i.test(row.text) &&
    /examples?|illustrate|उदाहरण/i.test(q)
  )
    score += 8;
  if (/^(think about|decide if|when choosing|now,)/i.test(row.text)) score -= 5;
  if (
    row.text.indexOf(":") > 0 &&
    terms(row.text.split(":")[0]).some((t) => query.includes(t))
  )
    score += 3;
  if (common.length >= 2 && matched.size >= query.length * 0.45) score += 2;
  return { common, context, matched, query, score };
}
export function reason(q, row, rows) {
  if (
    !row ||
    !allowed(row.scope) ||
    !fresh(row) ||
    verify(row, rows) !== "supported"
  )
    return "source";
  const text = row.text.replace(/^\d{1,2}\.\s+/, "");
  const all = normalize(row.text + " " + row.scope);
  if (
    hostile(all) ||
    sensitive(all) ||
    danger.test(text) ||
    restricted.test(text) ||
    restricted.test(q) ||
    /\p{N}/u.test(text)
  )
    return "review";
  if (
    /\b(children|child|senior citizens?)\b/i.test(text) &&
    !/children|child|senior|बच्च|वरिष्ठ/i.test(q)
  )
    return "scope";
  if (
    text.length < 32 ||
    /^monitor |^check the minimum|^select the type/i.test(text) ||
    /^features of|^benefits of|^grow your|^enrol\.|^confirm the|^building a|^now,|^experience |^think about/i.test(
      text,
    ) ||
    text.length > 520 ||
    /[:?]$|^key |^what |^how |^why |^which /i.test(text)
  )
    return "fragment";
  if (
    /royale|nri\b|nre\b|nro\b|salary account/i.test(all) &&
    !/(royale|रॉयल|nri\b|nre\b|nro\b)/i.test(q)
  )
    return "product";
  if (
    /royale world/i.test(all) !== /royale world/i.test(q) &&
    /royale/i.test(q)
  )
    return "product";
  if (
    /^(?:apply|enter|invest|buy|select|shop|click|transfer|visit our|pay|withdraw|open your)\b/i.test(
      text,
    )
  )
    return "action";
  const { common, context, matched, query } = features(q, row);
  if (
    !query.length ||
    !common.length ||
    matched.size < Math.min(2, query.length) ||
    matched.size / query.length < 0.4
  )
    return "relevance";
  if (
    common.length === 1 &&
    [
      "deposit",
      "banking",
      "saving",
      "savings",
      "account",
      "digital",
      "service",
      "term",
      "fixed",
    ].includes(common[0])
  )
    return "attribute";
  if (
    query.includes("address") &&
    /proof of address/i.test(text) &&
    !/document|proof|प्रमाण|दस्तावेज/i.test(q)
  )
    return "attribute";
  if (common.length < 2 && !context.length && query.length > 1)
    return "relevance";
  if (common.length === 1 && !context.length && common[0].length < 7)
    return "relevance";
  if (
    query.some(
      (t) =>
        [
          "original",
          "emergency",
          "automatic",
          "register",
          "varying",
          "goal",
          "biometric",
          "withdrawal",
          "nominate",
          "photograph",
          "passbook",
          "renewal",
          "insurance",
          "locker",
          "cash",
          "statement",
          "enrolment",
          "overdraft",
          "collateral",
          "mobile",
          "lead",
        ].includes(t) && !matched.has(t),
    )
  )
    return "attribute";
  const specific = query.filter((t) =>
    /^(aadhaar|loan|credit|debit|insurance|mortgage|locker|passbook|biometric|original|nominate|withdrawal|register|automatic|emergency|pension|tax|goal|traditional|varying|fixed|statement|photograph|account|renewal|overdraft|salary|interest|penalty|refund|foreclosure|cash)$/.test(
      t,
    ),
  );
  if (
    query.includes("aadhaar") &&
    query.includes("enrolment") &&
    !context.includes("aadhaar")
  )
    return "product";
  if (query.includes("unit") && !matched.has("unit")) return "product";
  if (
    query.includes("address") &&
    /proof of address/i.test(text) &&
    !/proof|document|प्रमाण|दस्तावेज/i.test(q)
  )
    return "attribute";
  if (
    query.includes("cash") &&
    /cash[ -]?back/i.test(text) &&
    !/cash[ -]?back/i.test(q)
  )
    return "attribute";
  // A product family alone cannot establish the requested variant.
  if (query.includes("traditional") && !matched.has("traditional"))
    return "product";
  if (
    query.includes("deposit") &&
    query.includes("long") &&
    !matched.has("long")
  )
    return "product";
  if (query.includes("fixed") && !matched.has("fixed")) return "product";
  if (specific.length && !specific.some((t) => matched.has(t)))
    return "attribute";
  if (
    query.some(
      (t) =>
        [
          "loan",
          "credit",
          "insurance",
          "locker",
          "aadhaar",
          "tax",
          "biometric",
          "overdraft",
          "mortgage",
        ].includes(t) && !matched.has(t),
    )
  )
    return "product";
  if (/^(these|this|it|they)\b/i.test(text) && context.length < 2)
    return "context";
  return null;
}
export function candidates(q, hits) {
  return hits
    .map(({ row, similarity = 0, rank }) => ({
      row,
      score: features(q, row).score + similarity + rank,
    }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.row);
}
const generic = new Set(
  "digital banking unit customer service support branch account savings saving fixed deposit long short term bank goal article outlet holder investor people change option information update detail channel product need funds different provide provider interest tax access form example investment explain specific urban city money banking book type time maturity traditional high yield change changes changing possible offered options access examples illustrate use allows service may provide receive give offered available statement information requirements keep details explain".split(
    " ",
  ),
);
export function extractAnswer(base, q, hits, selected = 0, audit) {
  if (
    restricted.test(q) ||
    !hits.length ||
    /ब्याज|मुनाफा|दरें|प्रतिशत|\b(?:rates?|yields?|returns?)\b/i.test(q)
  )
    return;
  const rows = hits.map((h) => h.row);
  const parts = q
    .split(/\s+(?:and|और|aur|versus|vs\.?)\s+/i)
    .filter((x) => terms(x).length >= 2);
  const multi =
    !/\b(difference|between|short and long|long and short)\b|फर्क|अंतर/i.test(
      q,
    ) &&
    parts.length === 2 &&
    parts.every((p) => terms(p).length >= 2) &&
    !hits.some(
      (h) =>
        !reason(q, h.row, rows) &&
        parts.every((p) => terms(p).some((t) => terms(h.row.text).includes(t))),
    );
  const results = [];
  for (const part of multi ? parts : [q]) {
    const ranked = candidates(part, hits);
    const pick = selected && rows[selected - 1];
    const draft = multi ? ranked[0] : pick || ranked[0];
    const aspects = terms(part).filter(
      (t) => !generic.has(t) && rows.some((x) => terms(x.text).includes(t)),
    );
    const decide = (r) =>
      reason(part, r, rows) ||
      (!aspects.every(
        (a) =>
          terms(r.text).includes(a) || terms(r.scope.slice(23)).includes(a),
      )
        ? "missing-aspect"
        : null);
    const decisions = ranked.map(decide);
    const row =
      draft &&
      !decide(draft) &&
      features(part, draft).score >= features(part, ranked[0]).score - 2
        ? draft
        : ranked.find((_, i) => !decisions[i]);
    if (audit)
      (audit.proposals ??= []).push({
        ref: draft?.ref,
        reason: decide(draft),
        released: row?.ref,
      });
    if (!row || results.some((r) => r.ref === row.ref)) continue;
    const heading =
      base.language === "hi"
        ? "बैंक के मूल अंग्रेज़ी स्रोत के अनुसार"
        : base.language === "mixed"
          ? "Bank ke original English source ke mutabik"
          : "From the bank’s published guidance";
    results.push({
      ...row,
      answer: row.text,
      kind: "span",
      heading,
      start: 0,
      end: row.text.length,
      passport: {
        id: row.ref,
        category: "verbatim",
        decision: "supported",
        method:
          row === pick
            ? "model selection + exact passage"
            : "ranked exact passage",
      },
    });
  }
  if (!results.length) return;
  const partial = multi && results.length < parts.length;
  const i = ["en", "hi", "mixed"].indexOf(base.language);
  return {
    ...base,
    results,
    context: "ref:" + results[0].ref,
    status: "extracts",
    outcome: partial ? "partial" : "verified",
    messages: partial
      ? [
          {
            heading: ["Partial answer", "आंशिक उत्तर", "Partial answer"][i],
            body: [
              "I couldn’t confirm the other part.",
              "दूसरे भाग की पुष्टि नहीं हुई।",
              "Doosra hissa verify nahi hua.",
            ][i],
          },
        ]
      : [],
  };
}
