import { binaries, fail, repository } from "./machine.ts";
import type { Shell } from "./shell.ts";

export const systemGuide = {
  sudo: "Run one supported administrative action as virtual root. Try sudo apt update.",
  apt: "List virtual packages with apt list --installed. Use sudo apt update, upgrade, install or remove. Start installed servers with systemctl.",
  systemctl:
    "Inspect units with systemctl list-units. Use status, is-active, is-enabled, start, stop, restart, enable or disable with a unit name. Mutations need sudo.",
  service: "Use service nginx status or sudo service nginx restart.",
  journalctl: "Read the machine journal. Try journalctl -u nginx -n 5.",
  ps: "List simulated processes, PIDs and CPU usage. Try ps aux.",
  top: "Show a snapshot sorted by CPU consumption.",
  kill: "Terminate a simulated process by PID. Other users’ processes require sudo.",
  jobs: "Show background shell jobs. This shell runs foreground tasks only.",
  uptime: "Show virtual machine uptime and current process count.",
  df: "Show virtual disk capacity. Try df -h.",
  lsblk: "List simulated block devices and mount points.",
  free: "Show simulated memory capacity and usage. Try free -m.",
  which: "Look up a supported program on the simulated system.",
  whereis: "Show a simulated executable location by program name.",
};
export function system(
  s: Shell,
  c: string,
  args: string[],
  admin: boolean,
  known: Record<string, string>,
) {
  const m = s.disk.machine;
  const root = () => {
    if (!admin) fail("Permission denied. Try sudo " + c);
  };
  const usage = (valid: boolean) => {
    if (!valid) fail("Invalid arguments. Try man " + c);
  };
  const [a, b] = args;
  if (c === "apt") {
    const yes = args.includes("-y");
    const [action, ...names] = args.filter((x) => x !== "-y");
    if (yes && !["install", "remove", "upgrade"].includes(action))
      fail("Unsupported option -y");
    if (action === "list") {
      usage(
        names.length === 0 ||
          (names.length === 1 &&
            ["--installed", "--upgradable"].includes(names[0])),
      );
      let output = "Listing...\n";
      for (const [pkg, v] of repository) {
        const current = m.installed.get(pkg);
        if (
          (names[0] && !current) ||
          (names[0] === "--upgradable" && (!m.refreshed || current === v))
        )
          continue;
        output +=
          pkg +
          "/lab " +
          (current || v) +
          (current ? " [installed]" : "") +
          (current && current !== v && m.refreshed
            ? " [upgradable to " + v + "]"
            : "") +
          "\n";
      }
      return output;
    }
    usage(["update", "upgrade", "install", "remove"].includes(action));
    root();
    if (action !== "remove" && !m.online)
      fail("Cannot reach repo.lab. Check eth0");
    if (action === "update") {
      usage(!names.length);
      m.refreshed = true;
      m.log("apt", "Updated indexes");
      return "Fetched lab index. Reading package lists... Done\n";
    }
    if (action === "upgrade") {
      usage(!names.length);
      if (!m.refreshed)
        fail("Refresh the package index with sudo apt update first");
      const changed = [...m.installed].filter(
        ([k, v]) => repository.get(k) !== v,
      );
      for (const [k] of changed) m.install(k);
      m.log("apt", changed.length + " upgraded");
      return changed.length + " upgraded\n";
    }
    usage(names.length > 0);
    for (const name of names) {
      if (!repository.has(name)) fail("Unable to locate package " + name);
      if (
        action === "remove" &&
        (!m.installed.has(name) || name === "coreutils")
      )
        fail("Cannot remove " + name);
    }
    return [...new Set(names)]
      .map((name) => {
        if (action === "install") m.install(name);
        else m.remove(name);
        const message =
          (action === "install" ? "Installed " : "Removed ") + name;
        m.log("apt", message);
        return message + "\n";
      })
      .join("");
  }
  if (c === "systemctl" || c === "service") {
    if (c === "systemctl" && (!a || a === "list-units")) {
      usage(args.length <= 1 || (args.length === 2 && b === "--type=service"));
      return (
        "UNIT                   ACTIVE\n" +
        [...m.units]
          .map(
            ([k, u]) =>
              k +
              ".service " +
              (u.pid ? "active" : u.failed ? "failed" : "inactive") +
              "\n",
          )
          .join("")
      );
    }
    const now = args.includes("--now");
    const parts = args.filter((x) => x !== "--now");
    const [act, raw] = c === "service" ? parts.reverse() : parts;
    usage(
      parts.length === 2 &&
        (!now || (c === "systemctl" && ["enable", "disable"].includes(act))),
    );
    const name = raw.replace(/\.service$/, "");
    const unit = m.unit(name);
    const state = unit.pid ? "active" : unit.failed ? "failed" : "inactive";
    const enabled = unit.enabled ? "enabled" : "disabled";
    if (act === "status" || act === "is-active") {
      if (!unit.pid) s.status = 3;
      return act === "status"
        ? name +
            ".service - " +
            enabled +
            "\nActive: " +
            state +
            (unit.pid ? " (running)\nMain PID: " + unit.pid : "") +
            "\n"
        : state + "\n";
    }
    if (act === "is-enabled") {
      s.status = Number(!unit.enabled);
      return enabled + "\n";
    }
    usage(["start", "stop", "restart", "enable", "disable"].includes(act));
    root();
    if (act === "enable" || act === "disable") unit.enabled = act === "enable";
    if (act === "stop" || act === "restart" || (now && act === "disable"))
      m.stop(name);
    if (act === "start" || act === "restart" || (now && act === "enable"))
      m.start(name);
    return "";
  }
  if (c === "journalctl") {
    let name = "",
      n = 300;
    for (let i = 0; i < args.length; i++) {
      if (args[i] === "-u" && args[i + 1])
        name = args[++i].replace(/\.service$/, "");
      else if (args[i] === "-n" && /^\d+$/.test(args[i + 1]))
        n = Number(args[++i]);
      else fail("Use journalctl [-u UNIT] [-n COUNT]");
    }
    return n
      ? m.logs
          .filter((l) => !name || l.name === name)
          .slice(-n)
          .map((l) => l.name + ": " + l.message + "\n")
          .join("") || "-- No entries --\n"
      : "";
  }
  if (c === "ps" || c === "top") {
    usage(
      !args.length ||
        (c === "ps"
          ? ["aux", "-ef", "-e", "-aux"].includes(a) && args.length === 1
          : args.join(" ") === "-b -n 1"),
    );
    const entries = [...m.processes];
    if (c === "top") entries.sort((x, y) => y[1].cpu - x[1].cpu);
    return (
      "USER       PID   %CPU   MiB  COMMAND\n" +
      entries
        .map(
          ([pid, p]) =>
            p.user.padEnd(11) +
            String(pid).padEnd(6) +
            String(p.cpu).padEnd(7) +
            String(p.memory).padEnd(5) +
            p.name +
            "\n",
        )
        .join("")
    );
  }
  if (c === "kill") {
    usage(
      args.length === 1 ||
        (args.length === 2 && ["-9", "-15", "-TERM", "-KILL"].includes(a)),
    );
    const pid = args.at(-1)!;
    usage(/^\d+$/.test(pid));
    m.kill(Number(pid), admin);
    return "";
  }
  if (c === "which" || c === "whereis") {
    usage(args.length === 1);
    const pkg = binaries.get(a);
    const found = pkg ? m.installed.has(pkg) : Object.hasOwn(known, a);
    if (!found && c === "which") s.status = 1;
    return (
      (c === "whereis" ? a + ": " : "") +
      (found ? "/usr/bin/" + a + "\n" : c === "whereis" ? "\n" : "")
    );
  }
  if (c === "df") {
    usage(!args.length || (args.length === 1 && a === "-h"));
    const used = s.disk.usedBytes();
    const fmt = (bytes: number) =>
      a ? (bytes / 1048576).toFixed(2) + "M" : String(Math.ceil(bytes / 1024));
    return (
      "Filesystem  " +
      (a ? "Size" : "1K-blocks") +
      "  Used  Avail  Use% Mounted on\n/dev/vda1  " +
      fmt(s.disk.capacity) +
      "  " +
      fmt(used) +
      "  " +
      fmt(s.disk.capacity - used) +
      "  " +
      Math.ceil((100 * used) / s.disk.capacity) +
      "%  /\n"
    );
  }
  if (c === "free") {
    usage(!args.length || (args.length === 1 && ["-m", "-h"].includes(a)));
    const used =
      128 + [...m.processes.values()].reduce((sum, p) => sum + p.memory, 0);
    return (
      "       total  used  free\nMem:   " +
      [2048, used, 2048 - used]
        .map((v) => (a === "-h" ? v + "Mi" : v * (a ? 1 : 1024)))
        .join("  ") +
      "\n"
    );
  }
  usage(!args.length);
  if (c === "lsblk")
    return "NAME   SIZE TYPE MOUNTPOINT\nvda      8M disk\n└─vda1   8M part /\n";
  if (c === "uptime")
    return (
      "up " +
      Math.floor((Date.now() - m.started) / 1000) +
      " seconds, 1 user, " +
      m.processes.size +
      " processes\n"
    );
  if (c === "jobs") return "";
  fail("Unknown system command");
}
