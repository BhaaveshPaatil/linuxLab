import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1" } });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(server.resolvedUrls.local[0]);
  const type = async (s) => {
    await page.keyboard.type(s);
    await page.keyboard.press("Enter");
  };
  const click = (title) => page.getByTitle(title, { exact: true }).click();
  await page.locator(".xterm").waitFor();
  await type("mkdir demo");
  await page.keyboard.type("cd dem");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await page
    .locator("footer")
    .getByText(/demo/)
    .or(page.locator("footer").filter({ hasText: "demo" }))
    .first()
    .waitFor();
  await type("touch example");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await page.locator("code").nth(3).waitFor();
  await click("Restart shell");
  await type("cd demo");
  await page.locator("footer").filter({ hasText: "demo" }).waitFor();
  await click("New terminal");
  await page.getByTitle("Close tab").last().click();
  await click("Toggle theme");
  await click("Toggle tutor");
  await click("Toggle tutor");
  await click("New conversation");
  await page.getByText("How do pipes work?").click();
  await page.getByText(/A pipe sends/).waitFor();
  await click("Settings");
  await page.getByText("Factory reset this tab").click();
  await page.getByText("Confirm").click();
  await type("cd demo");
  await page.getByText(/No such file/).waitFor();
  await page.setViewportSize({ width: 390, height: 800 });
  await page.waitForFunction(() => document.body.scrollWidth <= innerWidth);
  assert.deepEqual(errors, []);
  console.log("Browser checks passed");
} finally {
  await browser.close();
  server.httpServer.close();
}
