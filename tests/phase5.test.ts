import test from "node:test";
import assert from "node:assert/strict";
import { Shell } from "../client/src/simulator/shell.ts";
import { incidents, prepare } from "../client/src/learning/incidents.ts";
import { restore, update, empty } from "../client/src/learning/engine.ts";

for (const item of incidents)
  test("repair " + item.title, () => {
    for (const profile of ["Ubuntu", "Linux"] as const) {
      const disk = prepare(item, profile);
      const s = new Shell(disk);
      assert.ok(!item.checks(disk).every(([, ok]) => ok));
      const inspect = s.run(item.inspect);
      assert.equal(inspect.status, 0, inspect.output);
      for (const line of item.solution.split("\n")) {
        const result = s.run(line);
        assert.equal(result.status, 0, result.output);
      }
      assert.ok(item.checks(disk).every(([, ok]) => ok));
      assert.ok(
        restore(
          JSON.stringify(update(empty(), { completed: item.id })),
          null,
        ).completed.includes(item.id),
      );
    }
  });
test("packages, conflicts, sockets, processes, journal and restarts share one disk", () => {
  const s = new Shell();
  for (const cmd of [
    "apt install nginx",
    "sudo apt install missing",
    "sudo apt remove coreutils",
    "sudo apt upgrade",
    "curl localhost",
  ])
    assert.ok(s.run(cmd).status, cmd);
  assert.equal(s.run("sudo apt install nginx apache2 -y").status, 0);
  assert.equal(s.run("systemctl is-active nginx").status, 3);
  assert.equal(s.run("sudo systemctl enable --now nginx.service").status, 0);
  assert.equal(s.run("systemctl is-enabled nginx").output, "enabled\n");
  const pid = s.disk.machine.unit("nginx").pid;
  assert.match(s.run("ss -ltnp").output, new RegExp(pid + "/nginx"));
  assert.match(s.run("curl -I http://127.0.0.1").output, /200 OK/);
  assert.ok(s.run("sudo systemctl start apache2").status);
  assert.match(
    s.run("journalctl -u apache2 -n 1").output,
    /Address already in use/,
  );
  assert.ok(s.run("kill " + pid).status);
  assert.equal(s.run("sudo kill -9 " + pid).status, 0);
  assert.ok(s.run("curl localhost").status);
  const restarted = new Shell(s.disk);
  assert.equal(restarted.run("sudo service nginx restart").status, 0);
  assert.notEqual(s.disk.machine.unit("nginx").pid, pid);
  assert.equal(restarted.run("sudo apt remove nginx").status, 0);
  assert.ok(restarted.run("systemctl status nginx").status);
  assert.doesNotMatch(restarted.run("ps aux").output, /nginx/);
  assert.ok(new Shell().run("which apache2").status);
});
test("virtual links and package removal affect consumers without touching real hosts", () => {
  const s = new Shell();
  assert.ok(s.run("ip link set eth0 down").status);
  s.run("sudo ip link set eth0 down");
  for (const c of [
    "ping repo.lab",
    "sudo apt update",
    "nslookup example.com",
    "wget https://example.com",
  ])
    assert.ok(s.run(c).status, c);
  assert.equal(s.run("ping -c 1 localhost").status, 0);
  assert.equal(s.run("ip route").output, "");
  assert.equal(
    s.run("sudo ip link set dev eth0 up && sudo apt update && sudo apt upgrade")
      .status,
    0,
  );
  assert.equal(s.run("apt list --upgradable").output, "Listing...\n");
  assert.ok(s.run("curl https://unlisted.invalid").status);
  assert.ok(s.run("curl file:///etc/hostname").status);
  assert.ok(s.run("curl http://example.com:2222").status);
  assert.equal(
    s.run("wget -O example https://example.com && cat example").output,
    "Saved example\nExample Domain\n",
  );
  s.run("sudo apt remove curl");
  assert.equal(s.run("curl example.com").status, 127);
  assert.ok(s.run("which curl").status);
  assert.equal(s.run("sudo apt install curl && curl example.com").status, 0);
});
test("scripts use virtual paths, arguments, loops, status and child scopes", () => {
  const s = new Shell();
  s.disk.write(
    s.path("run.sh"),
    '#!/bin/bash\nexport PROJECT="$1"\ncd /tmp\nfor i in a b; do\nif [ "$i" = a ]; then echo "$PROJECT"; else echo "$i"; fi\ndone\nexit 5\necho ignored',
  );
  assert.ok(s.run("./run.sh demo").status);
  const r = s.run("chmod +x run.sh && ./run.sh demo");
  assert.equal(r.status, 5);
  assert.equal(r.output, "demo\nb\n");
  assert.equal(s.cwd, "/home/student");
  assert.equal(s.env.PROJECT, undefined);
  assert.equal(s.run("source run.sh other").status, 5);
  assert.equal(s.cwd, "/tmp");
  assert.equal(s.env.PROJECT, "other");
  assert.equal(
    s.run("missing || echo recovered").output.includes("recovered"),
    true,
  );
  assert.equal(
    s.run("printf 'echo hi\\necho done\\n' > script && bash script").output,
    "hi\ndone\n",
  );
  assert.equal(
    s.run("if false; then echo wrong; else echo correct; fi").output,
    "correct\n",
  );
  assert.equal(s.run("echo 'one; two'").output, "one; two\n");
});
test("loop and recursion budgets fail closed", () => {
  const s = new Shell();
  assert.equal(
    s.run('i=0; while [ "$i" -lt 3 ]; do echo "$i"; i=$((i+1)); done').output,
    "0\n1\n2\n",
  );
  assert.ok(s.run("echo $((1/0))").status);
  assert.match(s.run("while true; do true; done").output, /limit/);
  s.disk.write(s.path("again"), "bash again");
  assert.match(s.run("bash again").output, /recursion/);
  assert.ok(s.run("if true; then echo bad").status);
  assert.equal(s.run("echo ready").output, "ready\n");
});
