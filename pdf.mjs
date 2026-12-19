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
  const lines = [];
  for (const item of items) {
    if (!item.str?.trim()) continue;
    const y = Math.round(item.transform[5]);
    let line = lines.at(-1);
    if (!line || Math.abs(line.y - y) > 2) {
      line = { y, text: "" };
      lines.push(line);
    }
    line.text += " " + item.str.trim();
  }
  const text = lines.map((l) => l.text.trim()).join("\n");
  if (text.length < 20 || text.includes("\ufffd") || !/\p{L}{3}/u.test(text))
    throw Error("scan or garbled");
  for (const line of lines)
    if (line.text.length < 800)
      passages.push("[PDF p." + n + "] " + line.text.trim());
  page.cleanup();
}
await task.destroy();
process.stdout.write(JSON.stringify(passages));
