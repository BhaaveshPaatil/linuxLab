import { profiles } from "./filesystem.ts";
import { Disk, home, resolve, base, parent } from "./filesystem.ts";
import { parse } from "./parser.ts";
import samples from "./samples.json" with { type: "json" };
const examples: Record<string, string> = samples;
const tools = new Set(Object.keys(samples).map((c) => c.split(" ")[0]));
import { binaries } from "./machine.ts";
import { system, systemGuide } from "./system.ts";
import { network, networkGuide } from "./network.ts";
import {
  program,
  condition,
  format,
  scriptGuide,
  type Budget,
} from "./script.ts";
export const guide: Record<string, string> = {
  ...Object.fromEntries(
    [...tools].map((tool) => [
      tool,
      "Offline sample commands only. Try " +
        Object.keys(samples).find((k) => k.startsWith(tool + " ")),
    ]),
  ),
  ...systemGuide,
  ...networkGuide,
  ...scriptGuide,
  pwd: "Print your current directory. Use pwd before changing files.",
  ls: "List files. Try ls -la to include hidden entries, owners and permissions.",
  cd: "Change directory. Use cd .. to go up or cd ~ to return home.",
  mkdir: "Create a directory. mkdir -p work/logs also creates missing parents.",
  rmdir: "Remove an empty directory. Check it with ls -a first.",
  touch: "Create an empty file if it does not exist. Try touch notes.txt.",
  cp: "Copy one file, keeping the original. Try cp welcome.txt backup.txt.",
  mv: "Rename or move a file or directory. Try mv old.txt new.txt.",
  rm: "Delete files. Use -r for directories. Deleted files have no trash bin.",
  tree: "Show a directory and its descendants. Try tree /home.",
  cat: "Read files in order. Try cat welcome.txt.",
  echo: "Print text. Use > to replace a file or >> to append a line.",
  head: "Print the first lines. Try head -n 2 /var/log/app.log.",
  tail: "Print the last lines. Try tail -n 1 /var/log/app.log.",
  wc: "Count lines, words and bytes. Use wc -l for line counts.",
  sort: "Order text lines. Use sort -r for reverse order.",
  uniq: "Collapse adjacent duplicates. Sort first to group matching lines.",
  grep: "Select lines containing literal text. Try grep ERROR /var/log/app.log.",
  find: 'Walk a directory. Try find . -name "*.txt" to locate text files.',
  chmod:
    "Set numeric permissions. chmod 600 notes.txt allows only its owner to read and write.",
  whoami: "Show the current username.",
  id: "Show the user and group IDs.",
  users: "List logged-in users.",
  groups: "Show your group memberships.",
  uname: "Show the kernel name. Use -a for system details.",
  hostname: "Print the virtual machine name.",
  date: "Print the current date and time.",
  history: "List previously entered commands. Use the up arrow to recall one.",
  clear: "Clear the terminal display while keeping session state.",
  man: "Look up a command. Try man ls.",
  help: "List the supported commands.",
  env: "List environment variables.",
  printenv: "Print one variable by name or list all variables.",
  export: "Set a session variable. Try export COLOR=blue then echo $COLOR.",
  unset: "Remove a session variable by name.",
  basename: "Extract the final component of a path.",
  dirname: "Show the directory part of a path.",
  rev: "Reverse characters on each line.",
  tac: "Print lines in reverse order.",
  nl: "Number non-empty lines.",
  tee: "Copy input to files and the terminal. Try echo hi | tee hello.txt.",
  true: "Return success.",
  false: "Return a failing exit status.",
  expr: "Calculate a simple integer expression. Try expr 4 + 5.",
  realpath: "Print the absolute path of an existing entry.",
  stat: "Show file type, size, owner and mode.",
  du: "Count simulated file bytes under a path.",
  logname: "Show the login name.",
  arch: "Show the simulated processor architecture.",
  hostid: "Print the virtual host identifier.",
  cut: "Select a field. Try echo a:b | cut -d : -f 2.",
  tr: "Replace individual characters. Try echo abc | tr abc ABC.",
  seq: "Print an integer sequence. Try seq 1 5.",
  paste: "Join corresponding lines with tabs. Try paste a.txt b.txt.",
};

