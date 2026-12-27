import test from "node:test";
import assert from "node:assert/strict";
import { publicDestination } from "../server/src/ssh/public.ts";
const fp = "SHA256:" + "A".repeat(43);
test("Public SSH checks all answers and pins one IPv4 address", async () => {
  const command = 'ssh -i "demo.pem" student@host.example.com';
  let calls = 0;
  const result = await publicDestination(command, fp, async () => {
    calls++;
    return ["8.8.8.8"];
  });
  assert.equal(calls, 1);
  assert.equal(result.address, "8.8.8.8");
  assert.equal(result.host, "host.example.com");
  for (const ip of [
    "127.0.0.1",
    "10.3.4.5",
    "169.254.169.254",
    "100.100.100.200",
    "192.168.1.1",
    "172.16.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "168.63.129.16",
    "::1",
    "::ffff:127.0.0.1",
  ]) {
    await assert.rejects(
      publicDestination(command, fp, async () => ["8.8.8.8", ip]),
    );
  }
  for (const cmd of [
    "ssh root@host.example",
    "ssh -p 443 user@host.example",
    "ssh user@localhost",
    "ssh user@2130706433",
    "ssh student@127.1",
  ]) {
    await assert.rejects(publicDestination(cmd, fp, async () => ["8.8.8.8"]));
  }
  await publicDestination(command, "", async () => ["8.8.8.8"]);
  await assert.rejects(
    publicDestination(command, "invalid", async () => ["8.8.8.8"]),
  );
});
