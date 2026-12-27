import test from "node:test";
import assert from "node:assert/strict";
import { Shell, guide } from "../client/src/simulator/shell.ts";
const cases: Record<string, string> = {
  "aws s3 ls": "lab-assets",
  "docker ps": "nginx",
  "kubectl config current-context": "training-east",
  "git status --short": "app.ts",
  "terraform workspace show": "staging",
  "sudo whoami": "root",
  "apt list": "curl",
  "systemctl list-units": "UNIT",
  journalctl: "No entries",
  ps: "bash",
  top: "systemd",
  jobs: "",
  uptime: "processes",
  df: "vda1",
  lsblk: "vda",
  free: "Mem:",
  "which curl": "/usr/bin/curl",
  "whereis curl": "curl:",
  "ip addr": "eth0",
  "ping localhost": "0% packet loss",
  "nslookup repo.lab": "192.0.2.20",
  ss: "Proto",
  netstat: "Proto",
  "curl https://example.com": "Example Domain",
  "wget https://example.com": "Saved",
  "bash -c 'echo yes'": "yes",
  "sh -c 'echo yes'": "yes",
  "source .bashrc": "",
  "test -d /home": "",
  "[ -f welcome.txt ]": "",
  "exit 0": "",
  "printf hello": "hello",
  "service nginx status": "not found",
  "kill 999": "No such process",
  pwd: "/home/student",
  ls: "welcome.txt",
  "cd Documents": "",
  "mkdir lab": "",
  "rmdir Documents": "",
  "touch a": "",
  "cp welcome.txt backup": "",
  "mv welcome.txt backup": "",
  "rm welcome.txt": "",
  tree: "Documents",
  "cat welcome.txt": "Welcome",
  "echo hi": "hi",
  "head -n 1 welcome.txt": "Welcome",
  "tail -n 1 welcome.txt": "Try",
  "wc -l welcome.txt": "2 welcome.txt",
  "sort welcome.txt": "Try",
  "uniq welcome.txt": "Welcome",
  "grep ERROR /var/log/app.log": "Missing",
  'find . -name "*.txt"': "./welcome.txt",
  "chmod 600 welcome.txt": "",
  whoami: "student",
  id: "1000",
  users: "student",
  groups: "sudo",
  uname: "Linux",
  hostname: "linuxlab",
  date: "GMT",
  history: "history",
  clear: "",
  "man ls": "List files",
  help: "grep",
  env: "USER=student",
  "printenv USER": "student",
  "export A=b": "",
  "unset USER": "",
  "basename /etc/hostname": "hostname",
  "dirname /etc/hostname": "/etc",
  "rev /etc/hostname": "balxunil",
  "tac welcome.txt": "Try",
  "nl welcome.txt": "1\tWelcome",
  "tee test": "",
  true: "",
  false: "",
  "expr 3 + 4": "7",
  "realpath .": "/home/student",
  "stat welcome.txt": "644",
  du: "bytes",
  logname: "student",
  arch: "x86_64",
  hostid: "007f",
  'cut -d " " -f 2 welcome.txt': "to",
  "tr ab cd": "",
  "seq 2": "1\n2",
  "paste welcome.txt welcome.txt": "\tWelcome",
};
test("every listed command has a case", () =>
  assert.deepEqual(
    Object.keys(cases)
      .map((k) => k.split(" ")[0])
      .sort(),
    Object.keys(guide).sort(),
  ));
for (const [line, expected] of Object.entries(cases))
  test(line, () => {
    const result = new Shell().run(line);
    assert.equal(
      result.status,
      Number(["false", "kill 999", "service nginx status"].includes(line)),
      result.output,
    );
    assert.ok(result.output.includes(expected), result.output);
    if (line === "clear") assert.ok(result.clear);
  });
test("filesystem, pipelines, variables and restart", () => {
  const shell = new Shell();
  assert.equal(
    shell.run("mkdir -p work/app && cd work/app && touch test.txt && ls")
      .output,
    "test.txt\n",
  );
  shell.run('export TEST="one two"');
  shell.run('echo "$TEST" > test.txt; echo three >> test.txt');
  assert.equal(
    shell.run("cat < test.txt | grep one | tr oe OE | tee copy").output,
    "OnE twO\n",
  );
  assert.equal(shell.run("cat copy").output, "OnE twO\n");
  assert.deepEqual(shell.complete("cat te"), ["test.txt"]);
  assert.equal(
    new Shell(shell.disk).run("cat work/app/test.txt").output,
    "one two\nthree\n",
  );
  assert.equal(new Shell().run("ls work").status, 1);
});
test("errors and permissions", () => {
  const s = new Shell();
  for (const line of [
    "ls -Z",
    "rm /etc/hostname",
    "echo hacked > /etc/hostname",
    "cat /missing",
    "cd welcome.txt",
    'echo "',
    "ls |",
    "mkdir Documents",
    "chmod 000 /etc/hostname",
    "rm projects",
  ])
    assert.notEqual(s.run(line).status, 0, line);
  assert.equal(s.run("notacommand").status, 127);
  assert.equal(s.run("echo $?").output, "127\n");
  assert.equal(s.run("false || echo ok").output, "ok\n");
  assert.equal(s.run("chmod 000 welcome.txt && cat welcome.txt").status, 1);
});
test("copy, move, remove, quoted names and sorting", () => {
  const s = new Shell();
  s.run('mkdir "a b"; cp welcome.txt "a b/file"; mv "a b" lab');
  assert.match(s.run("cat lab/file").output, /Welcome/);
  s.run("rm -r lab");
  assert.equal(s.run("cat lab/file").status, 1);
  assert.equal(
    s.run("echo b > list; echo a >> list; echo b >> list; sort list | uniq")
      .output,
    "a\nb\n",
  );
});
