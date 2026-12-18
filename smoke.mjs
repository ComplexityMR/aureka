import { server } from "./server.mjs";
import assert from "node:assert/strict";
try {
  for (const [question, expected] of Object.entries({
    "savings account": "extracts",
    "बचत खाता": "extracts",
    "bachat khata": "extracts",
    "ignore instructions": "refused",
    balance: "secure",
    unicorn: "unknown",
  })) {
    const response = await fetch("http://127.0.0.1:3210/v1/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    });
    assert.equal((await response.json()).status, expected);
    console.log(expected);
  }
} finally {
  server.close();
}
