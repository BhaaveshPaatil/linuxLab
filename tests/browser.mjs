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
    await page
      .locator(".xterm-helper-textarea:focus")
      .waitFor({ state: "attached" });
    await page.keyboard.type(s);
    await page.keyboard.press("Enter");
  };
  const click = (title) => page.getByTitle(title, { exact: true }).click();
  await page.locator(".xterm").waitFor();
  await page.getByText("Hi, I’m Aman.").waitFor();
  await page.locator(".welcome-avatar").evaluate((image) => image.decode());
  await type("mkdir demo");
  await page.locator(".answer .aman-byline").first().waitFor();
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
  await page.locator(".exercise").waitFor();
  await page.getByText("Focus terminal").click();
  await type("mkdir -p ~/ops/logs");
  assert.equal(await page.locator(".exercise .done").count(), 2);
  await type("touch ~/ops/logs/today.log");
  await page.getByText("Challenge completed").waitFor();
  await page.getByText("Next challenge").click();
  await page.getByText("Shift handover").waitFor();
  await page.getByText("Browse all").click();
  await page.getByText("Prepare a workspace").click();
  await page.getByRole("radio", { name: "Lessons" }).click();
  await page.getByText("Focus terminal").click();
  await type("whoami > ~/user.txt");
  await page.getByText("Lesson completed").waitFor();
  await page.getByRole("radio", { name: "Interview" }).click();
  await page.locator(".choice").first().click();
  await page.getByText("Review this answer").waitFor();
  await page.getByText("Next question").click();
  await page
    .locator(".choice")
    .filter({ hasText: /^[ABC]\/var\/log$/ })
    .click();
  await page.getByText("Correct", { exact: true }).waitFor();
  await click("Learning progress");
  await page.getByText("1 correct · 1 incorrect").waitFor();
  await page.getByText("3% of activities completed").waitFor();
  await click("Close");
  for (let i = 2; i < 16; i++) {
    await page.getByText("Next question").click();
    await page.locator(".choice").first().click();
  }
  await page.getByText("View results").click();
  await page.getByText("Interview complete").waitFor();
  await page.getByText("Start another round").click();
  await page.getByText("Question 1 / 16").waitFor();
  await practice.click();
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
    if (requests.at(-1).question.startsWith("Create a Linux incident"))
      return route.fulfill({
        json: {
          answer: JSON.stringify({
            project: "nova",
            report: "log",
            mode: "600",
          }),
        },
      });
    return route.fulfill({
      json: {
        answer:
          "Gemini test reply\n```bash\necho 'hello world'\n```\n```bash\nfor i in a b; do\n  echo \"$i\"\ndone\n```",
      },
    });
  });
  await page.reload();
  await click("Learning progress");
  await page.getByText("3% of activities completed").waitFor();
  await click("Close");
  await click("Settings");
  await page.getByText("Reset progress", { exact: true }).click();
  await page.getByText("Confirm").click();
  await click("Learning progress");
  await page.getByText("0% of activities completed").waitFor();
  await click("Close");
  await page.locator(".xterm").click();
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
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text) => (window.copied = text),
        readText: async () => window.copied,
      },
    }),
  );
  const copy = page.locator(".snippet button");
  assert.equal(await copy.count(), 2);
  await copy.nth(1).click();
  await page.getByText("Copied", { exact: true }).waitFor();
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    'for i in a b; do\n  echo "$i"\ndone',
  );
  await click("Paste command");
  await page.getByTitle("Close editor").waitFor();
  assert.equal(
    await page.locator("dialog textarea").inputValue(),
    await page.evaluate(() => window.copied),
  );
  await click("Close editor");
  await page.evaluate(() => navigator.clipboard.writeText("echo pastecheck\n"));
  await click("Paste command");
  await page
    .locator(".xterm-rows:visible")
    .getByText("echo pastecheck", { exact: false })
    .first()
    .waitFor();
  await page.keyboard.press("Control+c");
  assert.ok(!JSON.stringify(requests).includes("private-file"));
  assert.match(requests[0].context[0], /No such file/);
  await ask("What next?");
  await page.getByText("Gemini test reply").nth(1).waitFor();
  assert.ok(requests[1].history.includes("Student: Why did this fail?"));
  await ask("token=secret");
  await page.getByText(/Possible credential/).waitFor();
  assert.equal(requests.length, 2);
  await click("Script editor");
  await page.getByText("Save script", { exact: true }).click();
  await page.getByText(/Saved in this tab/).waitFor();
  await click("Close editor");
  await page.locator(".xterm").click();
  await type("bash ~/demo.sh > stages");
  await type("cat stages");
  await page
    .locator(".xterm-rows")
    .getByText("deploy", { exact: true })
    .waitFor();
  await page.getByRole("radio", { name: "Debug" }).click();
  await page.getByText("Port 80 already in use").click();
  await page.getByText("Focus terminal").click();
  await type("sudo systemctl stop apache2");
  await type("sudo systemctl start nginx");
  await page.getByText("Incident resolved").waitFor();
  await click("Learning progress");
  await page.getByText(/Debugging · 1 \/ 7 solved/).waitFor();
  await click("Close");
  await page.getByTitle("Close tab").last().click();
  await practice.click();
  await page.getByText("Browse all").click();
  await page.getByText("Generate bonus with Gemini").click();
  await page.getByText("Incident drill · nova").waitFor();
  assert.deepEqual(Object.keys(requests[2]), ["question"]);
  await page.getByText("Focus terminal").click();
  await type("mkdir -p ~/drills/nova");
  await type("grep ERROR /var/log/app.log > ~/drills/nova/log.txt");
  await type("chmod 600 ~/drills/nova/log.txt");
  await page
    .getByText("Challenge completed")
    .waitFor()
    .catch(async (e) => {
      console.log(
        await page.locator(".xterm-rows").innerText(),
        await page.locator(".exercise").innerText(),
      );
      throw e;
    });
  await page.getByRole("radio", { name: "Lessons" }).click();
  await page.getByText("Browse all").click();
  await page.getByLabel("Search lessons").fill("docker ps");
  await page.getByText("Running containers", { exact: true }).click();
  await page.getByText(/Offline sample data/).waitFor();
  await page.getByText("Focus terminal").click();
  await type("docker ps | grep nginx > ~/running-containers.txt");
  await page.getByText("Lesson completed", { exact: true }).waitFor();
  await page.getByText("Browse all").click();
  await page
    .locator(".library-row")
    .filter({ hasText: "Running containers" })
    .getByLabel("Completed")
    .waitFor();
  const scenarios = page.getByRole("radio", { name: "Scenarios" });
  await scenarios.click();
  await page.getByText("Wrong deployment user").click();
  await page.getByText("Terminal checklist").waitFor();
  await page.getByText("Focus terminal").click();
  await type("hostname");
  await page.getByText("Show hint").click();
  await page.getByText(/Check the effective account/).waitFor();
  await page.getByText("Focus terminal").click();
  await type("whoami");
  await type("whoami > ~/owner.txt");
  await page.getByText("Scenario solved").waitFor();
  await page.reload();
  await scenarios.click();
  await page
    .locator(".library-row")
    .filter({ hasText: "Wrong deployment user" })
    .getByLabel("Completed")
    .waitFor();
  await page.getByText("Wrong deployment user").click();
  await page.getByText("Review lesson").click();
  assert.ok((await page.locator(".walk-step").count()) >= 5);
  assert.deepEqual(errors, []);
  console.log("Browser checks passed");
} finally {
  await browser.close();
  server.httpServer.close();
}
