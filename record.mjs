import { chromium } from "playwright";
import assert from "node:assert/strict";
process.env.AUTO_REFRESH = "off";
const { server } = await import("./server.mjs");
let browser;
try {
  browser = await chromium.launch({ channel: "chrome" });
  const size = { width: 1280, height: 900 };
  const context = await browser.newContext({
    viewport: size,
    recordVideo: { dir: "data/video", size },
  });
  const page = await context.newPage(),
    video = page.video(),
    base = "http://127.0.0.1:3210";
  page.setDefaultTimeout(7000);
  const pause = () => page.waitForTimeout(2700);
  async function show(q, pattern, expand = false) {
    await page.locator("#q").fill(q);
    await page.waitForTimeout(900);
    await page.locator("#q").press("Enter");
    const answer = page.locator("article").last();
    await answer.filter({ hasText: pattern }).waitFor();
    await pause();
    if (expand) {
      await answer.locator("summary").first().click();
      await answer.locator("details p").first().scrollIntoViewIfNeeded();
      await pause();
    }
  }
  await page.goto(base);
  await pause();
  await show("What is a savings account?", /A savings account lets you/, true);
  await page.locator("#clear").click();
  await show("AU Royale PAN and monthly fee", /Fee withheld/);
  await show("Can I open it without those documents?", /verify an exception/);
  await page.locator("#clear").click();
  await page.locator("#lang").selectOption({ index: 1 });
  await show("AU Royale के लिए कौन से दस्तावेज चाहिए?", /आधार कार्ड/, true);
  await page.goto(base);
  await show("Who can visit a DBU and can staff help?", /Staff assistance/);
  await page.goto(base + "/lab");
  await page
    .locator("#answer")
    .filter({ hasText: /Monthly fee/ })
    .waitFor();
  await pause();
  await page.locator("#change").click();
  await page.getByText(/Fee withheld/).waitFor();
  await pause();
  await context.close();
  const check = await browser.newPage();
  const { readFileSync } = await import("node:fs");
  const dimensions = await check.evaluate(
    async (data) => {
      const v = document.createElement("video");
      v.src = "data:video/webm;base64," + data;
      await new Promise((resolve, reject) => {
        v.onloadeddata = resolve;
        v.onerror = () => reject(Error("decode failed"));
      });
      return [v.videoWidth, v.videoHeight];
    },
    readFileSync(await video.path()).toString("base64"),
  );
  assert.deepEqual(dimensions, [1280, 900]);
  await video.saveAs("submission/demo.webm");
  console.log("Decoded recording", dimensions);
} finally {
  await browser?.close();
  server.close();
}
