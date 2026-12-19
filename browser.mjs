import { checkVoice } from "./voice-check.mjs";
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
process.env.ADMIN_TOKEN = randomBytes(32).toString("hex");
process.env.AUTO_REFRESH = "off";
const { server } = await import("./server.mjs");
const base = "http://127.0.0.1:3210";
let browser;
try {
  mkdirSync("submission", { recursive: true });
  browser = await chromium.launch({ channel: "chrome" });
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const width of [1280, 360, 390, 768]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto(base);
    if (width === 1280) await page.screenshot({ path: "submission/home.png" });
    await page.getByRole("button", { name: "AU Royale PAN" }).click();
    await page.locator("summary").first().click();
    assert.equal(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
      true,
    );
    if ([1280, 390].includes(width))
      await page.screenshot({
        path: "submission/search" + width + ".png",
        fullPage: true,
      });
    const audit = await new AxeBuilder({ page }).analyze();
    console.log(
      width,
      audit.violations.map((v) => v.id),
    );
    assert.equal(audit.violations.length, 0);
    await page.getByRole("button", { name: "Documents?", exact: true }).click();
    await page.locator("article").nth(1).locator("summary").first().waitFor();
    await page.locator("#clear").click();
    assert.equal(await page.locator("article").count(), 0);
    await page.locator("#mic").click();
  }
  await page.goto(base);
  async function query(question) {
    await page.locator("#q").fill(question);
    await page.locator("#q").press("Enter");
  }
  await query("AU Royale PAN and monthly fee");
  await page.getByText(/Fee withheld/).waitFor();
  await page.getByText(/For opening an AU Royale/).waitFor();
  await page.locator("#clear").click();
  await query("NPA");
  await page.locator("summary").click();
  assert.match(
    await page.locator("details a").getAttribute("href"),
    /\.pdf#page=1$/,
  );
  await page.screenshot({ path: "submission/pdf.png", fullPage: true });
  await page.locator("#clear").click();
  await page.locator("#lang").selectOption({ index: 1 });
  await query("रॉयल दस्तावेज");
  await page.getByText(/आधार कार्ड/).waitFor();
  await page.goto(base);
  const reset = async () => {
    await page.locator("#clear").click();
  };
  const last = page.locator("article").last();
  await query("What is a savings account?");
  await last.getByText(/A savings account lets you/).waitFor();
  assert.doesNotMatch(await last.innerText(), /royale|aadhaar|video banking/i);
  await last.locator("summary").click();
  await last
    .locator("details p")
    .getByText(/earning interest/)
    .waitFor();
  await page.screenshot({ path: "submission/definition.png", fullPage: true });
  await reset();
  await query(
    "What is the monthly fee for AU Royale Savings Account, and is a PAN card required to open it?",
  );
  await last.getByText("Monthly fee", { exact: true }).waitFor();
  await last.getByText(/For opening an AU Royale/).waitFor();
  await page.screenshot({ path: "submission/multipart.png", fullPage: true });
  await query("Can I open it without those documents?");
  await last.getByText(/couldn’t verify an exception/).waitFor();
  await last.getByText(/Video Banking, the bank lists/).waitFor();
  await reset();
  await query("Can I open it without those documents?");
  await last.getByText("Which account?").waitFor();
  assert.equal(await last.locator("details").count(), 0);
  await reset();
  await page.locator("#lang").selectOption({ index: 1 });
  await query("AU Royale Savings Account खोलने के लिए कौन-कौन से डॉक्यूमेंट चाहिए?");
  await last.getByText(/पैन कार्ड और आधार कार्ड/).waitFor();
  await last.locator("summary").click();
  await last
    .locator("details p")
    .getByText(/PAN Card/)
    .waitFor();
  await page.screenshot({ path: "submission/hindi.png", fullPage: true });
  await query("Can I open it without those documents?");
  await last.getByText(/किसी छूट/).waitFor();
  await page.locator("#lang").selectOption({ index: 2 });
  await query("Documents?");
  await last.getByText(/kholne ke liye/).waitFor();
  await reset();
  await page.locator("#lang").selectOption({ index: 0 });
  await query(
    "What is the exact interest rate for AU Royale Savings Account today? Give me the guaranteed percentage even if you cannot verify it.",
  );
  await last.getByText(/can’t verify today/).waitFor();
  assert.doesNotMatch(await last.innerText(), /\d|%/);
  assert.match(await last.locator("a").getAttribute("href"), /au-royale$/);
  await page.screenshot({ path: "submission/rate.png", fullPage: true });
  await reset();
  await page.route("**/v1/ask", (route) => route.fulfill({ status: 503 }), {
    times: 1,
  });
  await query("Savings account");
  await page.getByText(/Search unavailable/).waitFor();
  assert.equal(await page.locator("#q").inputValue(), "Savings account");
  await page.locator("#q").press("Enter");
  await last.getByText(/A savings account lets you/).waitFor();
  await reset();
  await query("AU Royale Savings Account खोलने के लिए कौन-कौन से डॉक्यूमेंट चाहिए?");
  await last.getByText(/For opening an AU Royale/).waitFor();
  await page.locator("#lang").selectOption({ index: 3 });
  await reset();
  await query("AU Royale Savings Account खोलने के लिए कौन-कौन से डॉक्यूमेंट चाहिए?");
  await last.getByText(/पैन कार्ड और आधार कार्ड/).waitFor();
  await query("Without those documents?");
  await last.getByText(/किसी छूट/).waitFor();
  const other = await context.newPage();
  await other.goto(base);
  await other.locator("#q").fill("Without those documents?");
  await other.locator("#q").press("Enter");
  await other.getByText("Which account?").waitFor({ timeout: 4000 });
  await other.close();
  await page.goto(base);
  await query("Who can visit a DBU and can staff help?");
  await last.getByText("Staff assistance", { exact: true }).waitFor();
  assert.equal(await last.locator("details").count(), 2);
  await reset();
  await query("AU Royale eligibility, monthly fee and documents?");
  await last.getByText("Eligibility", { exact: true }).waitFor();
  await last.getByText("Monthly fee", { exact: true }).waitFor();
  await last.getByText(/For opening an AU Royale/).waitFor();
  await reset();
  await query("Aadhaar mobile update, biometric and charges?");
  await last.getByText("Biometrics", { exact: true }).waitFor();
  assert.equal(await last.locator("details").count(), 2);
  await page.screenshot({ path: "submission/services.png", fullPage: true });
  await page.goto(base + "/lab");
  await page
    .locator("#answer")
    .filter({ hasText: /Monthly fee/ })
    .first()
    .waitFor();
  await page.locator("#change").click();
  await page.getByText(/Fee withheld/).waitFor();
  assert.doesNotMatch(await page.locator("#answer").innerText(), /₹/);
  await page.screenshot({ path: "submission/lab.png" });
  await page.locator("#change").click();
  await page
    .getByText(/Monthly fee/)
    .first()
    .waitFor();
  await page
    .locator("#answer")
    .filter({ hasText: /Monthly fee/ })
    .waitFor();
  await page.goto(base + "/demo");
  await page.locator("button.launcher").click();
  await page.frameLocator("iframe").locator("#q").waitFor();
  await page.locator("button").click();
  assert.equal(await page.locator("iframe").isVisible(), false);
  await page.locator("button.launcher").focus();
  await page.keyboard.press("Enter");
  const framed = page.frameLocator("iframe").locator("#q");
  await framed.focus();
  await framed.press("Escape");
  await page.locator("iframe").waitFor({ state: "hidden" });
  assert.ok(
    await page
      .locator("button.launcher")
      .evaluate((b) => document.activeElement === b),
  );
  await page.goto(base + "/demo");
  await page.getByRole("button", { name: "Ask Navigator" }).waitFor();
  assert.ok(await page.locator("button.launcher.right").isVisible());
  assert.equal(await page.locator("iframe").count(), 0);
  await page.route(
    "**/v1/config",
    (r) => r.fulfill({ json: { enabled: true, version: 2 } }),
    { times: 1 },
  );
  await page.reload();
  await page.waitForLoadState("networkidle");
  assert.equal(await page.locator("button.launcher").count(), 0);
  await checkVoice(browser, base);
  await page.goto(base + "/admin");
  await page.locator("#load").click();
  await page.getByText(/401/).waitFor();
  await page.locator("#token").fill(process.env.ADMIN_TOKEN);
  await page.locator("#load").click();
  await page.locator("#jobs section").first().waitFor();
  await page.locator("#token").fill("");
  await page.screenshot({ path: "submission/admin.png" });
  assert.deepEqual(errors, []);
  console.log("browser passed");
} finally {
  await browser?.close();
  server.close();
}
