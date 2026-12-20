import { propose, render, summarize } from "./claims.mjs";
import { checkProposal } from "./passport.mjs";
import { allowed } from "./extract.mjs";
import { interpret, finish } from "./conversation.mjs";
const topics = {
  dbu: /digital banking unit|\bdbus?\b|डिजिटल बैंकिंग यूनिट/,
  aadhaar:
    /(?:aadhaar|aadhar|आधार).*(?:service|enrol|update|biometric|अपडेट|सेवा|बायोमेट्रिक)|(?:update|enrol|अपडेट).*(?:aadhaar|aadhar|आधार)/,
  norms: /asset classification|\bnpa\b|एनपीए/,
  savings: /savi?ngs?|savnigs|bachat|बचत/,
  deposit: /fixed deposit|\bfd\b|सावधि|एफडी/,
  royale: /royale|रॉयल/,
};
export function ask(question, pages, previous, limit = 2, locale) {
  const q = question.normalize("NFKC").toLowerCase();
  const intent = interpret(q, locale);
  return finish(route(q, pages, previous, limit, intent), intent, pages);
}
function route(q, pages, previous, limit, intent) {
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
  const { language, fee, rate, waiver, eligibility } = intent;
  const docs = !wanted.includes("aadhaar") && intent.docs;
  if (
    !wanted.length &&
    typeof previous === "string" &&
    Object.hasOwn(topics, previous) &&
    (eligibility ||
      /visit|staff|help|madad|मदद|कौन जा|biometric|फोटो|बायोमेट्रिक|address|पता|mobile|demographic|kaun ja/.test(
        q,
      ) ||
      docs ||
      fee ||
      rate ||
      /benefit|advantages|फायदे|fayde|\bit\b|those|them|इसके|उसके|इनके|iske|unke/.test(
        q,
      ))
  )
    wanted.push(previous);
  const context = wanted.length === 1 ? wanted[0] : undefined;
  const unknown = { status: "unknown", context, results: [] };
  const reasons = [
    ...(eligibility ? ["eligibility"] : []),
    ...(rate ? ["rate"] : []),
    ...(fee ? ["fee"] : []),
  ];
  if (
    /royale world|\b(?:nri|nro|nre)\b|salary account|junior account|kids account|senior citizen|at a branch|at the branch|ब्रांच से|शाखा में/.test(
      q,
    )
  )
    return { ...unknown, context: undefined, reasons: [...reasons, "scope"] };
  if (!wanted.length)
    return {
      ...unknown,
      reasons: reasons.length ? reasons : docs ? ["clarify"] : [],
    };
  const visitors = /visit|prospective|existing customer|कौन जा|kaun ja/.test(q);
  const assistance = /help|staff|मदद|madad/.test(q);
  const demographic =
    /demographic|name|address|mobile|email|जन्म|मोबाइल|पता|नाम/.test(q);
  const biometric = /biometric|fingerprint|photo|iris|बायोमेट्रिक|फोटो|फ़ोटो/.test(
    q,
  );
  const info =
    /what is|explain|compare|क्या है|kya hai/.test(q) &&
    !/what is (?:the |today.s )?(?:monthly |exact |current )?(?:fee|interest|rate)|दर क्या है|फीस क्या है/.test(
      q,
    );
  const specific =
    (context === "dbu" && (visitors || assistance)) ||
    (context === "aadhaar" && (demographic || biometric));
  if (
    reasons.length &&
    !docs &&
    !specific &&
    !(info && / and | और | aur |\? /.test(q))
  )
    return { ...unknown, reasons, hold: reasons[0] };
  if (
    /weather|cricket|crypto|loan|password|\d/.test(q) ||
    (!docs && /guarantee|गारंटी|kitna|कितना/.test(q))
  )
    return unknown;
  if (waiver) reasons.push("waiver");
  if (
    context === "royale" &&
    !docs &&
    !/open|खोल|khol|^(?:au )?royale[? ]*$|^रॉयल$/.test(q)
  )
    return unknown;
  if (docs && context === "savings")
    return { ...unknown, reasons: [...reasons, "clarify"] };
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
    const aspects =
      topic === "dbu"
        ? [visitors && "visitors", assistance && "assistance"]
        : topic === "aadhaar"
          ? [demographic && "demographic", biometric && "biometric"]
          : [];
    if (aspects.some(Boolean)) {
      for (const aspect of aspects.filter(Boolean)) {
        const row = corpus.find(
          (r) =>
            checkProposal(
              { ...propose(r), kind: "definition", product: aspect },
              corpus,
            ) === "definition",
        );
        if (row)
          results.push({
            ...row,
            topic: aspect,
            kind: "definition",
            answer: summarize(aspect, language),
            start: 0,
            end: row.text.length,
          });
      }
      continue;
    }
    const pattern = {
      dbu: /digital banking unit/i,
      aadhaar: /aadhaar (?:enrolment|services)/i,
      norms: /$^/,
      savings: /savings? account/i,
      deposit: /fixed deposit|\bfds?\b/i,
      royale: /au royale/i,
    }[topic];
    if ((!docs || wanted.length > 1) && topic !== "royale") {
      const definition = corpus.find(
        (row) =>
          pattern.test(row.text) &&
          checkProposal(
            { ...propose(row), kind: "definition", product: topic },
            corpus,
          ) === "definition",
      );
      if (definition) {
        results.push({
          ...definition,
          kind: "definition",
          topic,
          answer: summarize(topic, language),
          start: 0,
          end: definition.text.length,
        });
        continue;
      }
      // No generic product or promotional text as a substitute for a missing definition.
      if (["savings", "deposit", "dbu", "aadhaar"].includes(topic)) continue;
    }
    const candidates = corpus.filter(
      (r) =>
        pattern.test(r.text) &&
        (topic !== "savings" ||
          !/royale|video banking|opening|pan card/i.test(r.text)) &&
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
      if (
        decision === "documents" ||
        wanted.length > 1 ||
        results.length === limit
      )
        break;
    }
  }
  return {
    ...(results.length ? { status: "extracts", context, results } : unknown),
    reasons: [
      ...reasons,
      ...(held ? ["conflict"] : docs && !results.length ? ["missing"] : []),
    ],
    hold: held ? "conflict" : reasons[0],
  };
}
