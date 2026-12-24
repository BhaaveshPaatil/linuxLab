import { Machine } from "./machine.ts";
export const home = "/home/student";
export function resolve(cwd: string, name: string) {
  const parts: string[] = [];
  for (const s of (name.startsWith("/") ? name : cwd + "/" + name).split("/")) {
    if (s === "..") parts.pop();
    else if (s && s !== ".") parts.push(s);
  }
  return "/" + parts.join("/");
}
export const parent = (p: string) => resolve(p, "..");
export const base = (p: string) => p.split("/").pop() || "/";
type Entry = { dir: boolean; data: string; mode: string; owner: string };
export const profiles = {
  Ubuntu: {
    label: "Ubuntu 24.04 LTS",
    kernel: "6.8.0-generic",
    release: 'NAME="Ubuntu"\nVERSION_ID="24.04"\nID=ubuntu\n',
  },
  Linux: {
    label: "Generic Linux",
    kernel: "6.6.0",
    release: 'NAME="Generic Linux"\nID=linux\n',
  },
};
export type Profile = keyof typeof profiles;
export class Disk {
  machine = new Machine();
  capacity = 8 * 1024 * 1024;
  usedBytes() {
    let bytes = 0;
    for (const n of this.nodes.values())
      bytes += new TextEncoder().encode(n.data).length;
    return bytes;
  }
  readonly profile: Profile;
  nodes = new Map<string, Entry>();
  constructor(profile: Profile = "Ubuntu") {
    this.profile = profile;
    for (const p of [
      "/",
      "/home",
      home,
      home + "/Documents",
      home + "/Downloads",
      home + "/projects",
      "/tmp",
      "/lab",
      "/etc",
      "/var",
      "/var/log",
      "/usr",
      "/usr/bin",
    ]) {
      this.nodes.set(p, {
        dir: true,
        data: "",
        mode: p === "/tmp" ? "777" : "755",
        owner: p.startsWith(home) ? "student" : "root",
      });
    }
    this.write(
      home + "/welcome.txt",
      "Welcome to LinuxLab!\nTry mkdir lab, then cd lab.\n",
    );
    this.write(home + "/.bashrc", "export USER=student\n");
    for (const [p, data] of [
      ["/etc/hostname", "linuxlab\n"],
      [
        "/lab/check.sh",
        '#!/bin/bash\nif systemctl is-active nginx; then\n  echo "Web service online"\nelse\n  echo "Check nginx"\n  exit 1\nfi\n',
      ],
      ["/lab/packages", "nginx 1.24 installed\ncurl 8.5 installed\n"],
      ["/lab/services", "proxy active\nworker inactive\napi active\n"],
      ["/lab/listeners", "127.0.0.1:8080 web\n0.0.0.0:443 proxy\n"],
      ["/lab/capacity", "/ 38%\n/var 100%\n/home 21%\n"],
      ["/etc/os-release", profiles[profile].release],
      [
        "/var/log/app.log",
        "INFO Server started\nERROR Missing config\nINFO Using defaults\n",
      ],
    ]) {
      this.nodes.set(p, { dir: false, data, owner: "root", mode: "644" });
    }
  }
  get(p: string) {
    const n = this.nodes.get(p);
    if (!n) throw Error(p + ": No such file or directory");
    return n;
  }
  check(p: string, bit: number) {
    const n = this.get(p);
    if (!(Number(n.mode[n.owner === "student" ? 0 : 2]) & bit))
      throw Error(p + ": Permission denied");
  }
  directory(p: string) {
    if (!this.get(p).dir) throw Error(p + ": Not a directory");
    this.check(p, 1);
  }
  children(p: string) {
    this.directory(p);
    this.check(p, 4);
    return [...this.nodes.keys()]
      .filter((k) => k !== p && parent(k) === p)
      .sort();
  }
  read(p: string) {
    if (this.get(p).dir) throw Error(p + ": Is a directory");
    this.check(p, 4);
    return this.get(p).data;
  }
  create(p: string, dir: boolean) {
    this.directory(parent(p));
    this.check(parent(p), 2);
    if (this.nodes.has(p)) throw Error(p + ": File exists");
    this.nodes.set(p, {
      dir,
      data: "",
      owner: "student",
      mode: dir ? "755" : "644",
    });
  }
  write(p: string, data: string, append = false) {
    const size = (s: string) => new TextEncoder().encode(s).length;
    if (
      this.usedBytes() +
        size(data) -
        (append ? 0 : size(this.nodes.get(p)?.data ?? "")) >
      this.capacity
    )
      throw Error("No space left on device");
    if (!this.nodes.has(p)) this.create(p, false);
    const n = this.get(p);
    if (n.dir) throw Error(p + ": Is a directory");
    this.check(p, 2);
    if (data.length + (append ? n.data.length : 0) > 1000000)
      throw Error("File too large");
    n.data = (append ? n.data : "") + data;
  }
  remove(p: string, recursive: boolean) {
    if (p === "/" || p === home) throw Error("Protected directory");
    this.check(parent(p), 2);
    if (this.get(p).dir) {
      const kids = this.children(p);
      if (kids.length && !recursive) throw Error(p + ": Directory not empty");
      for (const k of kids) this.remove(k, true);
    }
    this.nodes.delete(p);
  }
}
