import test from "node:test";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { extract, host } from "./extract.mjs";
import { fact, inspectFacts } from "./facts.mjs";
import { parseResponse, parseContent, savePage } from "./ingest.mjs";
import {
  open,
  blocked,
  recordBlock,
  mustStage,
  activate,
  rows,
} from "./store.mjs";
test("binary transport separates redirect, body and retry deadline even during discovery", () => {
  const db = open(":memory:");
  const raw = Buffer.from([0, 255, 10, 3]);
  const response = parseResponse(
    Buffer.concat([raw, Buffer.from("\n429\n\n172800")]),
  );
  assert.deepEqual(response.body, raw);
  assert.equal(response.to, "");
  const now = Date.now();
  recordBlock(db, 1, response.status, response.retryAfter, now);
  assert.ok(blocked(db));
  assert.equal(
    db.prepare("select until_ms from cooldown").get().until_ms,
    now + 172800000,
  );
  assert.equal(
    parseResponse(Buffer.from("x\n301\nhttps://www.au.bank.in/test\n")).to,
    host + "/test",
  );
  db.close();
});
test("failed or reduced refresh remains staged and original check time survives", () => {
  const db = open(":memory:");
  db.exec("insert into jobs(id,state) values(1,'ready'),(2,'running')");
  const page = {
    target: host + "/test",
    title: "Synthetic",
    passages: ["sample"],
  };
  savePage(db, 1, page);
  activate(db, 1);
  const old = rows(db);
  assert.ok(mustStage(db, 2));
  savePage(db, 2, page);
  assert.equal(mustStage(db, 2), false);
  db.exec("insert into outcomes values(2,'other','unreadable-pdf')");
  assert.ok(mustStage(db, 2));
  assert.deepEqual(rows(db), old);
  db.close();
});
test("grouped table preserves two-level labels and merged product rows", () => {
  const html =
    '<table><tr><th rowspan="2">Product</th><th colspan="2">Charge</th></tr><tr><th>Monthly</th><th>Annual</th></tr><tr><td rowspan="2">Synthetic</td><td>INR 20</td><td>INR 90</td></tr><tr><td>INR 10</td><td>INR 50</td></tr></table>';
  const data = extract(html, host + "/test");
  assert.equal(data.length, 2);
  assert.equal(
    data[1],
    "Product = Synthetic | Charge / Monthly = INR 10 | Charge / Annual = INR 50",
  );
  assert.equal(fact(data[1]), undefined);
  assert.deepEqual(
    extract(html.replace('rowspan="2"', 'rowspan="9999"'), host + "/test"),
    [],
  );
});
test("PDF column alignment preserves scope and equivalent INR formats agree", async () => {
  const pdf = await PDFDocument.create(),
    page = pdf.addPage();
  for (const [i, row] of [
    ["Product", "Segment", "Condition", "Monthly fee"],
    ["Example", "Adult", "Standard", "INR 10.00"],
  ].entries())
    row.forEach((str, j) =>
      page.drawText(str, { x: 20 + j * 120, y: 740 - i * 30, size: 11 }),
    );
  const { passages } = parseContent(
    Buffer.from(await pdf.save()),
    host + "/example.pdf",
  );
  assert.equal(fact(passages[1]).unit, "INR/month");
  const entries = [passages[1], passages[1].replace("INR 10.00", "₹10")].map(
    (t) => ({ checked: Date.now(), passages: JSON.stringify([t]) }),
  );
  assert.deepEqual(
    inspectFacts(entries).map((f) => f.reason),
    ["review", "review"],
  );
});
