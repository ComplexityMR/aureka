// Routing metadata only. Every turn retrieves evidence again from the active snapshot.
const notices = {
  rate: [
    [
      "Interest rate",
      "I can’t verify today’s rate from the available sources, so I can’t guarantee a percentage. Check the bank’s current rates before deciding.",
    ],
    [
      "ब्याज दर",
      "उपलब्ध स्रोतों से आज की ब्याज दर की पुष्टि नहीं हो सकी। मैं किसी प्रतिशत की गारंटी नहीं दे सकता। बैंक की वेबसाइट पर मौजूदा दर देखें।",
    ],
    [
      "Interest rate",
      "Aaj ki interest rate verify nahi hui. Main koi percentage guarantee nahi kar sakta. Bank ki website par current rate check karein.",
    ],
  ],
  fee: [
    [
      "Fees",
      "Fee withheld. I couldn’t verify the current charge for this account. Check the bank’s latest schedule of charges.",
    ],
    [
      "शुल्क",
      "इस खाते के मौजूदा शुल्क की पुष्टि नहीं हो सकी। बैंक की वेबसाइट पर नवीनतम शुल्क सूची देखें।",
    ],
    [
      "Fees",
      "Is account ki current fee verify nahi hui. Bank ki latest list of charges check karein.",
    ],
  ],
  waiver: [
    [
      "Opening without these documents",
      "I couldn’t verify an exception or an alternative document. Please ask the bank before applying.",
    ],
    [
      "इन दस्तावेज़ों के बिना खाता खोलना",
      "किसी छूट या वैकल्पिक दस्तावेज़ की पुष्टि नहीं हो सकी। आवेदन से पहले बैंक से पूछें।",
    ],
    [
      "Bina documents ke",
      "Koi exception ya alternative document verify nahi hua. Apply karne se pehle bank se poochhein.",
    ],
  ],
  conflict: [
    [
      "Sources disagree",
      "I’ve left out the disputed requirement. Please confirm it with the bank.",
    ],
    ["स्रोतों में अंतर", "इस शर्त पर जानकारी अलग-अलग है। कृपया बैंक से पुष्टि करें।"],
    ["Alag jaankari", "Sources match nahi karte. Bank se confirm karein."],
  ],
  missing: [
    [
      "Documents",
      "I couldn’t confirm the required documents for that account. Check the product page or contact the bank.",
    ],
    ["दस्तावेज़", "ज़रूरी दस्तावेज़ों की पुष्टि नहीं हो सकी। बैंक से संपर्क करें।"],
    ["Documents", "Documents verify nahi hue. Bank se confirm karein."],
  ],
  clarify: [
    [
      "Which account?",
      "Please name the account, for example AU Royale, so I can check the right requirements.",
    ],
    ["कौन सा खाता?", "सही जानकारी के लिए खाते का नाम बताएं, जैसे AU Royale।"],
    ["Kaunsa account?", "Account ka naam batayein, jaise AU Royale."],
  ],
};
export function interpret(q, locale) {
  const language = ["en", "hi", "mixed"].includes(locale)
    ? locale
    : /[\u0900-\u097f]/.test(q)
      ? "hi"
      : /\b(kya|kaise|chahiye|kagaz|bachat|kitni|bina|khata|kaun|liye|hai|nahi|sakta)\b/.test(
            q,
          )
        ? "mixed"
        : "en";
  const waiver =
    /without|instead of|alternative document|waiv|बिना|विकल्प|\bbina\b/.test(q);
  const docs =
    waiver ||
    /\bpan\b|aadhaar|documents?|paperwork|काग[ज़ज]|दस्तावेज|डॉक्यूमेंट|डॉक्युमेंट|पैन|आधार|kagaz|kaagaz/.test(
      q,
    );
  const fee = /\bfees?\b|charges?|शुल्क|फीस|फ़ीस/.test(q);
  const rate = /\brates?\b|interest|percentage|ब्याज|दरें|ब्याज़|byaaj|byaj/.test(q);
  return {
    docs,
    fee,
    rate,
    waiver,
    language,
    monthly: /monthly|मासिक|हर महीने|mahine/.test(q),
  };
}
export function finish(result, intent, pages) {
  const { language, monthly } = intent;
  const i = ["en", "hi", "mixed"].indexOf(language);
  const messages = [];
  for (const code of result.reasons || []) {
    const [label, body] = notices[code][i];
    const heading =
      code === "fee" && monthly
        ? ["Monthly fee", "मासिक शुल्क", "Monthly fee"][i]
        : label;
    messages.push({ code, heading, body });
  }
  const product =
    "https://www.au.bank.in/premium-banking/savings-account/au-royale";
  const link =
    result.context === "royale" && pages.some((p) => p.url === product)
      ? product
      : "https://www.au.bank.in/";
  return { ...result, language, messages, official: link };
}
