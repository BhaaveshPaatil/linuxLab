import { companion } from "../server/src/ssh/companion.ts";
import ssh2 from "ssh2";
import { chromium } from "playwright-core";
import { fixture } from "./sshFixture.ts";
import assert from "node:assert/strict";

const test = await fixture();
const a = await companion(),
  b = await companion();
const browser = await chromium.launch({ channel: "chrome" });
const original = ssh2.Client.prototype.connect;
try {
  // No external SSH. Only the disposable local fixture receives test traffic.
  ssh2.Client.prototype.connect = function (options) {
    assert.equal(options.host, "8.8.8.8");
    assert.equal(options.port, 22);
    return original.call(this, {
      ...options,
      host: "127.0.0.1",
      port: Number(test.env.SSH_PORT),
    });
  };
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const outside = [],
    errors = [];
  page.on("request", (r) => {
    if (new URL(r.url()).origin !== a.origin) outside.push(r.url());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(a.origin + "/?ssh");
  async function pair(token, host) {
    await page.getByLabel("Local pairing code").fill(token);
    await page
      .getByLabel("SSH command")
      .fill('ssh -i "demo.pem" student@' + host);
    await page
      .getByLabel("Trusted server fingerprint")
      .fill(test.env.SSH_HOST_KEY_SHA256);
    await page.getByText("Review destination").click();
  }
  await pair(b.token, "8.8.8.8");
  await page.getByText("Access denied").waitFor();
  await pair(a.token, "169.254.169.254");
  await page.getByText(/Destination unavailable/).waitFor();
  assert.equal(test.connections(), 0);
  await pair(a.token, "8.8.8.8");
  await page.getByText(/student@8.8.8.8:22/).waitFor();
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "demo.pem",
      mimeType: "application/octet-stream",
      buffer: Buffer.from(test.privateKey),
    });
  await page.getByText("Connect to live server").click();
  await page.locator(".xterm-rows").getByText("Test shell ready").waitFor();
  assert.equal(a.sockets.clients.size, 1);
  assert.equal(b.sockets.clients.size, 0);
  assert.deepEqual(
    await page.evaluate(() => [localStorage.length, sessionStorage.length]),
    [0, 0],
  );
  await page.close();
  for (let i = 0; i < 40 && a.sockets.clients.size; i++)
    await new Promise((r) => setTimeout(r, 50));
  assert.equal(a.sockets.clients.size, 0);
  assert.deepEqual(errors, []);
  assert.deepEqual(outside, []);
  console.log(
    "Companion isolation, destination policy, local-only requests and terminal teardown passed",
  );
} finally {
  ssh2.Client.prototype.connect = original;
  await browser.close();
  a.close();
  b.close();
  test.close();
}
