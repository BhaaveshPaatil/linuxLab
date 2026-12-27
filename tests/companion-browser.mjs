import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { companion } from "../server/src/ssh/companion.ts";
import ssh2 from "ssh2";
import { chromium } from "playwright-core";
import { fixture } from "./sshFixture.ts";
import assert from "node:assert/strict";

const test = await fixture();
const other = await fixture();
let active = test;
const dir = mkdtempSync(join(tmpdir(), "linuxlab-test-"));
const a = await companion(dir),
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
      port: Number(active.env.SSH_PORT),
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
  async function pair(token, host, expected = "") {
    await page.getByLabel("Local pairing code").fill(token);
    await page
      .getByLabel("SSH command")
      .fill('ssh -i "demo.pem" student@' + host);
    await page.getByLabel("Trusted server fingerprint").fill(expected);
    await page.getByText("Review destination").click();
  }
  await pair(b.token, "8.8.8.8");
  await page.getByText("Access denied").waitFor();
  await pair(a.token, "169.254.169.254");
  await page.getByText(/Destination unavailable/).waitFor();
  assert.equal(test.connections(), 0);
  await pair(a.token, "8.8.8.8");
  await page.getByText(/First connection/).waitFor();
  await page.getByText("Cancel", { exact: true }).click();
  assert.deepEqual(readdirSync(dir), []);
  await pair(a.token, "8.8.8.8", other.env.SSH_HOST_KEY_SHA256);
  await page.getByText(/Manual fingerprint mismatch/).waitFor();
  await pair(a.token, "8.8.8.8", test.env.SSH_HOST_KEY_SHA256);
  await page.getByText(/Matches your manual fingerprint/).waitFor();
  await page.getByText("Cancel", { exact: true }).click();
  await pair(a.token, "8.8.8.8");
  await page.getByText(/student@8.8.8.8:22/).waitFor();
  async function selectKey() {
    await page.locator("input[type=file]").setInputFiles({
      name: "demo.pem",
      mimeType: "application/octet-stream",
      buffer: Buffer.from(test.privateKey),
    });
  }
  await selectKey();
  active = other;
  await page.getByText("Trust & Connect").click();
  await page.getByText(/Host fingerprint mismatch/).waitFor();
  assert.deepEqual(readdirSync(dir), []);
  active = test;
  await pair(a.token, "8.8.8.8");
  await selectKey();
  await page.getByText("Trust & Connect").click();
  await page.locator(".xterm-rows").getByText("Test shell ready").waitFor();
  assert.equal(a.sockets.clients.size, 1);
  assert.equal(b.sockets.clients.size, 0);
  assert.deepEqual(
    await page.evaluate(() => [localStorage.length, sessionStorage.length]),
    [0, 0],
  );
  const files = readdirSync(dir);
  assert.equal(files.length, 1);
  assert.equal(
    readFileSync(join(dir, files[0]), "utf8"),
    test.env.SSH_HOST_KEY_SHA256,
  );
  await page.getByText("Disconnect", { exact: true }).click();
  await pair(a.token, "8.8.8.8");
  await page.getByText(/Matches the saved fingerprint/).waitFor();
  await page.getByText("Cancel", { exact: true }).click();
  active = other;
  await pair(a.token, "8.8.8.8", other.env.SSH_HOST_KEY_SHA256);
  await page.getByText(/Server fingerprint changed/).waitFor();
  assert.equal(await page.locator("input[type=file]").count(), 0);
  assert.equal(
    readFileSync(join(dir, files[0]), "utf8"),
    test.env.SSH_HOST_KEY_SHA256,
  );
  active = test;
  await pair(a.token, "8.8.8.8");
  await selectKey();
  await page.getByText("Connect to live server").click();
  await page.locator(".xterm-rows").getByText("Test shell ready").waitFor();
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
  other.close();
  rmSync(dir, { recursive: true });
}
