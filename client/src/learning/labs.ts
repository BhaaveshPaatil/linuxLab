import { Disk, home, type Profile } from "../simulator/filesystem.ts";
import { Shell } from "../simulator/shell.ts";
import cases from "./scenarios.json" with { type: "json" };
export type Lab = (typeof cases)[number];
type Attempt = {
  lab: Lab;
  inspected: boolean;
  attempts: number;
  failed: boolean;
  guarded: boolean;
};
const attempts = new WeakMap<Disk, Attempt>();
export function startLab(lab: Lab, profile: Profile) {
  const d = new Disk(profile);
  const setup = new Shell(d);
  const seeds: Record<string, string[]> = {
    permissions: ["echo private > ~/notes", "chmod 644 ~/notes"],
    ssh: [
      "mkdir -p ~/.ssh",
      "echo dummy > ~/.ssh/demo.pem",
      "chmod 644 ~/.ssh/demo.pem",
    ],
    devops: [
      "mkdir -p ~/projects/staging",
      "echo release-v2 > ~/projects/staging/version",
    ],
    services: [
      "sudo apt install apache2",
      "sudo apt install nginx",
      "sudo systemctl start apache2",
    ],
  };
  for (const cmd of seeds[lab.guide] ?? [])
    if (setup.run(cmd).status) throw Error("Lab setup failed: " + lab.id);
  attempts.set(d, {
    lab,
    inspected: false,
    attempts: 0,
    failed: false,
    guarded: false,
  });
  return d;
}
export function attemptFor(d: Disk) {
  return attempts.get(d);
}
export function observeLab(shell: Shell) {
  const a = attemptFor(shell.disk);
  if (!a) return;
  shell.onCommand = (command, args, output) => {
    const q = a.lab;
    if (q.guide === "packages") {
      a.inspected = shell.disk.machine.refreshed;
      return;
    }
    if (q.guide === "shell") {
      if (
        (command === "test" || command === "[") &&
        args[0] === "-f" &&
        args[1] === "/etc/hostname"
      )
        a.inspected = true;
      return;
    }
    if (!q.commands.includes(command) || !output.includes(q.match)) return;
    if (["permissions", "ssh"].includes(q.guide) && !output.includes("-r"))
      return;
    if (
      q.guide === "admin" &&
      !output.split("\n").some((l) => l.startsWith("ID="))
    )
      return;
    if (q.guide === "review" && output.trim() !== "1\n2\n3\n4\n5") return;
    a.inspected = true;
  };
}
export function goalMet(shell: Shell, a: Attempt) {
  const d = shell.disk,
    q = a.lab;
  const node = (name: string) => d.nodes.get(home + "/" + name);
  switch (q.guide) {
    case "paths":
      return shell.cwd === home + "/projects";
    case "permissions":
      return (
        node("notes")?.mode === "600" && node("notes")?.data === "private\n"
      );
    case "ssh":
      return (
        node(".ssh/demo.pem")?.mode === "400" &&
        node(".ssh/demo.pem")?.data === "dummy\n"
      );
    case "packages":
      return d.machine.installed.has("nginx") && d.machine.refreshed;
    case "services":
      return (
        d.machine.installed.has("apache2") &&
        !d.machine.units.get("apache2")?.pid &&
        !!d.machine.units.get("nginx")?.pid
      );
    case "debug":
      if (node(q.file)?.mode !== "640") return false;
      break;
    case "shell":
      if (!a.guarded) return false;
      break;
  }
  const expected =
    q.expected === "@distro"
      ? d.profile === "Linux"
        ? "ID=linux"
        : "ID=ubuntu"
      : q.expected;
  const file = node(q.file);
  return !!file && !file.dir && file.data.replace(/\n$/, "") === expected;
}
export function gradeLab(shell: Shell) {
  const a = attemptFor(shell.disk);
  if (!a) return;
  a.attempts++;
  a.failed = shell.status !== 0;
  if (
    a.lab.guide === "shell" &&
    a.inspected &&
    shell.successful.includes("test") &&
    shell.successful.includes("echo") &&
    /&&|\bthen\b/.test(shell.history.at(-1) ?? "")
  )
    a.guarded = true;
  if (!a.failed && a.inspected && goalMet(shell, a)) return a.lab.id;
}