function match(s: string, pattern: string) {
  let i = 0,
    j = 0,
    star = -1,
    retry = 0;
  while (i < s.length) {
    if (pattern[j] === "*") {
      star = j++;
      retry = i;
    } else if (pattern[j] === "?" || pattern[j] === s[i]) {
      i++;
      j++;
    } else if (star !== -1) {
      j = star + 1;
      i = ++retry;
    } else return false;
  }
  return /^\**$/.test(pattern.slice(j));
}
const lines = (s: string) => (s ? s.replace(/\n$/, "").split("\n") : []);
const rows = (xs: string[]) => (xs.length ? xs.join("\n") + "\n" : "");
const size = (s: string) => new TextEncoder().encode(s).length;
function fail(message: string): never {
  throw Error(message);
}
export class Shell {
  budget: Budget = { remaining: 500, depth: 0, bytes: 1000000 };
  variables(): Record<string, string> {
    return { ...this.env, PWD: this.cwd, "?": String(this.status) };
  }
  cwd = home;
  history: string[] = [];
  successful: string[] = [];
  onCommand?: (name: string, args: string[], output: string) => void;
  disk: Disk;
  status = 0;
  env: Record<string, string> = {
    HOME: home,
    USER: "student",
    SHELL: "/bin/bash",
    PATH: "/usr/bin:/bin",
  };
  constructor(disk = new Disk()) {
    this.disk = disk;
  }
  path = (s: string) => resolve(this.cwd, s);
  complete(line: string) {
    const last = line.split(/\s/).pop()!;
    if (line === last)
      return Object.keys(guide).filter((k) => k.startsWith(last));
    const prefix = last.slice(0, last.lastIndexOf("/") + 1);
    try {
      return this.disk
        .children(this.path(prefix.replace(/^~\//, home + "/")))
        .map((k) => prefix + base(k) + (this.disk.get(k).dir ? "/" : ""))
        .filter((k) => k.startsWith(last));
    } catch {
      return [];
    }
  }
  run(line: string) {
    this.successful = [];
    if (line.trim()) this.history.push(line);
    this.budget = { remaining: 500, depth: 0, bytes: 1000000 };
    return program(this, line, this.budget);
  }
  pipeline(line: string) {
    let output = "",
      clear = false,
      command = "";
    if (!line.trim()) return { output, clear, status: this.status };
    try {
      const tokens = parse(line, this.variables());
      let input = "";
      for (let i = 0; i < tokens.length;) {
        const args: string[] = [];
        let dest = "",
          append = false,
          src = "";
        if (--this.budget.remaining < 0) fail("Script step limit exceeded");
        while (i < tokens.length) {
          const t = tokens[i];
          if (t.op && [";", "|", "&&", "||"].includes(t.value)) break;
          i++;
          if (t.op) {
            const file = tokens[i++];
            if (!file || file.op || !file.value) fail("Expected filename");
            if (t.value === "<") src = this.path(file.value);
            else {
              dest = this.path(file.value);
              append = t.value === ">>";
            }
          } else if (t.glob) {
            const p = this.path(t.value),
              prefix = t.value.slice(0, t.value.lastIndexOf("/") + 1);
            const names = this.disk
              .children(parent(p))
              .map(base)
              .filter(
                (n) =>
                  (!n.startsWith(".") || base(p).startsWith(".")) &&
                  match(n, base(p)),
              )
              .map((n) => prefix + n);
            args.push(...(names.length ? names : [t.value]));
          } else args.push(t.value);
        }
        if (!args.length) fail("Expected command");
        const next = tokens[i++]?.value;
        if (next && next !== ";" && i >= tokens.length)
          fail("Incomplete command");
        {
          command = args.shift()!;
          this.status = 0;
          const original = this.onCommand ? [...args] : args;
          const data = this.execute(
            command,
            args,
            src ? this.disk.read(src) : input,
          );
          if (command === "clear") {
            clear = true;
            output = "";
          }
          if (dest) this.disk.write(dest, data, append);
          if (!this.status) this.onCommand?.(command, original, data);
          if (!this.status && Object.hasOwn(guide, command))
            this.successful.push(command);
          input = dest ? "" : data;
          if (next !== "|") {
            output += input;
            input = "";
          }
        }
      }
    } catch (e) {
      this.status = this.status || 1;
      output += (command ? command + ": " : "") + (e as Error).message + "\n";
    }
    return { output, clear, status: this.status };
  }
  execute(c: string, args: string[], input: string, admin = false): string {
    if (tools.has(c)) {
      const key = [c, ...args].join(" ");
      if (!Object.hasOwn(examples, key))
        fail(
          "Only the sample commands in Guided lessons are available. Try man " +
            c,
        );
      return examples[key] + "\n";
    }
    if (c === "sudo") {
      const cmd = args.shift();
      if (
        !cmd ||
        !["apt", "systemctl", "service", "ip", "kill", "whoami", "id"].includes(
          cmd,
        )
      )
        fail("Use sudo with apt, systemctl, service, ip, kill, id or whoami");
      const data = this.execute(cmd, args, input, true);
      if (!this.status) this.successful.push(cmd);
      return data;
    }
    if (Object.hasOwn(systemGuide, c))
      return system(this, c, args, admin, guide);
    const pkg = binaries.get(c);
    if (pkg && !this.disk.machine.installed.has(pkg)) {
      this.status = 127;
      fail("command not found. Install with sudo apt install " + pkg);
    }
    if (Object.hasOwn(networkGuide, c)) return network(this, c, args, admin);
    if (c === "printf") return format(args);
    if (c === "test" || c === "[") {
      if (c === "[" && args.pop() !== "]") fail("Missing ]");
      this.status = Number(!condition(this, args));
      return "";
    }
    if (/^[A-Za-z_]\w*=/.test(c) && !args.length)
      return this.execute("export", [c], input);
    if (c === "bash" || c === "sh" || c === "source" || c.includes("/")) {
      const direct = c.includes("/");
      const file = direct ? c : args.shift();
      if (!file) fail("Provide a virtual script path or -c command");
      const inline = file === "-c" && c !== "source";
      const path = this.path(file);
      if (direct) this.disk.check(path, 1);
      const code = inline ? args.shift() : this.disk.read(path);
      if (code === undefined) fail("Expected a command string");
      if (this.budget.depth >= 8) fail("Script recursion limit exceeded");
      const child = new Shell(this.disk);
      child.budget = this.budget;
      child.cwd = this.cwd;
      child.env = { ...this.env };
      for (const k of Object.keys(child.env))
        if (/^\d+$/.test(k)) delete child.env[k];
      child.env["0"] = inline ? (args.shift() ?? c) : file;
      child.env["#"] = String(args.length);
      child.env["@"] = args.join(" ");
      args.forEach((v, i) => (child.env[String(i + 1)] = v));
      this.budget.depth++;
      const result = program(child, code, this.budget);
      this.budget.depth--;
      if (c === "source") {
        this.cwd = child.cwd;
        this.env = Object.fromEntries(
          Object.entries(child.env).filter(([k]) => !/^\d+$|^[#@]$/.test(k)),
        );
      }
      this.status = result.status;
      if (direct && !this.status) this.disk.machine.ran.set(path, code);
      this.successful.push(...child.successful);
      return result.output;
    }
    if (!Object.hasOwn(guide, c)) {
      this.status = 127;
      fail("command not found. Type help for available commands");
    }
    const d = this.disk;
    const options: Record<string, string> = {
      ls: "al",
      mkdir: "p",
      rm: "rf",
      wc: "lcw",
      grep: "iv",
      sort: "r",
      uname: "a",
      tee: "a",
      echo: "n",
    };
    let flags = "";
    while (
      args[0]?.startsWith("-") &&
      args[0] !== "-" &&
      !["find", "cut", "head", "tail", "expr"].includes(c)
    ) {
      if (args[0] === "--") {
        args.shift();
        break;
      }
      const opt = args.shift()!.slice(1);
      for (const ch of opt)
        if (!options[c]?.includes(ch)) fail("unsupported option: -" + ch);
      flags += opt;
    }
    const has = (s: string) => flags.includes(s);
    const count = (min: number, max = min) => {
      if (
        args.length < min ||
        args.length > max ||
        (args.includes("") && min > 0)
      )
        fail("Invalid arguments. Try man " + c);
    };
    const a = args[0],
      b = args[1],
      p = this.path(a ?? ".");
    const paths = args.map(this.path);
    const read = () =>
      args.length
        ? args.map((n) => (n === "-" ? input : d.read(this.path(n)))).join("")
        : input;
    const walk = (k: string): string[] =>
      d.get(k).dir ? [k, ...d.children(k).flatMap(walk)] : [k];
    const fixed: Record<string, string> = {
      whoami: admin ? "root" : "student",
      logname: "student",
      users: "student",
      groups: "student sudo",
      id: admin
        ? "uid=0(root) gid=0(root)"
        : "uid=1000(student) gid=1000(student) groups=1000(student),27(sudo)",
      hostname: "linuxlab",
      hostid: "007f0101",
      arch: "x86_64",
      uname: has("a")
        ? "Linux linuxlab " +
          profiles[this.disk.profile].kernel +
          " x86_64 GNU/Linux"
        : "Linux",
      pwd: this.cwd,
      help: Object.keys(guide).sort().join("  "),
    };
    if (Object.hasOwn(fixed, c)) {
      count(0);
      return fixed[c] + "\n";
    }
    switch (c) {
      case "date":
        count(0);
        return new Date().toString() + "\n";
      case "true":
      case "false":
      case "clear":
        count(0);
        this.status = Number(c === "false");
        return "";
      case "man":
        count(1);
        return Object.hasOwn(guide, a)
          ? guide[a] + "\n"
          : fail("No manual entry for " + a);
      case "history":
        count(0);
        return rows(this.history.map((v, i) => "  " + (i + 1) + "  " + v));
      case "cd":
        count(0, 1);
        d.directory(a ? p : home);
        this.cwd = a ? p : home;
        return "";
      case "ls": {
        count(0, 1);
        const list = d.get(p).dir
          ? d.children(p).filter((k) => has("a") || !base(k).startsWith("."))
          : [p];
        if (!has("l"))
          return rows(list.length ? [list.map(base).join("  ")] : []);
        return rows(
          list.map((k) => {
            const n = d.get(k);
            const bits = [...n.mode]
              .map((x) =>
                [4, 2, 1]
                  .map((bit, i) => (Number(x) & bit ? "rwx"[i] : "-"))
                  .join(""),
              )
              .join("");
            return (
              (n.dir ? "d" : "-") +
              bits +
              "  " +
              n.owner +
              " " +
              n.owner +
              "  " +
              size(n.data) +
              "  " +
              base(k)
            );
          }),
        );
      }
      case "mkdir":
      case "touch":
      case "rm":
      case "rmdir":
        count(1, Infinity);
        for (const k of paths) {
          if (c === "touch") {
            if (!d.nodes.has(k)) d.create(k, false);
            else d.check(k, 2);
          } else if (c === "mkdir") {
            if (has("p")) {
              let path = "";
              for (const part of k.split("/").filter(Boolean)) {
                path += "/" + part;
                if (!d.nodes.has(path)) d.create(path, true);
                d.directory(path);
              }
            } else d.create(k, true);
          } else {
            if (c === "rm" && has("f") && !d.nodes.has(k)) continue;
            if (c === "rmdir") d.directory(k);
            else if (d.get(k).dir && !has("r")) fail(k + ": Is a directory");
            if (this.cwd === k || this.cwd.startsWith(k + "/"))
              fail("Directory busy");
            d.remove(k, has("r"));
          }
        }
        return "";
      case "cp":
      case "mv": {
        count(2);
        let target = paths[1];
        if (d.nodes.get(target)?.dir) target = resolve(target, base(p));
        if (target === p || target.startsWith(p + "/"))
          fail("Invalid destination");
        if (c === "cp") d.write(target, d.read(p));
        else {
          d.get(p);
          d.check(parent(p), 2);
          d.directory(parent(target));
          d.check(parent(target), 2);
          if (d.nodes.has(target)) fail("Destination exists");
          for (const k of walk(p)) {
            d.nodes.set(target + k.slice(p.length), d.get(k));
            d.nodes.delete(k);
          }
          if (this.cwd === p || this.cwd.startsWith(p + "/"))
            this.cwd = target + this.cwd.slice(p.length);
        }
        return "";
      }
      case "chmod":
        count(2);
        if (a === "+x" && d.get(paths[1]).owner === "student") {
          const node = d.get(paths[1]);
          node.mode = [...node.mode].map((v) => Number(v) | 1).join("");
          return "";
        }
        if (!/^[0-7]{3}$/.test(a) || d.get(paths[1]).owner !== "student")
          fail("Invalid mode or owner");
        d.get(paths[1]).mode = a;
        return "";
      case "tree":
      case "find":
      case "du": {
        count(0, c === "find" ? 3 : 1);
        if (c === "find" && args.length > 1 && (b !== "-name" || !args[2]))
          fail("Expected path -name pattern");
        const all = walk(p);
        if (c === "du")
          return (
            all.reduce((n, k) => n + size(d.get(k).data), 0) +
            " bytes\t" +
            (a || ".") +
            "\n"
          );
        if (c === "tree")
          return rows(
            all.map((k) =>
              k === p
                ? a || "."
                : "  ".repeat(
                    k.slice(p.length).split("/").filter(Boolean).length,
                  ) +
                  "└─ " +
                  base(k),
            ),
          );
        return rows(
          all
            .filter((k) => !b || match(base(k), args[2]))
            .map((k) => (p === "/" ? k : (a || ".") + k.slice(p.length))),
        );
      }
      case "stat":
      case "realpath":
        count(1);
        {
          const n = d.get(p);
          return (
            p +
            (c === "stat"
              ? " " +
                (n.dir ? "directory" : "file") +
                " " +
                size(n.data) +
                " bytes " +
                n.owner +
                " " +
                n.mode
              : "") +
            "\n"
          );
        }
      case "basename":
        count(1);
        return base(a.replace(/\/+$/, "")) + "\n";
      case "dirname":
        count(1);
        return (
          (a.replace(/\/+$/, "").replace(/(^|\/)[^/]*$/, "") ||
            (a.startsWith("/") ? "/" : ".")) + "\n"
        );
      case "env":
      case "printenv": {
        count(0, c === "env" ? 0 : 1);
        const vars: Record<string, string> = { ...this.env, PWD: this.cwd };
        if (a) {
          if (!Object.hasOwn(vars, a)) {
            this.status = 1;
            return "";
          }
          return vars[a] + "\n";
        }
        return rows(Object.entries(vars).map(([k, v]) => k + "=" + v));
      }
      case "export":
      case "unset": {
        count(1);
        const key = a.split("=")[0];
        if (
          !/^[A-Za-z_]\w*$/.test(key) ||
          key === "__proto__" ||
          (c === "export") !== a.includes("=")
        )
          fail("Invalid variable");
        if (c === "unset") delete this.env[key];
        else this.env[key] = a.slice(key.length + 1);
        return "";
      }
      case "echo":
        return args.join(" ") + (has("n") ? "" : "\n");
      case "cat":
        return read();
      case "tee":
        for (const k of paths) d.write(k, input, has("a"));
        return input;
      case "head":
      case "tail": {
        let n = 10;
        if (a === "-n") {
          args.splice(0, 2);
          if (!/^\d+$/.test(b)) fail("Invalid count");
          n = Number(b);
        }
        if (args[0]?.startsWith("-")) fail("Use -n COUNT");
        return rows(
          n ? lines(read()).slice(...(c === "head" ? [0, n] : [-n])) : [],
        );
      }
      case "grep": {
        count(1, Infinity);
        args.shift();
        const norm = (v: string) => (has("i") ? v.toLowerCase() : v);
        const hits = lines(read()).filter(
          (v) => norm(v).includes(norm(a)) !== has("v"),
        );
        if (!hits.length) this.status = 1;
        return rows(hits);
      }
      case "sort": {
        const l = lines(read()).sort();
        return rows(has("r") ? l.reverse() : l);
      }
      case "uniq":
        return rows(lines(read()).filter((v, i, l) => !i || v !== l[i - 1]));
      case "rev":
        return rows(lines(read()).map((v) => [...v].reverse().join("")));
      case "tac":
        return rows(lines(read()).reverse());
      case "nl": {
        let i = 0;
        return rows(
          lines(read()).map((v) =>
            v ? String(++i).padStart(6) + "\t" + v : "",
          ),
        );
      }
      case "wc": {
        const data = read(),
          counts: Record<string, number> = {
            l: data.split("\n").length - 1,
            w: data.match(/\S+/g)?.length || 0,
            c: size(data),
          };
        return (
          Object.keys(counts)
            .filter((k) => !flags || has(k))
            .map((k) => counts[k])
            .join(" ") +
          (a ? " " + a : "") +
          "\n"
        );
      }
      case "cut": {
        if (
          a !== "-d" ||
          b?.length !== 1 ||
          args[2] !== "-f" ||
          !/^[1-9]\d*$/.test(args[3])
        )
          fail("Use cut -d : -f 2");
        const field = Number(args[3]) - 1;
        args.splice(0, 4);
        return rows(
          lines(read()).map((v) =>
            v.includes(b) ? (v.split(b)[field] ?? "") : v,
          ),
        );
      }
      case "tr":
        count(2);
        return [...input]
          .map((ch) =>
            a.includes(ch) ? b[Math.min(a.indexOf(ch), b.length - 1)] : ch,
          )
          .join("");
      case "paste": {
        const cols = paths.map((k) => lines(d.read(k)));
        if (!cols.length) return input;
        return rows(
          Array.from(
            { length: Math.max(...cols.map((col) => col.length)) },
            (_, i) => cols.map((col) => col[i] ?? "").join("\t"),
          ),
        );
      }
      case "seq": {
        count(1, 2);
        const start = b ? Number(a) : 1,
          end = Number(b || a);
        if (![start, end].every(Number.isSafeInteger) || end - start > 9999)
          fail("Expected up to 10000 integers");
        return rows(
          Array.from({ length: end - start + 1 }, (_, i) => String(start + i)),
        );
      }
      case "expr": {
        count(3);
        const x = Number(a),
          y = Number(args[2]);
        if (
          ![x, y].every(Number.isSafeInteger) ||
          !["+", "-", "*", "/"].includes(b) ||
          (b === "/" && !y)
        )
          fail("Invalid expression");
        const n =
          b === "+"
            ? x + y
            : b === "-"
              ? x - y
              : b === "*"
                ? x * y
                : Math.trunc(x / y);
        this.status = Number(!n);
        return n + "\n";
      }
      default:
        fail("Unsupported command");
    }
  }
}
