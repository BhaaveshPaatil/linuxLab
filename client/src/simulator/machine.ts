export const repository = new Map(
  Object.entries({
    nginx: "1.24",
    apache2: "2.4",
    "redis-server": "7.2",
    curl: "8.5",
    wget: "1.21",
    dnsutils: "9.18",
    "iputils-ping": "2024.1",
    "net-tools": "2.10",
    coreutils: "9.4",
  }),
);
export const binaries = new Map(
  Object.entries({
    curl: "curl",
    wget: "wget",
    nslookup: "dnsutils",
    ping: "iputils-ping",
    netstat: "net-tools",
    nginx: "nginx",
    apache2: "apache2",
    "redis-server": "redis-server",
  }),
);
export type Unit = {
  port: number;
  enabled: boolean;
  pid: number;
  failed: boolean;
};
export type Process = {
  user: string;
  name: string;
  cpu: number;
  memory: number;
};
export function fail(message: string): never {
  throw Error(message);
}
export class Machine {
  ran = new Map<string, string>();
  installed = new Map([
    ["coreutils", "9.1"],
    ["curl", "8.4"],
    ["wget", "1.21"],
    ["dnsutils", "9.18"],
    ["iputils-ping", "2024.1"],
    ["net-tools", "2.10"],
  ]);
  refreshed = false;
  units = new Map<string, Unit>();
  processes = new Map<number, Process>([
    [1, { user: "root", name: "systemd", cpu: 0.2, memory: 35 }],
    [101, { user: "student", name: "bash", cpu: 0.1, memory: 8 }],
  ]);
  logs: { name: string; message: string }[] = [];
  started = Date.now();
  nextPid = 200;
  online = true;
  scenario = "";
  log(name: string, message: string) {
    this.logs.push({ name, message });
    if (this.logs.length > 300) this.logs.shift();
  }
  unit(name: string) {
    return this.units.get(name) ?? fail("Unit " + name + ".service not found");
  }
  install(name: string) {
    const version =
      repository.get(name) ?? fail("Unable to locate package " + name);
    this.installed.set(name, version);
    if (
      ["nginx", "apache2", "redis-server"].includes(name) &&
      !this.units.has(name)
    ) {
      this.units.set(name, {
        port: name === "redis-server" ? 6379 : 80,
        enabled: false,
        pid: 0,
        failed: false,
      });
      this.log(name, "Installed unit, awaiting start");
    }
  }
  remove(name: string) {
    if (name === "coreutils") fail("Cannot remove an essential package");
    if (this.units.has(name)) {
      this.stop(name);
      this.units.delete(name);
    }
    this.installed.delete(name);
  }
  start(name: string) {
    const unit = this.unit(name);
    if (unit.pid) return;
    if ([...this.units.values()].some((u) => u.pid && u.port === unit.port)) {
      unit.failed = true;
      this.log(
        name,
        "Failed to bind port " + unit.port + ": Address already in use",
      );
      fail("Failed to start " + name + ". See journalctl -u " + name);
    }
    unit.pid = this.nextPid++;
    unit.failed = false;
    this.processes.set(unit.pid, {
      name,
      user: name === "redis-server" ? "redis" : "www-data",
      cpu: 0.5,
      memory: 24,
    });
    this.log(name, "Started on port " + unit.port);
  }
  stop(name: string) {
    const unit = this.unit(name);
    if (unit.pid) this.processes.delete(unit.pid);
    unit.pid = 0;
    unit.failed = false;
    this.log(name, "Stopped");
  }
  kill(pid: number, admin: boolean) {
    const p = this.processes.get(pid) ?? fail("No such process");
    if (pid === 1 || pid === 101 || (!admin && p.user !== "student"))
      fail("Operation not permitted");
    this.processes.delete(pid);
    const unit = this.units.get(p.name);
    if (unit && unit.pid === pid) {
      unit.pid = 0;
      unit.failed = true;
    }
    this.log(p.name, "Process " + pid + " terminated");
  }
}
