import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
const api = "https://account-test.invalid";
const server = await createServer({
  server: { host: "127.0.0.1" },
  define: {
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(api),
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(
      "sb_publishable_test",
    ),
  },
});
await server.listen();
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(15000);
  let row = null,
    otp = false;
  const user = {
    id: "00000000-0000-0000-0000-000000000001",
    email: "student@example.org",
    user_metadata: {},
  };
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route(api + "/**", async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname;
    const reply = (json) => route.fulfill({ json });
    if (path === "/auth/v1/otp") {
      otp = req.postDataJSON().email === user.email;
      return reply({});
    }
    if (path === "/auth/v1/user") {
      if (req.method() === "PUT") user.user_metadata = req.postDataJSON().data;
      return reply(user);
    }
    if (path === "/auth/v1/logout") return reply({});
    if (path === "/rest/v1/linuxlab_progress") {
      if (req.method() === "GET") return reply(row ? [row] : []);
      row = { ...row, ...req.postDataJSON() };
      return reply({ revision: row.revision });
    }
    errors.push(path);
    return route.abort();
  });
  await page.goto(server.resolvedUrls.local[0]);
  const open = () => page.getByTitle("Account and sync").click();
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.locator(".xterm").waitFor();
  await open();
  await page.getByLabel("Email address").fill(user.email);
  await click("Email sign-in link");
  await page.getByText(/Check your inbox/).waitFor();
  assert.ok(otp);
  await page.evaluate((user) => {
    localStorage.setItem(
      "linuxlab.auth",
      JSON.stringify({
        user,
        access_token: "fake",
        refresh_token: "fake",
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        token_type: "bearer",
      }),
    );
    localStorage.setItem(
      "linuxlab.learning.v1",
      JSON.stringify({ commands: ["ls"] }),
    );
  }, user);
  await page.reload();
  await open();
  await page.getByText("Synced", { exact: true }).waitFor();
  await page.getByLabel("Display name").fill("Learner");
  await click("Save profile");
  await page.getByText("Profile saved.").waitFor();
  assert.equal(user.user_metadata.display_name, "Learner");
  await page.getByText("Import guest achievements", { exact: true }).click();
  await click("Import achievements");
  await page.getByText("Synced", { exact: true }).waitFor();
  assert.deepEqual(row.stats.commands, ["ls"]);
  assert.equal(row.user_id, user.id);
  row.stats.commands.push("pwd");
  row.revision = "remote-change";
  await click("Sync now");
  await page.waitForFunction(() =>
    document
      .querySelector('button[title="Learning progress"]')
      .textContent.trim()
      .startsWith("2 /"),
  );
  await click("Sign out");
  await page.getByLabel("Email address").waitFor();
  assert.deepEqual(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("linuxlab.learning.v1")).commands,
    ),
    ["ls"],
  );
  assert.deepEqual(errors, []);
  console.log(
    "Account controls, profile, guest import, cloud read/write and sign-out passed with a mock Supabase API.",
  );
} finally {
  await browser.close();
  await server.close();
}
