import type { Shell } from "./shell.ts";
import { fail } from "./machine.ts";

export const networkGuide = {
  ip: "Show addresses with ip addr or routes with ip route. Change virtual connectivity with sudo ip link set eth0 up or down.",
  ping: "Probe a virtual host, for example ping -c 2 repo.lab. The default sends four packets.",
  nslookup:
    "Query simulated DNS for localhost, linuxlab, repo.lab or example.com.",
  ss: "Show listening services and ports. Try ss -ltnp.",
  netstat: "List simulated listeners. Try netstat -tulnp.",
  curl: "Read a simulated URL. Try curl http://localhost after starting nginx, or curl -I https://example.com.",
  wget: "Save a simulated response to the virtual disk. Try wget -O page.html https://example.com.",
};
const hosts = new Map([
  ["localhost", "127.0.0.1"],
  ["linuxlab", "192.0.2.10"],
  ["repo.lab", "192.0.2.20"],
  ["example.com", "192.0.2.30"],
]);
export function network(
  shell: Shell,
  c: string,
  args: string[],
  admin: boolean,
) {
  const m = shell.disk.machine;
  const [a, b] = args;
  const usage = (): never => fail("Unsupported arguments. Try man " + c);
  const resolve = (name: string) => {
    const ip =
      hosts.get(name) ??
      ([...hosts.values()].includes(name) ? name : undefined);
    if (!ip) fail(name + ": Name or service not known in this simulation");
    if (ip !== "127.0.0.1" && !m.online) fail("Network is unreachable");
    return ip;
  };
  if (c === "ip") {
    const cmd = args.join(" ");
    if (
      [
        "addr",
        "addr show",
        "address",
        "address show",
        "a",
        "link",
        "link show",
        "",
      ].includes(cmd)
    ) {
      const link = a === "link";
      return (
        "1: lo: <LOOPBACK,UP> state UP\n" +
        (link ? "" : "    inet 127.0.0.1/8\n") +
        "2: eth0: state " +
        (m.online ? "UP" : "DOWN") +
        "\n" +
        (link ? "" : "    inet 192.0.2.10/24\n")
      );
    }
    if (["route", "r", "route show"].includes(cmd))
      return m.online
        ? "default via 192.0.2.1 dev eth0\n192.0.2.0/24 dev eth0\n"
        : "";
    const action = cmd.match(/^link set (?:dev )?eth0 (up|down)$/);
    if (!action) return usage();
    if (!admin)
      fail("Operation not permitted. Use sudo ip link set eth0 up or down");
    m.online = action[1] === "up";
    m.log("network", "eth0 " + action[1]);
    return "";
  }
  if (c === "ss" || c === "netstat") {
    if (args.some((v) => !/^-[tlunpa]+$/.test(v))) return usage();
    const flags = args.join("");
    return (
      "Proto State   Local Address:Port   Process\n" +
      [...m.units]
        .filter(
          ([, u]) => u.pid && (!flags.includes("u") || flags.includes("t")),
        )
        .map(
          ([name, u]) =>
            "tcp   LISTEN  " +
            (u.port === 6379 ? "127.0.0.1" : "0.0.0.0") +
            ":" +
            u.port +
            (flags.includes("p") ? "   " + u.pid + "/" + name : "") +
            "\n",
        )
        .join("")
    );
  }
  if (c === "nslookup") {
    if (args.length !== 1) return usage();
    return "Server: 127.0.0.53\nName: " + a + "\nAddress: " + resolve(a) + "\n";
  }
  if (c === "ping") {
    const count = a === "-c" ? Number(b) : 4;
    if (
      args.length !== (a === "-c" ? 3 : 1) ||
      !Number.isInteger(count) ||
      count < 1 ||
      count > 20
    )
      return usage();
    const name = args.at(-1)!,
      ip = resolve(name);
    return (
      "PING " +
      name +
      " (" +
      ip +
      ")\n" +
      Array.from(
        { length: count },
        (_, i) =>
          "64 bytes from " +
          ip +
          ": icmp_seq=" +
          (i + 1) +
          " ttl=64 time=0.2 ms\n",
      ).join("") +
      count +
      " packets transmitted, " +
      count +
      " received, 0% packet loss\n"
    );
  }
  let file = "",
    head = false,
    url = "";
  for (let i = 0; i < args.length; i++) {
    const opt = args[i];
    if (opt === (c === "curl" ? "-o" : "-O") && args[i + 1]) file = args[++i];
    else if (c === "curl" && opt === "-I") head = true;
    else if (c === "curl" && opt === "-s") continue;
    else if (opt.startsWith("-") || url) return usage();
    else url = opt;
  }
  if (!url) return usage();
  // URL only parses strings. All responses are derived from virtual state.
  let target: URL;
  try {
    target = new URL(url.includes("://") ? url : "http://" + url);
  } catch {
    return usage();
  }
  if (
    !["http:", "https:"].includes(target.protocol) ||
    target.username ||
    target.password
  )
    return usage();
  const ip = resolve(target.hostname);
  const port = Number(target.port || (target.protocol === "https:" ? 443 : 80));
  const local = ip === "127.0.0.1" || ip === "192.0.2.10";
  const server = local
    ? [...m.units].find(
        ([, u]) =>
          u.pid &&
          u.port === port &&
          port === 80 &&
          target.protocol === "http:",
      )?.[0]
    : undefined;
  if (local ? !server : port !== (target.protocol === "https:" ? 443 : 80))
    fail(
      "Failed to connect to " +
        target.hostname +
        " port " +
        port +
        ": Connection refused",
    );
  if (!["/", "/index.html"].includes(target.pathname))
    fail("HTTP 404 Not Found");
  const content = head
    ? "HTTP/1.1 200 OK\nServer: " + (server || "lab") + "\n"
    : server
      ? "Welcome to " + server + "!\n"
      : ip === "192.0.2.30"
        ? "Example Domain\n"
        : "LinuxLab package repository\n";
  if (server) m.log(server, "GET " + target.pathname + " 200");
  if (c === "wget" && !file) file = "index.html";
  if (file && file !== "-") {
    shell.disk.write(shell.path(file), content);
    return c === "wget" ? "Saved " + file + "\n" : "";
  }
  return content;
}
