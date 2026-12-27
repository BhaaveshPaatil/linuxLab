import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { WebSocket } from "ws";
import { fixture } from "./sshFixture.ts";
import { attachGateway, configuration } from "../server/src/ssh/gateway.ts";
import { destination } from "../shared/destination.ts";

test("EC2 command parsing only accepts destination syntax", () => {
  assert.deepEqual(
    destination(
      'ssh -i "C:\\My Keys\\demo.pem" -p 2222 ubuntu@ec2.example.com',
    ),
    {
      host: "ec2.example.com",
      username: "ubuntu",
      port: 2222,
      key: "demo.pem",
    },
  );
  assert.equal(destination("ssh ec2-user@server").port, 22);
  for (const cmd of [
    "ssh -p 70000 user@host",
    "ssh user@host echo hello",
    'ssh -i "x user@host',
    "ssh -o option user@host",
    "ssh user@host;ls",
  ])
    assert.throws(() => destination(cmd));
});

test(
  "gateway authenticates and isolates disposable local SSH sessions",
  { timeout: 15000 },
  async (t) => {
    const f = await fixture();
    const server = createServer();
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const a = server.address();
    if (!a || typeof a === "string") throw Error();
    const origin = "http://127.0.0.1:" + a.port,
      url = origin.replace("http", "ws") + "/api/ssh";
    const env = { ...f.env, SSH_ORIGIN: origin };
    assert.equal(configuration(env, true), null);
    assert.equal(configuration({ ...env, SSH_HOST_KEY_SHA256: "" }), null);
    assert.equal(
      configuration({ ...env, SSH_ORIGIN: "https://lab.example.com" }, true),
      null,
    );
    const config = configuration(env)!;
    const shortcut = {
      ...env,
      SSH_HOST: "",
      SSH_USERNAME: "",
      SSH_PORT: "22",
      SSH_COMMAND: 'ssh -i "key.pem" -p ' + config.port + " student@127.0.0.1",
    };
    assert.deepEqual(configuration(shortcut), config);
    assert.equal(
      configuration({ ...shortcut, SSH_HOST: "another.example" }),
      null,
    );
    const wss = attachGateway(server, config, 800);
    t.after(() => {
      for (const ws of wss.clients) ws.terminate();
      server.close();
      f.close();
    });
    const wrongOrigin = new WebSocket(url, {
      origin: "https://wrong.example.com",
    });
    await once(wrongOrigin, "error");
    async function open() {
      const ws = new WebSocket(url, { origin });
      const queue: string[] = [];
      let notify: ((data: string) => void) | undefined;
      ws.on("message", (raw) => {
        const data = raw.toString();
        if (notify) {
          const cb = notify;
          notify = undefined;
          cb(data);
        } else queue.push(data);
      });
      const read = () =>
        queue.length
          ? Promise.resolve(queue.shift()!)
          : new Promise<string>((resolve) => {
              notify = resolve;
            });
      const send = (data: object) => ws.send(JSON.stringify(data));
      const json = async () => JSON.parse(await read());
      assert.equal((await json()).type, "locked");
      return { ws, read, send, json };
    }
    const bad = await open();
    bad.send({ type: "unlock", token: "incorrect" });
    assert.equal((await bad.json()).reason, "Access denied");
    async function connect(host = config.host) {
      const client = await open();
      client.send({ type: "unlock", token: config.token });
      const target = await client.json();
      assert.equal(target.type, "target");
      assert.ok(!target.token);
      client.send({
        type: "connect",
        host,
        port: config.port,
        username: config.username,
        privateKey: f.privateKey,
        passphrase: "",
      });
      return client;
    }
    const other = await connect("wrong.example.com");
    assert.match((await other.json()).reason, /unauthorized/);
    assert.equal(f.connections(), 0);
    config.fingerprint = "SHA256:" + "A".repeat(43);
    const changed = await connect();
    assert.match((await changed.json()).reason, /fingerprint/);
    config.fingerprint = env.SSH_HOST_KEY_SHA256;
    async function ready() {
      const client = await connect();
      assert.deepEqual(await client.json(), { type: "ready" });
      client.send({ type: "resize", cols: 90, rows: 28 });
      client.send({ type: "attached" });
      assert.match(await client.read(), /Test shell ready/);
      return client;
    }
    const first = await ready(),
      second = await ready();
    first.send({ type: "input", data: "session-one" });
    assert.equal(await first.read(), "session-one");
    second.send({ type: "input", data: "session-two" });
    assert.equal(await second.read(), "session-two");
    first.send({ type: "disconnect" });
    assert.equal((await first.json()).reason, "Disconnected");
    assert.match((await second.json()).reason, /inactivity/);
  },
);
