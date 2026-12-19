import test from "node:test";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { parseContent, enqueue, next, savePage } from "./ingest.mjs";
import { open, rows, validatedRows, activate, blocked } from "./store.mjs";
import { article, host } from "./extract.mjs";
import { propose } from "./claims.mjs";
import { checkProposal } from "./passport.mjs";
test("text PDF retains page attribution and blank PDF fails closed", async () => {
  const pdf = await PDFDocument.create();
  const first = pdf.addPage();
  const url = host + "/test.pdf";
  assert.throws(() => parseContent(Buffer.from("unknown"), url));

  const blank = Buffer.from(await pdf.save());
  assert.throws(() => parseContent(blank, url));
  first.drawText("Synthetic first page for the document test");
  pdf.addPage().drawText("Synthetic second page for the document test");
  const data = parseContent(Buffer.from(await pdf.save()), url);
  assert.match(data.passages[0], /p.1.*first page/);
  assert.match(data.passages[1], /p.2.*second page/);
});
test("canonical links, scoped PDFs and complete table rows", () => {
  const url = host + "/test";
  assert.throws(() =>
    article('<link rel="canonical" href="https://example.org/">', url),
  );
  const data = article(
    '<link rel="canonical" href="/approved"><a href="/test.pdf">Terms</a><a href="https://example.org/a.pdf">No</a><table><tr><th>Account type</th><th>Monthly fee</th></tr><tr><td>Synthetic retail</td><td>INR 15</td></tr></table>',
    url,
  );
  assert.equal(data.target, host + "/approved");
  assert.deepEqual(data.pdfs, [host + "/test.pdf"]);
  assert.deepEqual(data.passages, [
    "Account type = Synthetic retail | Monthly fee = INR 15",
  ]);
});
test("pending URL recovery, reuse, and content changes", () => {
  const db = open(":memory:");
  enqueue(db, 1, ["a", "b", "b"]);
  assert.equal(next(db, 1), "a");
  db.exec("update outcomes set state='empty' where url='a'");
  assert.equal(next(db, 1), "b");
  const page = { target: host + "/test", passages: ["test"], title: "Test" };
  assert.equal(savePage(db, 1, page), "new");
  assert.equal(savePage(db, 1, page), "duplicate");
  assert.equal(savePage(db, 2, page), "unchanged");
  assert.equal(savePage(db, 3, { ...page, passages: ["changed"] }), "new");
  assert.notEqual(rows(db, 1)[0].hash, rows(db, 3)[0].hash);
  db.close();
});
test("quotation gate checks revision, span and type", () => {
  const row = {
    id: "test",
    scope: host + "/test",
    job: 1,
    hash: "abc",
    checked: Date.now(),
    text: "Synthetic quotation.",
  };
  const claim = propose(row);
  assert.equal(checkProposal(claim, [row]), "quotation");
  for (const change of [
    { start: 1 },
    { job: 2 },
    { end: 12 },
    { kind: "documents" },
    { text: "Synthetic" },
  ])
    assert.equal(checkProposal({ ...claim, ...change }, [row]), "unsupported");
});
test("internal classification cannot enter customer corpus", async () => {
  const pdf = await PDFDocument.create();
  pdf.addPage().drawText("Classification -Restricted sample text");
  const buffer = Buffer.from(await pdf.save());
  assert.throws(() => parseContent(buffer, host + "/test.pdf"), /excluded/);
  assert.throws(
    () =>
      parseContent(
        Buffer.from("<main>Internal use only</main>"),
        host + "/test",
      ),
    /excluded/,
  );
});
test("site throttling stops refresh and corrupt stored text is never retrieved", () => {
  const db = open(":memory:");
  db.prepare("insert into jobs(id,state,finished) values(1,'ready',?)").run(
    Date.now(),
  );
  savePage(db, 1, {
    target: host + "/example",
    title: "Example",
    passages: ["Synthetic text"],
  });
  activate(db, 1);
  assert.equal(validatedRows(db).length, 1);
  db.exec("update versions set passages='[]'");
  assert.equal(validatedRows(db).length, 0);
  assert.equal(blocked(db), false);
  db.exec("insert into outcomes values(1,'url','429')");
  assert.equal(blocked(db), true);
  db.close();
});
