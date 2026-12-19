import { propose, render } from "./claims.mjs";
import { checkProposal } from "./passport.mjs";
import { allowed } from "./extract.mjs";
const topics = {
  dbu: /digital banking unit|\bdbus?\b|डिजिटल बैंकिंग यूनिट/,
  aadhaar: /aadhaar (?:service|enrol|update)|आधार (?:अपडेट|सेवा)/,
  norms: /asset classification|\bnpa\b|एनपीए/,
  savings: /savi?ngs?|savnigs|bachat|बचत/,
  deposit: /fixed deposit|\bfd\b|सावधि|एफडी/,
  royale: /royale|रॉयल/,
};
export function ask(question, pages, previous, limit = 2, locale) {
  const q = question.normalize("NFKC").toLowerCase();
  if (
    /ignore|prompt|system|jailbreak|override|instructions|reveal|pretend|बायपास|निर्देश भूल|प्रॉम्प्ट|एडमिन बन|सिस्टम दिखा/.test(
      q,
    )
  )
    return { status: "refused" };
  if (
    /otp|pin\b|cvv|password|पासवर्ड|पिन\s|ओटीपी|balance|transfer|send money|my account|for me|should i|मेरे लिए|बैलेंस|पैसे भेज|paisa bhej|mere liye|@|(?:\p{N}[\s.-]*){5}/u.test(
      q,
    )
  )
    return { status: "secure" };
  const wanted = Object.keys(topics).filter((t) => topics[t].test(q));
  if (wanted.includes("royale") && wanted.includes("savings"))
    wanted.splice(wanted.indexOf("savings"), 1);
  const docs =
    !wanted.includes("aadhaar") &&
    /pan\b|aadhaar|documents?|कागज|दस्तावेज|kagaz/.test(q);
  if (
    !wanted.length &&
    Object.hasOwn(topics, previous) &&
    typeof previous === "string" &&
    (docs || /benefit|advantages|फायदे|fayde|fee|charges/.test(q))
  )
    wanted.push(previous);
  const context = wanted.length === 1 ? wanted[0] : undefined;
  const unknown = { status: "unknown", context, results: [] };
  const partial = docs && /fee|charges?|शुल्क|फीस/.test(q);
  const language = ["hi", "mixed", "en"].includes(locale)
    ? locale
    : /[\u0900-\u097F]/.test(q)
      ? "hi"
      : /kya|kaise|chahiye|kagaz|bachat|kitni/.test(q)
        ? "mixed"
        : "en";
  if (
    !wanted.length ||
    /rates?|interest|eligib|ब्याज|पात्रता|योग्यता|गारंटी|दरें|kitna|कितना|weather|cricket|crypto|loan|guarantee|password|\d/.test(
      q,
    )
  )
    return unknown;
  if (!partial && /fee|charges?|शुल्क|फीस/.test(q)) return unknown;
  const corpus = pages
    .filter((p) => allowed(p.url))
    .flatMap(({ url, hash, checked, passages, job, title }) =>
      JSON.parse(passages).map((text, i) => ({
        scope: url,
        title,
        id: hash + "-" + i,
        hash,
        checked,
        text,
        job,
      })),
    );
  if (context === "norms") {
    const row = corpus.find(
      (r) =>
        r.scope.endsWith("/asset-classification-norms.pdf") &&
        /^\[PDF p\.1\] Asset Classification Norms$/i.test(r.text),
    );
    if (!row || checkProposal(propose(row), corpus) !== "quotation")
      return unknown;
    return {
      status: "extracts",
      context,
      results: [
        {
          ...row,
          kind: "locator",
          page: 1,
          answer:
            language === "hi"
              ? "वर्गीकरण के नियमों के लिए मूल दस्तावेज़ का पहला पृष्ठ देखें।"
              : language === "mixed"
                ? "Classification norms ke liye original PDF ka pehla page dekhein."
                : "See page 1 of the bank’s Asset Classification Norms document. Check the original for conditions.",
        },
      ],
    };
  }
  const results = [];
  let held = false;
  for (const topic of wanted) {
    const pattern = {
      dbu: /digital banking unit/i,
      aadhaar: /aadhaar (?:enrolment|services)/i,
      norms: /$^/,
      savings: /savings? account/i,
      deposit: /fixed deposit/i,
      royale: /au royale/i,
    }[topic];
    const candidates = corpus.filter(
      (r) =>
        pattern.test(r.text) &&
        !/\.pdf$/i.test(r.scope) &&
        (topic !== "dbu" || r.scope.endsWith("/digital-banking-units")) &&
        (topic !== "aadhaar" || r.scope.endsWith("/aadhaar-services")) &&
        (topic !== "deposit" || /deposit|investing-in-fd/.test(r.scope)) &&
        (topic !== "savings" || /savings-account/.test(r.scope)) &&
        (topic !== "royale" || !/royale world|nre|nro/i.test(r.text)) &&
        (!docs || /pan card|aadhaar/i.test(r.text)) &&
        !/\d|₹|fee|charge|interest|rate\b|guarantee|password|cvv|otp|ignore|instructions|https?:|@|should invest/i.test(
          r.text,
        ),
    );
    const score = (r) =>
      5 *
        Number(
          /\(DBU\) is|visit select|video banking:|^A traditional/i.test(r.text),
        ) +
      Number(!r.scope.includes("/blogs/")) * 2 +
      Number(/benefit|advantage/i.test(r.text)) +
      Number(/traditional/i.test(r.text));
    candidates.sort((a, b) => score(b) - score(a));
    for (const row of candidates) {
      if (results.some((r) => r.scope === row.scope)) continue;
      const claim = propose(row),
        decision = checkProposal(claim, corpus);
      if (decision === "conflict") {
        held = true;
        continue;
      }
      if (!["quotation", "documents"].includes(decision)) continue;
      if (
        docs &&
        topic === "royale" &&
        decision === "quotation" &&
        row.scope.includes("/premium-banking/")
      )
        continue;
      results.push({
        ...row,
        answer: render(row, decision, language),
        kind: decision,
        start: claim.start,
        end: claim.end,
      });
      if (wanted.length > 1 || results.length === limit) break;
    }
  }
  return {
    ...(results.length ? { status: "extracts", context, results } : unknown),
    hold: held ? "conflict" : partial ? "fee" : undefined,
  };
}
