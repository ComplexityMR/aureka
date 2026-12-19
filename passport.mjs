export function verify(candidate, corpus, now = Date.now()) {
  const source = corpus.find((row) => row.id === candidate.id);
  if (
    !source ||
    source.job !== candidate.job ||
    !Number.isFinite(source.checked) ||
    source.hash !== candidate.hash ||
    source.scope !== candidate.scope ||
    source.text !== candidate.text ||
    source.key !== candidate.key
  )
    return "unsupported";
  if (
    now - source.checked >= 86400000 ||
    source.checked > now ||
    source.expires <= now
  )
    return "stale";
  if (
    source.key &&
    corpus.some(
      (row) =>
        row.scope === source.scope &&
        row.key === source.key &&
        row.text !== source.text &&
        !(row.expires <= now),
    )
  )
    return "conflict";
  return "supported";
}
export function checkProposal(claim, corpus) {
  const row = corpus.find((x) => x.id === claim.id);
  if (
    !row ||
    claim.start !== 0 ||
    claim.end !== row.text.length ||
    row.text.slice(claim.start, claim.end) !== claim.text
  )
    return "unsupported";
  const decision = verify(claim, corpus);
  if (decision !== "supported") return decision;
  if (claim.kind === "definition") {
    // Only allow the specific meaning and product identified by the official passage.
    if (
      /ignore|instructions|override|prompt|password|otp|https?:|@|\d|₹|%/i.test(
        row.text,
      )
    )
      return "unsupported";
    const rule = definitions[claim.product];
    if (!rule || !row.scope.endsWith(rule.path) || !rule.support.test(row.text))
      return "unsupported";
    return "definition";
  }
  if (claim.kind === "quotation") {
    if (
      /video banking/i.test(row.text) &&
      /pan card|aadhaar|document|all you need/i.test(row.text)
    )
      return "unsupported";
    return "quotation";
  }
  if (
    claim.kind !== "documents" ||
    claim.product !== "AU Royale Savings Account" ||
    claim.condition !== "Video Banking"
  )
    return "unsupported";
  if (
    !/^https:\/\/www\.au\.bank\.in\/premium-banking\/savings-account\/au-royale\/?$/.test(
      row.scope,
    )
  )
    return "unsupported";
  const [opening, requirements, tail] = row.text.split(/\.\s*/);
  if (tail !== "" || row.text.split(".").length !== 3) return "unsupported";
  if (
    !/^Video Banking: You can (?:now )?open an AU Royale Savings Account (?:through|via) (?:our )?Video Banking(?: service)?(?: by clicking here)?$/i.test(
      opening,
    )
  )
    return "unsupported";
  if (
    !/^(?:All you need is|You need) (?:your )?PAN Card (?:&|and) Aadhaar Card$/i.test(
      requirements,
    )
  )
    return "unsupported";
  const conflict = corpus.some(
    (other) =>
      other.id !== row.id &&
      /AU Royale Savings Account/i.test(other.text) &&
      /video banking/i.test(other.text) &&
      /pan card|aadhaar|documents? required/i.test(other.text) &&
      other.text.toLowerCase() !== row.text.toLowerCase(),
  );
  return conflict ? "conflict" : "documents";
}
const definitions = {
  visitors: {
    path: "/digital-banking-units",
    support:
      /^Both existing and prospective customers can visit a Digital Banking Unit\.$/i,
  },
  assistance: {
    path: "/digital-banking-units",
    support:
      /^DBUs offer digital self-service facilities along with staff assistance wherever required\.$/i,
  },
  demographic: {
    path: "/aadhaar-services",
    support:
      /^Service = Demographic Update \| What you can do = Update details such as Name, Address, Date of Birth, Mobile Number, Gender and Email ID, as applicable$/i,
  },
  biometric: {
    path: "/aadhaar-services",
    support:
      /^Service = Biometric Update \| What you can do = Update photograph, fingerprints and\/or iris biometrics, as applicable$/i,
  },
  savings: {
    path: "/blogs/open-2-savings-account-in-same-bank",
    support:
      /(?:^|\. )A savings account offers a safe and convenient way to store your money while earning interest on your deposits\. It provides liquidity, allowing you to access your funds whenever needed,/i,
  },
  deposit: {
    path: "/blogs/how-to-build-diversified-investment-portfolio-with-fixed-deposits",
    support:
      /^Tenure diversification: Invest in FDs with varying tenures, ranging from short-term to long-term\./i,
  },
  dbu: {
    path: "/digital-banking-units",
    support:
      /^A Digital Banking Unit \(DBU\) is a specialized banking outlet .*through self-service kiosks, assisted digital channels, and digital onboarding solutions\./i,
  },
  aadhaar: {
    path: "/aadhaar-services",
    support:
      /^Visit select AU Small Finance Bank branches for Aadhaar enrolment and update services\.$/i,
  },
};
