import { mkdtempSync } from "node:fs";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { open, recordBlock, activate } from "./store.mjs";
import { savePage } from "./ingest.mjs";
// Isolated working directory keeps the real pointer untouched. No crawler is launched.
const dir = mkdtempSync("data/admin-test-");
process.chdir(dir);
const db = open();
db.exec(
  "insert into jobs(id,state) values(1,'ready'),(2,'ready'),(3,'paused')",
);
for (const id of [1, 2])
  savePage(db, id, {
    target: "https://www.au.bank.in/example",
    title: "Synthetic",
    passages: ["Synthetic example version " + id],
  });
activate(db, 2);
recordBlock(db, 3, 429);
process.env.AUTO_REFRESH = "off";
process.env.ADMIN_TOKEN = randomBytes(32).toString("hex");
const { server } = await import("./server.mjs");
const origin = "http://127.0.0.1:3210";
const post = (action) =>
  fetch(origin + "/v1/admin", {
    method: "POST",
    headers: {
      origin,
      authorization: "Bearer " + process.env.ADMIN_TOKEN,
      "x-action": action,
    },
  });
try {
  for (const action of ["refresh", "resume"])
    assert.equal((await post(action)).status, 409);
  assert.equal((await (await post("rollback-1")).json()).active, 1);
  db.exec("update snapshot set checked=0 where job=2");
  assert.equal((await post("rollback-2")).status, 400);
  assert.equal(db.prepare("select job from active").get().job, 1);
  console.log("Cooldown and rollback HTTP checks passed in isolated SQLite");
} finally {
  db.close();
  server.close();
}
