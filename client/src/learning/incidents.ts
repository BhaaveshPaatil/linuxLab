import { Disk, home, type Profile } from "../simulator/filesystem.ts";
export const incidents = [
  {
    id: "debug-web",
    title: "Website offline",
    level: "Beginner",
    symptom:
      "The web package was removed during maintenance. Clients get connection refused at http://localhost.",
    inspect: "apt list --installed",
    hint: "Refresh the index, install nginx and enable the unit with --now.",
    solution:
      "sudo apt update\nsudo apt install nginx\nsudo systemctl enable --now nginx\ncurl localhost",
    setup: (_d: Disk) => {},
    checks: (d: Disk) => [
      ["Install nginx", d.machine.installed.has("nginx")],
      ["Enable nginx at boot", !!d.machine.units.get("nginx")?.enabled],
      ["Serve HTTP on port 80 with nginx", !!d.machine.units.get("nginx")?.pid],
    ],
  },
  {
    id: "debug-network",
    title: "Repository unreachable",
    level: "Beginner",
    symptom:
      "The package mirror cannot be reached. Restore connectivity and refresh the package index.",
    inspect: "ip link && ip route",
    hint: "Check the state of eth0. Loopback alone cannot reach repo.lab.",
    solution: "sudo ip link set eth0 up\nping -c 2 repo.lab\nsudo apt update",
    setup: (d: Disk) => {
      d.machine.online = false;
      d.machine.log("network", "eth0 down");
    },
    checks: (d: Disk) => [
      ["Bring eth0 online", d.machine.online],
      ["Refresh the index", d.machine.refreshed],
    ],
  },
  {
    id: "debug-port",
    title: "Port 80 already in use",
    level: "Intermediate",
    symptom:
      "A migration left two web servers competing for the same port. Keep both packages installed and make nginx the only running web server.",
    inspect: "journalctl -u nginx && ss -ltnp",
    hint: "Identify the listener, stop the old service, then start nginx.",
    solution:
      "sudo systemctl stop apache2\nsudo systemctl start nginx\ncurl http://localhost",
    setup: (d: Disk) => {
      const m = d.machine;
      m.install("apache2");
      m.start("apache2");
      m.install("nginx");
      try {
        m.start("nginx");
      } catch (e) {
        if (!m.unit("nginx").failed) throw e;
      }
    },
    checks: (d: Disk) => [
      [
        "Leave Apache installed but stopped",
        d.machine.units.get("apache2")?.pid === 0,
      ],
      ["Start nginx", !!d.machine.units.get("nginx")?.pid],
    ],
  },
  {
    id: "debug-cpu",
    title: "CPU saturation",
    level: "Intermediate",
    symptom:
      "A runaway student job is starving the Redis service. Terminate the CPU hog while keeping Redis available.",
    inspect: "top",
    hint: "Find the highest CPU process and use kill with its numeric PID.",
    solution: "kill 421\nservice redis-server status",
    setup: (d: Disk) => {
      d.machine.install("redis-server");
      d.machine.start("redis-server");
      d.machine.processes.set(421, {
        name: "report-loop",
        user: "student",
        cpu: 98.7,
        memory: 820,
      });
    },
    checks: (d: Disk) => [
      ["Stop the runaway process", !d.machine.processes.has(421)],
      ["Keep Redis running", !!d.machine.units.get("redis-server")?.pid],
    ],
  },
  {
    id: "debug-storage",
    title: "Disk pressure",
    level: "Intermediate",
    symptom:
      "Disk use exceeds 90%. Old build artifacts in ~/cache are disposable. Preserve ~/release.txt and free at least half the disk.",
    inspect: "df -h && du ~/cache",
    hint: "Inspect the cache with ls, then remove only the obsolete .old files.",
    solution: "rm ~/cache/*.old\ndf -h",
    setup: (d: Disk) => {
      d.create(home + "/cache", true);
      d.write(home + "/release.txt", "v2\n");
      for (let i = 0; i < 8; i++)
        d.write(home + "/cache/build" + i + ".old", "x".repeat(980000));
    },
    checks: (d: Disk) => [
      ["Free at least 50% of disk space", d.usedBytes() <= d.capacity / 2],
      [
        "Preserve release.txt",
        d.nodes.get(home + "/release.txt")?.data === "v2\n",
      ],
    ],
  },
  {
    id: "debug-script",
    title: "Health check denied",
    level: "Advanced",
    symptom:
      "The deployment health check cannot execute. Give only the owner access, restore the stopped service and run ~/health.sh directly.",
    inspect: "ls -l ~/health.sh && cat ~/health.sh",
    hint: "Use owner read, write and execute bits. Inspect the service state before retrying.",
    solution: "chmod 700 ~/health.sh\nsudo service nginx start\n~/health.sh",
    setup: (d: Disk) => {
      d.machine.install("nginx");
      d.write(home + "/health.sh", d.read("/lab/check.sh"));
    },
    checks: (d: Disk) => [
      [
        "Set health.sh mode to 700",
        d.nodes.get(home + "/health.sh")?.mode === "700",
      ],
      ["Restore nginx", !!d.machine.units.get("nginx")?.pid],
      [
        "Execute the original check successfully",
        d.machine.ran.get(home + "/health.sh") === d.read("/lab/check.sh") &&
          d.nodes.get(home + "/health.sh")?.data === d.read("/lab/check.sh"),
      ],
    ],
  },
  {
    id: "debug-upgrade",
    title: "Stale worker image",
    level: "Advanced",
    symptom:
      "A worker image has outdated packages and no curl binary. Bring all installed packages up to date and download the simulated example.com homepage to ~/probe.",
    inspect: "apt list --installed",
    hint: "Refresh the indexes first. Install curl and use -o to write the response.",
    solution:
      "sudo apt update\nsudo apt upgrade\nsudo apt install curl\ncurl -o ~/probe https://example.com",
    setup: (d: Disk) => {
      d.machine.remove("curl");
    },
    checks: (d: Disk) => [
      [
        "Update coreutils to 9.4",
        d.machine.installed.get("coreutils") === "9.4",
      ],
      ["Install curl 8.5", d.machine.installed.get("curl") === "8.5"],
      [
        "Save the example page",
        d.nodes.get(home + "/probe")?.data === "Example Domain\n",
      ],
    ],
  },
] satisfies Array<{
  id: string;
  title: string;
  level: string;
  symptom: string;
  inspect: string;
  hint: string;
  solution: string;
  setup: (d: Disk) => void;
  checks: (d: Disk) => [string, boolean][];
}>;
export type Incident = (typeof incidents)[number];
export function prepare(item: Incident, profile: Profile) {
  const disk = new Disk(profile);
  disk.machine.scenario = item.id;
  item.setup(disk);
  return disk;
}
export function incidentFor(disk: Disk) {
  return incidents.find((i) => i.id === disk.machine.scenario);
}
