import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
process.env.GEMINI_API_KEY = "";
const server = await preview({ preview: { host: "127.0.0.1" } });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(server.resolvedUrls.local[0]);
  assert.equal(
    (
      await (
        await page.request.get(server.resolvedUrls.local[0] + "api/tutor")
      ).json()
    ).enabled,
    false,
  );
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
  const profile = page.getByRole("radiogroup", { name: "Linux environment" });
  await profile.getByRole("radio", { name: "Linux" }).click();
  await page.locator("footer").filter({ hasText: "Generic Linux" }).waitFor();
  await type("cd demo");
  await page.getByText(/No such file/).waitFor();
  await profile.getByRole("radio", { name: "Ubuntu" }).click();
  await page.locator("footer").filter({ hasText: "demo" }).waitFor();
  await page.getByTitle("Close tab").last().click();
  const practice = page.getByRole("radio", { name: "Practice" });
  await practice.click();
  await page.locator(".task").waitFor();
  await practice.press("ArrowLeft");
  assert.ok(await page.getByRole("radio", { name: "Explain" }).isChecked());
  await click("Restart shell");
  await type("cd demo");
  await page.locator("footer").filter({ hasText: "demo" }).waitFor();
  await click("New terminal");
  await page.getByTitle("Close tab").last().click();
  await click("Toggle theme");
  await page.locator(".app.light").waitFor();
  await page.waitForFunction(
    () => !document.getAnimations().some((a) => a.animationName === "tear"),
  );
  assert.equal(
    await page
      .locator("header")
      .evaluate((el) => getComputedStyle(el).backgroundColor),
    "rgb(255, 249, 237)",
  );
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
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(
    await page
      .locator(".slider")
      .first()
      .evaluate((el) => getComputedStyle(el).transitionDuration),
    "0s",
  );
  await click("Toggle theme");
  await page.locator(".app.light").waitFor({ state: "detached" });
  for (const width of [1131, 851, 761, 430, 320, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.waitForFunction(() => document.body.scrollWidth <= innerWidth);
    assert.ok(
      await page
        .locator(".segments label")
        .evaluateAll((labels) =>
          labels.every((el) => el.scrollWidth <= el.clientWidth),
        ),
    );
  }
  const requests = [];
  await page.route("**/api/tutor", (route) => {
    if (route.request().method() === "GET")
      return route.fulfill({ json: { enabled: true, model: "test-model" } });
    requests.push(route.request().postDataJSON());
    return route.fulfill({ json: { answer: "Gemini test reply" } });
  });
  await page.reload();
  await page
    .getByText("Gemini", { exact: true })
    .waitFor({ state: "attached" });
  await page.locator(".xterm").waitFor();
  await type("cat private-file");
  await page.getByText(/No such file/).waitFor();
  const ask = async (question) => {
    await page.getByLabel("Tutor question").fill(question);
    await click("Send question");
  };
  await ask("Why did this fail?");
  await page.getByText("Gemini test reply").waitFor();
  assert.ok(!JSON.stringify(requests).includes("private-file"));
  assert.match(requests[0].context[0], /No such file/);
  await ask("What next?");
  await page.getByText("Gemini test reply").nth(1).waitFor();
  assert.ok(requests[1].history.includes("Student: Why did this fail?"));
  await ask("token=secret");
  await page.getByText(/Possible credential/).waitFor();
  assert.equal(requests.length, 2);
  assert.deepEqual(errors, []);
  console.log("Browser checks passed");
} finally {
  await browser.close();
  server.httpServer.close();
}
