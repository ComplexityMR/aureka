import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
process.env.AUTO_REFRESH = "off";
process.env.ADMIN_TOKEN = randomBytes(32).toString("hex");
const { server } = await import("./server.mjs");
const origin = "http://127.0.0.1:3210";
let browser;
try {
  browser = await chromium.launch({ channel: "chrome" });
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(origin + "/");
  async function submit(q) {
    const reply = page.waitForResponse((r) => r.url().endsWith("/v1/ask"), {
      timeout: 125000,
    });
    await page.locator("#q").fill(q);
    await page.locator("#q").press("Enter");
    return (await reply).json();
  }
  const n = await submit("Car loan");
  console.log(n.status, n.outcome, n.navigation?.length, n.results?.length);
  assert.ok(n.navigation?.some((x) => x.url.endsWith("/car-loan")));
  assert.equal(n.results.length, 0);
  assert.equal(n.outcome, "navigation");
  assert.deepEqual(n.links, []);
  await page.locator('a[href$="/car-loan"]').first().waitFor();
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    );
    assert.deepEqual(
      (await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id),
      [],
    );
    await page.screenshot({
      path: "submission/navigation" + width + ".png",
      fullPage: true,
    });
  }
  await page.locator("#clear").click();
  const a = await submit("फिनकेयर इम्पीरियल बचत खाता कब बंद हुआ?");
  assert.equal(a.results[0].passport.category, "historical notice");
  await page.locator("summary").first().click();
  await page.goto(origin + "/admin");
  await page.locator("#token").fill(process.env.ADMIN_TOKEN);
  await page.locator("#load").click();
  await page
    .getByText(/sitemap .*active/)
    .first()
    .waitFor();
  await page.locator("#token").fill("");
  await page
    .locator("#jobs details")
    .first()
    .evaluate((el) => (el.open = true));
  await page.screenshot({ path: "submission/coverage-admin.png" });
  console.log("Verified navigation, notice and admin counts");
} finally {
  await browser?.close();
  server.close();
}
