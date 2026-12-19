// Propose only bounded, verbatim candidates. All release decisions live in passport.mjs.
export function propose(row) {
  const { text } = row;
  const document =
    /AU Royale Savings Account/i.test(text) &&
    /video banking/i.test(text) &&
    /pan card/i.test(text) &&
    /aadhaar card/i.test(text);
  return {
    id: row.id,
    hash: row.hash,
    job: row.job,
    scope: row.scope,
    start: 0,
    end: text.length,
    text,
    kind: document ? "documents" : "quotation",
    product: document ? "AU Royale Savings Account" : null,
    condition: document ? "Video Banking" : null,
  };
}
export function render(row, decision, language) {
  if (decision !== "documents") return row.text;
  return {
    hi: "बैंक के अनुसार, वीडियो बैंकिंग के ज़रिए AU Royale Savings Account खोलने के लिए पैन कार्ड और आधार कार्ड चाहिए।",
    mixed:
      "Video Banking se AU Royale Savings Account kholne ke liye bank ne PAN card aur Aadhaar card list kiye hain.",
    en: "For opening an AU Royale Savings Account through Video Banking, the bank lists a PAN card and an Aadhaar card.",
  }[language];
}
const summaries = {
  savings: [
    "A savings account lets you keep money in a bank, earn interest on your deposits and access your money when you need it.",
    "बचत खाते में आप पैसे जमा कर सकते हैं। जमा रकम पर ब्याज मिलता है और ज़रूरत पड़ने पर आप पैसे निकाल सकते हैं।",
    "Savings account mein aap paise rakh sakte hain, un par interest kama sakte hain aur zaroorat par paise nikaal sakte hain.",
  ],
  deposit: [
    "A fixed deposit (FD) is an investment for a set period. You can choose a shorter or longer term.",
    "सावधि जमा (FD) में आप तय अवधि के लिए पैसा लगाते हैं। आप छोटी या लंबी अवधि चुन सकते हैं।",
    "Fixed deposit (FD) mein aap ek tay samay ke liye paise invest karte hain. Aap short ya long term chun sakte hain.",
  ],
  dbu: [
    "A Digital Banking Unit is a banking outlet where you can use self-service kiosks or get help with digital banking.",
    "डिजिटल बैंकिंग यूनिट में आप कियोस्क पर खुद बैंकिंग सेवाएँ इस्तेमाल कर सकते हैं या सहायता ले सकते हैं।",
    "Digital Banking Unit mein aap kiosk par khud banking kar sakte hain ya madad le sakte hain.",
  ],
  aadhaar: [
    "Selected AU Bank branches offer Aadhaar enrolment and updates.",
    "एयू बैंक की कुछ शाखाओं में आधार नामांकन और जानकारी अपडेट करने की सुविधा है।",
    "AU Bank ki kuch branches mein Aadhaar enrolment aur update ki suvidha hai.",
  ],
};
export function summarize(topic, language) {
  return summaries[topic]?.[["en", "hi", "mixed"].indexOf(language)];
}
