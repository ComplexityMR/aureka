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
  page.setDefaultTimeout(5000);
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
    await page.getByText("Documents?").click();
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
  await page.locator(".launcher").click();
  await page.frameLocator("iframe").locator("#q").waitFor();
  await page.locator("button").click();
  assert.equal(await page.locator("iframe").isVisible(), false);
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
