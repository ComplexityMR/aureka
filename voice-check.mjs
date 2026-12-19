import assert from "node:assert/strict";
// No microphone permission is granted. The real browser probe and synthetic event tests are kept separate.
export async function checkVoice(browser, base) {
  const context = await browser.newContext();
  await context.grantPermissions([], { origin: base });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  let requests = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/v1/ask")) requests++;
  });
  await page.goto(base);
  const detected = await page.evaluate(async () => ({
    speechAPI: !!(window.SpeechRecognition || window.webkitSpeechRecognition),
    permission: (await navigator.permissions.query({ name: "microphone" }))
      .state,
  }));
  console.log("Chrome native capability", detected);
  assert.equal(detected.permission, "denied");
  if (detected.speechAPI) {
    page.once("dialog", (d) => d.dismiss());
    await page.locator("#mic").click();
    assert.equal(
      await page.locator("#mic").getAttribute("aria-pressed"),
      "false",
    );
  }
  await page.evaluate(() => {
    Object.defineProperty(window, "SpeechRecognition", {
      value: undefined,
      configurable: true,
    });
    Object.defineProperty(window, "webkitSpeechRecognition", {
      value: undefined,
      configurable: true,
    });
  });
  await page.locator("#mic").click();
  await page.getByText(/Voice unavailable/).waitFor();
  await page.evaluate(() => {
    Object.defineProperty(window, "SpeechRecognition", {
      value: class {
        start() {
          window.testVoice = this;
        }
        stop() {
          this.onend();
        }
        abort() {
          this.onend();
        }
      },
    });
  });
  page.on("dialog", (d) => d.accept());
  for (const [index, locale] of [
    [0, "en-IN"],
    [1, "hi-IN"],
    [2, "hi-IN"],
  ]) {
    await page.locator("#lang").selectOption({ index });
    await page.locator("#mic").click();
    assert.equal(await page.evaluate(() => window.testVoice.lang), locale);
    await page.evaluate(() => {
      window.testVoice.onresult({
        results: [[{ transcript: "Synthetic speech event" }]],
      });
      window.testVoice.onend();
    });
    assert.equal(
      await page.locator("#q").inputValue(),
      "Synthetic speech event",
    );
    await page.locator("#q").fill("edited");
  }
  await page.locator("#lang").selectOption({ index: 0 });
  await page.locator("#mic").click();
  await page.evaluate(() => window.testVoice.onerror({ error: "not-allowed" }));
  await page.getByText(/permission denied/).waitFor();
  await page.locator("#mic").click();
  await page.keyboard.press("Escape");
  await page.evaluate(() =>
    window.testVoice.onresult({ results: [[{ transcript: "late event" }]] }),
  );
  assert.equal(await page.locator("#q").inputValue(), "edited");
  assert.equal(requests, 0);
  await context.close();
  console.log(
    "Synthetic voice controls passed. No audio captured or transcribed.",
  );
}
