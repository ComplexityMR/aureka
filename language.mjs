// A compositional search vocabulary. Never translate source text with this dictionary.
const concepts = new Map();
for (const line of [
  "priority प्रायोरिटी",
  "plus प्लस",
  "fincare फिनकेयर",
  "imperial इम्पीरियल",
  "prime प्राइम",
  "business व्यवसाय बिजनेस",
  "selected चयनित चुनिंदा",
  "locations स्थानों जगहों",
  "aadhaar आधार aadhar",
  "banking बैंकिंग",
  "account खाता खाते खातों खाता khata",
  "savings बचत bachat savngs",
  "deposit जमा deposits",
  "fixed एफडी सावधि fd fds",
  "tax टैक्स आयकर",
  "saving बचाना बचाने saver",
  "term अवधि मियाद tenure tenures",
  "long लम्बी लंबी लम्बे लंबे lambe",
  "short छोटी छोटे chhote",
  "liquidity तरलता liquid",
  "lock लॉक",
  "withdrawal निकासी निकाल निकालना निकालने withdraw nikal",
  "premature समयपूर्व जल्दी",
  "goal लक्ष्य लक्ष्यों goals उद्देश्य उद्देश्यों",
  "festive त्योहार त्यौहार त्योहारों festival",
  "emergency आपातकाल आपात आपातकालीन emergncy emergencies",
  "active सक्रिय चालू",
  "funds पैसा पैसे राशि paisa",
  "register पंजीकरण पंजीकृत रजिस्ट्रेशन registration",
  "digital डिजिटल",
  "unit यूनिट dbu dbus units डीबीयू",
  "channel चैनल channels",
  "mobile मोबाइल",
  "internet इंटरनेट",
  "passbook पासबुक",
  "printing प्रिंट छपवाने",
  "statement स्टेटमेंट विवरण",
  "customer ग्राहक ग्राहकों",
  "support सहायता सहयोग madad",
  "staff कर्मचारी",
  "booking बुकिंग book",
  "recurring रेकरिंग आवर्ती",
  "deposit डिपॉजिट डिपोजिट",
  "cyber साइबर",
  "education शिक्षा",
  "grievance शिकायत शिकायतें",
  "atm एटीएम atms",
  "bond बॉन्ड",
  "service सेवा सेवाएं सेवाओं services",
  "card कार्ड",
  "credit क्रेडिट",
  "loan कर्ज ऋण लोन",
  "beneficiary लाभार्थी beneficiaries",
  "nominate नामित nomination",
  "enrolment नामांकन enrollment enrol",
  "overdraft ओवरड्राफ्ट",
  "collateral गिरवी",
  "lead लीड",
  "document कागज कागज़ दस्तावेज दस्तावेज़ डॉक्यूमेंट documents papers",
  "original मूल असली originals",
  "verification सत्यापन verify",
  "update अपडेट बदलाव सुधार updates change changes",
  "demographic जनसांख्यिकीय",
  "biometric बायोमेट्रिक biometrics",
  "fingerprints उंगलियों फिंगरप्रिंट",
  "photograph फोटो तस्वीर photo",
  "address पता पते",
  "number नंबर",
  "high हाई उच्च",
  "yield यील्ड",
  "traditional पारंपरिक सामान्य",
  "difference अंतर फर्क farak compare comparison",
  "benefit लाभ फायदा फायदे benefits",
  "investment निवेश investing invest",
  "interest ब्याज",
  "payment भुगतान",
  "payout भुगतान",
  "monthly मासिक",
  "quarterly तिमाही",
  "retirement सेवानिवृत्ति",
  "automatic स्वचालित automated",
  "maturity परिपक्वता maturities",
  "varying spreading विभिन्न अलग अलग-अलग diversify diversification",
  "eligibility पात्रता",
  "fee शुल्क फीस charges",
  "renewal नवीनीकरण",
  "automatic auto स्वतः",
  "printing print",
  "print छपवाना",
  "insurance बीमा",
  "safety सुरक्षा",
  "assisted सहायता",
  "branch शाखा शाखाओं branches",
  "access पहुंच",
  "cash नकद नकदी",
  "security सुरक्षा",
  "transaction लेनदेन transactions",
]) {
  const [english, ...variants] = line.split(" ");
  for (const term of [english, ...variants])
    if (!concepts.has(term)) concepts.set(term, english);
}
// Single-edit spelling repair only for unique long vocabulary matches.
function canonical(token) {
  if (concepts.has(token)) return concepts.get(token);
  if (!/^[a-z]{6,}$/.test(token)) return token;
  const stem = token.endsWith("s") ? token.slice(0, -1) : token;
  if (concepts.has(stem)) return concepts.get(stem);
  const matches = new Set();
  for (const [word, root] of concepts) {
    if (Math.abs(word.length - token.length) > 1 || word[0] !== token[0])
      continue;
    let i = 0;
    while (i < token.length && word[i] === token[i]) i++;
    if (
      token.slice(i + Number(token.length >= word.length)) ===
      word.slice(i + Number(word.length >= token.length))
    )
      matches.add(root);
  }
  return matches.size === 1 ? [...matches][0] : token;
}
const clean = (s) =>
  s
    .normalize("NFKC")
    .replace(/साइबर\s+सुरक्षा/gu, "cyber security")
    .toLowerCase()
    .match(/[\p{L}\p{M}]+/gu) || [];
export function terms(s) {
  return [
    ...new Set(
      clean(s)
        .map(canonical)
        .filter(
          (t) =>
            /^[a-z]{3,}$/.test(t) &&
            !/^(can|how|what|when|why|would|should|one|there|their|this|the|that|and|where|with|bank|are|from|for|which|could|different|does|your|about|please|describe|tell|use|like|explain|may|help|kaun|kya|mein|hai|hain|aur|wali|wale|batao|samjhao|kaise|kiye|liye|sakte|hota|wahan|hoti|padta|karo|mere|such|give|need|available|example|examples)$/.test(
              t,
            ),
        ),
    ),
  ];
}
export function expand(q) {
  const translated = terms(q);
  if (/नामांकन/.test(q) && !/आधार/.test(q)) translated.push("nominate");
  if (/\bdbus?\b|डीबीयू/i.test(q)) translated.push("digital", "banking", "unit");
  if (/\bfds?\b|एफडी|सावधि/i.test(q)) translated.push("fixed", "deposit");
  return [...new Set(translated)].join(" ");
}
