import { pdfLines } from "./tables.mjs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { readFileSync } from "node:fs";
const task = getDocument({
  data: new Uint8Array(readFileSync(0)),
  isEvalSupported: false,
  disableFontFace: true,
  verbosity: 0,
  stopAtErrors: true,
});
const pdf = await task.promise;
if (pdf.numPages > 80) throw Error("oversized");
const passages = [];
for (let n = 1; n <= pdf.numPages; n++) {
  const page = await pdf.getPage(n);
  const { items } = await page.getTextContent();
  const lines = pdfLines(items);
  const text = lines.join("\n");
  if (text.length < 20 || text.includes("\ufffd") || !/\p{L}{3}/u.test(text))
    throw Error("scan or garbled");
  for (const line of lines)
    if (line.length < 800) passages.push("[PDF p." + n + "] " + line.trim());
  page.cleanup();
}
await task.destroy();
process.stdout.write(JSON.stringify(passages));
