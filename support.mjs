import { normalize } from "./retrieval.mjs";
// Conservative content-word alignment. Unknown translations abstain rather than trusting a second opinion alone.
const equivalents = new Map(
  Object.entries({
    बैंक: "bank",
    बैंकिंग: "banking",
    डिजिटल: "digital",
    खाता: "account",
    खाते: "account",
    बचत: "saving",
    सेवाएं: "service",
    सेवा: "service",
    जमा: "deposit",
    ग्राहक: "customer",
    पंजीकरण: "register",
    अवधि: "tenure",
    लाभ: "benefit",
    निवेश: "invest",
    ब्याज: "interest",
    दर: "rate",
    सुविधा: "facility",
    शाखा: "branch",
    दस्तावेज: "document",
    अलग: "vary",
    सहायता: "assistance",
    आपातकाल: "emergency",
    पैसे: "fund",
    लंबी: "long",
    छोटी: "short",
    bachat: "saving",
    khata: "account",
    madad: "assistance",
    registration: "register",
    investing: "invest",
    investment: "invest",
    emergencies: "emergency",
    varying: "vary",
    allows: "allow",
    existing: "existing",
  }),
);
const stop = new Set(
  "a the and or of to in at for as by this that these with from an is are was be do does how what why which when who where can help it your you he she they its their on into about such through yes also involves involve refers means explain provides provide use using include includes allows allow so has have more please tell me हैं है में का कि से की भी के और को कर सकते लिए होता एक पर यह या क्या जब hai hain ka ke ki aur kya ko se mein pe par".split(
    " ",
  ),
);
function words(s) {
  const t = normalize(s)
    .replace(/\bfixed deposits?\b|\bfds?\b|एफडी/g, " fd ")
    .replace(/\bdigital banking units?\b|\bdbus?\b|डीबीयू/g, " dbu ");
  return new Set(
    (t.match(/[\p{L}\p{M}]+/gu) || [])
      .filter((x) => !stop.has(x))
      .map((x) => equivalents.get(x) || x.replace(/([a-z]{4,})s$/, "$1")),
  );
}
export function alignment(question, text, row) {
  if (
    /^(?:yes|no|हाँ|नहीं)[, .]/iu.test(text.trim()) &&
    !normalize(row.text).startsWith(normalize(text).split(/[ ,]/)[0])
  )
    return "polarity";
  const original = words(row.text),
    claim = words(text);
  // Duration synonyms only in explicit short/long-term financial contexts.
  if (
    original.has("tenure") &&
    original.has("term") &&
    claim.has("term") &&
    claim.has("fd") &&
    original.has("fd")
  ) {
    original.add("length");
    original.add("duration");
  }
  if (!claim.size || [...claim].some((w) => !original.has(w)))
    return "unsupported-terms";
  const anchors = words(question);
  if (
    anchors.size &&
    ![...anchors].some((w) => claim.has(w) || original.has(w))
  )
    return "relevance";
  if (
    /video banking|royale|nro\b|nre\b|nri\b/i.test(
      row.text + " " + row.scope,
    ) &&
    !/royale|video banking|nri\b|nro\b|nre\b|रॉयल/i.test(question)
  )
    return "product-scope";
  if (
    /(?:only|unless|except|without|not|no|limited|subject to|up to|conditionally|under certain|wherever|as applicable|might|may)\b/i.test(
      row.text,
    ) &&
    normalize(row.text) !== normalize(text)
  )
    return "qualification";
  return null;
}
