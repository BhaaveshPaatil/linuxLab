import { preview } from "vite";
import { chromium } from "playwright-core";
import { fixture } from "./sshFixture.ts";
import { createServer } from "node:net";
import { once } from "node:events";
import assert from "node:assert/strict";
const test = await fixture();
const reservation = createServer();
reservation.listen(0, "127.0.0.1");
await once(reservation, "listening");
const port = reservation.address().port;
reservation.close();
await once(reservation, "close");
const origin = "http://127.0.0.1:" + port;
Object.assign(process.env, test.env, {
  SSH_ORIGIN: origin,
  SSH_COMMAND: "",
  GEMINI_API_KEY: "",
});
const server = await preview({
  preview: { host: "127.0.0.1", port, strictPort: true },
});
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(6500);
  const errors = [],
    requests = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => requests.push(r.url()));
  await page.goto(origin + "/?ssh");
  await page.getByLabel("Gateway access token").fill(test.env.SSH_ACCESS_TOKEN);
  await page.getByText("Unlock server").click();
  await page
    .getByLabel("EC2 SSH command", { exact: false })
    .fill('ssh -i "demo.pem" -p ' + test.env.SSH_PORT + " student@127.0.0.1");
  await page.locator("input[type=file]").setInputFiles({
    name: "demo.pem",
    mimeType: "application/octet-stream",
    buffer: Buffer.from(test.privateKey),
  });
  await page.getByText("Connect to live server").click();
  await page.getByText("LIVE SERVER", { exact: true }).waitFor();
  await page.locator(".xterm-rows").getByText("Test shell ready").waitFor();
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: { readText: async () => "hello\n" },
    }),
  );
  page.once("dialog", (d) => d.dismiss());
  await page.getByText("Paste", { exact: true }).click();
  page.once("dialog", (d) => d.accept());
  await page.getByText("Paste", { exact: true }).click();
  await page
    .locator(".xterm-rows")
    .getByText("hello", { exact: true })
    .waitFor();
  await page.getByText("Disconnect", { exact: true }).click();
  await page.getByText("Unlock server").waitFor();
  assert.equal(await page.locator(".xterm").count(), 0);
  assert.deepEqual(
    await page.evaluate(() => [localStorage.length, sessionStorage.length]),
    [0, 0],
  );
  assert.ok(!requests.some((url) => url.includes("/api/tutor")));
  assert.deepEqual(errors, []);
  console.log("Live terminal browser test passed");
} finally {
  await browser.close();
  server.httpServer.close();
  test.close();
}
