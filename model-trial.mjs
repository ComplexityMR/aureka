import { ollama } from "./inference.mjs";
import { open, validatedRows } from "./store.mjs";
import { chunks } from "./retrieval.mjs";
import { writeFileSync } from "node:fs";
const corpus = chunks(validatedRows(open()));
const rows = [
  "passbook printing",
  "photograph, fingerprints",
  "nominate beneficiaries",
  "original supporting documents",
].map((t) => corpus.find((r) => r.text.toLowerCase().includes(t)));
if (rows.some((r) => !r)) throw Error("trial evidence missing");
const results = [];
for (const model of process.argv.slice(2)) {
  for (const [q, target] of [
    ["Can I nominate somebody for my deposit?", 3],
    ["पासबुक छपवाने की सुविधा कहाँ है?", 1],
    ["Fingerprints badalne ke liye kaunsi service?", 2],
    ["Which identity papers should be originals?", 4],
    ["Do you offer drone insurance?", 0],
  ]) {
    const start = performance.now();
    let selected = null;
    try {
      selected = await ollama.select(q, rows, model);
    } catch {}
    const ms = Math.round(performance.now() - start);
    const state = (
      await (await fetch("http://127.0.0.1:11434/api/ps")).json()
    ).models.find((m) => m.name === model);
    const row = {
      model,
      q,
      target,
      selected,
      ms,
      bytes: state?.size,
      quantization: state?.details.quantization_level,
    };
    console.log(row);
    results.push(row);
  }
  writeFileSync(
    "submission/" + model.replace(":", "-") + "-trial.json",
    JSON.stringify(
      results.filter((r) => r.model === model),
      null,
      2,
    ) + "\n",
  );
}
