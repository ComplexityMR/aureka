import { verify } from "./passport.mjs";
export function experiment(disputed) {
  const record = (id, key, text) => ({
    scope: "Account X / retail / standard",
    hash: disputed ? "v2" : "v1",
    id,
    key,
    text,
    checked: Date.now(),
  });
  const docs = record(
    "A",
    "documents",
    "Documents: PAN card and address proof.",
  );
  const monthly = "monthly fee / INR";
  const charge = record("B", monthly, "Monthly fee: ₹100");
  const schedule = record(
    "C",
    monthly,
    disputed ? "Monthly fee: ₹150" : charge.text,
  );
  const evidence = [docs, charge, schedule];
  const decisions = [docs, charge].map((candidate) => ({
    id: candidate.id,
    decision: verify(candidate, evidence),
  }));
  return {
    evidence,
    decisions,
    approved: decisions
      .filter((d) => d.decision === "supported")
      .map((d) => evidence.find((e) => e.id === d.id).text),
  };
}
