import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { tutor } from "../server/src/tutor.ts";
import { sensitive } from "../shared/privacy.ts";
import express from "express";

test("hosted route serves status and accepts only same-origin HTTPS browser questions", async (t) => {
  const app = express();
  app.use(
    "/api/tutor",
    tutor(
      { GEMINI_API_KEY: "dummy-secret" },
      async () =>
        Response.json({
          candidates: [{ content: { parts: [{ text: "Hosted reply" }] } }],
        }),
      true,
    ),
  );
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw Error();
  const host = "127.0.0.1:" + address.port;
  const endpoint = "http://" + host + "/api/tutor";
  assert.equal((await (await fetch(endpoint)).json()).enabled, true);
  const ask = (origin: string) =>
    fetch(endpoint, {
      method: "POST",
      headers: { origin, "Content-Type": "application/json" },
      body: JSON.stringify({ question: "Explain grep" }),
    });
  assert.equal((await ask("https://example.com")).status, 403);
  assert.equal((await ask("http://" + host)).status, 403);
  assert.deepEqual(await (await ask("https://" + host)).json(), {
    answer: "Hosted reply",
  });
});

test("blocks common credential formats", () => {
  for (const value of [
    "-----BEGIN PRIVATE KEY-----",
    "token=example",
    "Bearer sample",
    "https://user:pass@example.org",
    "AQ." + "x".repeat(30),
  ])
    assert.equal(sensitive(value), true);
  assert.equal(sensitive("How do I change my password?"), false);
});
test("local Gemini API validates requests, keeps keys private and handles provider failures", async (t) => {
  let status = 200,
    calls = 0;
  const key = "test-key-for-server";
  const mock: typeof fetch = async (url, init) => {
    calls++;
    assert.match(String(url), /gemini-3.1-flash-lite:generateContent$/);
    assert.equal(new Headers(init?.headers).get("x-goog-api-key"), key);
    assert.ok(!String(init?.body).includes(key));
    assert.ok(String(init?.body).includes("Permission denied"));
    return Response.json(
      {
        candidates: [
          {
            content: {
              parts: [{ thought: true, text: "hidden" }, { text: "Try ls -l" }],
            },
          },
        ],
      },
      { status },
    );
  };
  for (const enabled of [false, true]) {
    const server = tutor({ GEMINI_API_KEY: enabled ? key : "" }, mock).listen(
      0,
      "127.0.0.1",
    );
    t.after(() => server.close());
    await once(server, "listening");
    const address = server.address();
    if (typeof address !== "object" || !address) throw Error();
    const origin = "http://127.0.0.1:" + address.port;
    const post = (question: unknown, source = origin) =>
      fetch(origin, {
        method: "POST",
        headers: { origin: source, "Content-Type": "application/json" },
        body: JSON.stringify({ question, context: ["Permission denied"] }),
      });
    const config = await (await fetch(origin + "/status")).json();
    assert.deepEqual(config, {
      enabled,
      model: enabled ? "gemini-3.1-flash-lite" : null,
    });
    if (!enabled) {
      assert.equal((await post("hello")).status, 503);
      continue;
    }
    assert.equal((await post("hello", "https://example.com")).status, 403);
    assert.equal((await post(42)).status, 400);
    assert.equal((await post("token=test")).status, 422);
    assert.equal((await post(key)).status, 422);
    assert.equal(calls, 0);
    assert.deepEqual(await (await post("help")).json(), {
      answer: "Try ls -l",
    });
    status = 403;
    assert.equal((await post("help")).status, 424);
    status = 429;
    assert.equal((await post("help")).status, 429);
    status = 200;
    for (let i = 0; i < 7; i++) await post("more");
    assert.equal((await post("help")).status, 429);
    assert.equal(calls, 10);
  }
});
