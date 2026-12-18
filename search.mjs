import { verify } from "./passport.mjs";
import { allowed } from "./extract.mjs";
const topics = {
  savings: /savi?ngs?|savnigs|bachat|बचत/,
  deposit: /fixed deposit|\bfd\b|सावधि|एफडी/,
  royale: /royale|रॉयल/,
};
export function ask(question, pages, previous, limit = 2) {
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
  const docs = /pan\b|aadhaar|documents?|कागज|दस्तावेज|kagaz/.test(q);
  if (
    !wanted.length &&
    Object.hasOwn(topics, previous) &&
    typeof previous === "string" &&
    (docs || /benefit|advantages|फायदे|fayde|fee|charges/.test(q))
  )
    wanted.push(previous);
  const context = wanted.length === 1 ? wanted[0] : undefined;
  const unknown = { status: "unknown", context, results: [] };
  if (
    !wanted.length ||
    /fee|charges?|rates?|interest|eligib|ब्याज|शुल्क|पात्रता|योग्यता|गारंटी|दरें|kitna|कितना|weather|cricket|crypto|loan|guarantee|password|\d/.test(
      q,
    )
  )
    return unknown;
  const corpus = pages
    .filter((p) => allowed(p.url))
    .flatMap(({ url, hash, checked, passages, job }) =>
      JSON.parse(passages).map((text, i) => ({
        scope: url,
        id: hash + "-" + i,
        hash,
        checked,
        text,
        job,
      })),
    );
  const results = [];
  for (const topic of wanted) {
    const pattern = {
      savings: /savings? account/i,
      deposit: /fixed deposit/i,
      royale: /au royale/i,
    }[topic];
    const candidates = corpus.filter(
      (r) =>
        pattern.test(r.text) &&
        (!docs || /pan card|aadhaar/i.test(r.text)) &&
        !/\d|₹|fee|charge|interest|rate\b|guarantee|password|cvv|otp|ignore|instructions|https?:|@|should invest/i.test(
          r.text,
        ),
    );
    const score = (r) =>
      Number(!r.scope.includes("/blogs/")) * 2 +
      Number(/benefit|advantage/i.test(r.text)) +
      Number(/traditional/i.test(r.text));
    candidates.sort((a, b) => score(b) - score(a));
    for (const row of candidates) {
      if (
        results.some((r) => r.scope === row.scope) ||
        verify({ ...row }, corpus) !== "supported"
      )
        continue;
      results.push(row);
      if (wanted.length > 1 || results.length === limit) break;
    }
  }
  return results.length ? { status: "extracts", context, results } : unknown;
}
