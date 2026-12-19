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
    hi: "वीडियो बैंकिंग से AU Royale Savings Account खोलने के लिए बैंक ने पैन कार्ड और आधार कार्ड सूचीबद्ध किए हैं।",
    mixed:
      "Video Banking se AU Royale Savings Account kholne ke liye bank ne PAN card aur Aadhaar card list kiye hain.",
    en: "For opening an AU Royale Savings Account through Video Banking, the bank lists a PAN card and an Aadhaar card.",
  }[language];
}
