import type { Shell } from "./shell.ts";
import { parse } from "./parser.ts";
import { fail } from "./machine.ts";

export const scriptGuide = {
  bash: 'Run bash file.sh arg or bash -c "commands". Scripts support variables, test, if, for, while and exit.',
  sh: "Run a script on the virtual disk in an isolated shell. Try sh /lab/check.sh.",
  source:
    "Run a virtual script in your current shell, retaining variable and directory changes.",
  test: "Check -f, -d, -e, -x, -n, -z or compare values with =, !=, -eq, -ne, -lt, -le, -gt, -ge.",
  "[": 'Use [ -f file ] or [ "$name" = value ] as a condition.',
  exit: "Set the exit status and stop a virtual script. Use exit 0 for success.",
  printf:
    "Print a format with %s substitutions and backslash escapes. Use it to create multiline scripts.",
};
export function condition(s: Shell, args: string[]): boolean {
  if (args[0] === "!") return !condition(s, args.slice(1));
  const [a, b, c] = args;
  if (args.length === 1) return Boolean(a);
  if (args.length === 2) {
    if (a === "-z" || a === "-n") return a === "-z" ? !b : !!b;
    const file = b ? s.disk.nodes.get(s.path(b)) : undefined;
    if (a === "-e") return !!file;
    if (a === "-f") return !!file && !file.dir;
    if (a === "-d") return !!file?.dir;
    if (a === "-x") {
      if (!file) return false;
      try {
        s.disk.check(s.path(b), 1);
        return true;
      } catch {
        return false;
      }
    }
  }
  if (args.length === 3) {
    if (b === "=" || b === "==") return a === c;
    if (b === "!=") return a !== c;
    if (!/^-?\d+$/.test(a) || !/^-?\d+$/.test(c)) fail("Expected integers");
    const x = Number(a),
      y = Number(c);
    switch (b) {
      case "-eq":
        return x === y;
      case "-ne":
        return x !== y;
      case "-lt":
        return x < y;
      case "-le":
        return x <= y;
      case "-gt":
        return x > y;
      case "-ge":
        return x >= y;
    }
  }
  fail("Unsupported test expression");
}

export function format(args: string[]) {
  if (!args.length) fail("Missing format");
  let index = 1;
  return args[0].replace(/\\.|%./g, (v) => {
    switch (v) {
      case "\\n":
        return "\n";
      case "\\t":
        return "\t";
      case "\\\\":
        return "\\";
      case "%%":
        return "%";
      case "%s":
        return args[index++] ?? "";
      default:
        return fail("Unsupported format " + v);
    }
  });
}

type Statement = { text: string; join: string };
function statements(source: string) {
  if (source.length > 65536) fail("Script exceeds 64 KiB");
  const result: Statement[] = [];
  let quote = "",
    word = "",
    join = ";";
  function emit() {
    let text = word.trim();
    word = "";
    if (!text) return;
    const marker = text.match(/^(then|do|else)\s+(.+)$/s);
    if (marker) {
      result.push({ text: marker[1], join });
      join = ";";
      text = marker[2];
    }
    result.push({ text, join });
    join = ";";
  }
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === "\\" && quote !== "'" && i + 1 < source.length) {
      word += c + source[++i];
      continue;
    }
    if (quote) {
      word += c;
      if (c === quote) quote = "";
      continue;
    }
    if (c === "'" || c === '"') {
      quote = c;
      word += c;
      continue;
    }
    if (c === "#" && (!word || /\s$/.test(word))) {
      while (i < source.length && source[i] !== "\n") i++;
      emit();
      continue;
    }
    if (
      c === ";" ||
      c === "\n" ||
      (c === "&" && source[i + 1] === "&") ||
      (c === "|" && source[i + 1] === "|")
    ) {
      if (!word.trim() && c !== "\n") fail("Expected command");
      emit();
      if (c === "&" || c === "|") {
        join = c + c;
        i++;
      }
      continue;
    }
    word += c;
  }
  if (quote) fail("Unclosed quote");
  emit();
  if (join !== ";") fail("Incomplete command");
  return result;
}

type Node = { statement: Statement; body?: Node[]; otherwise?: Node[] };
function compile(source: string) {
  const parts = statements(source);
  let i = 0;
  function block(depth: number): Node[] {
    if (depth > 12) fail("Too many nested blocks");
    const nodes: Node[] = [];
    while (i < parts.length) {
      const statement = parts[i],
        text = statement.text;
      if (["fi", "else", "done", "then", "do"].includes(text)) break;
      i++;
      const node: Node = { statement };
      if (/^(if|for|while)\s/.test(text)) {
        const branch = text.startsWith("if ");
        const start = branch ? "then" : "do",
          end = branch ? "fi" : "done";
        if (parts[i++]?.text !== start) fail("Expected " + start);
        node.body = block(depth + 1);
        if (branch && parts[i]?.text === "else") {
          i++;
          node.otherwise = block(depth + 1);
        }
        if (parts[i++]?.text !== end) fail("Expected " + end);
      }
      nodes.push(node);
    }
    return nodes;
  }
  const nodes = block(0);
  if (i !== parts.length) fail("Unexpected " + parts[i].text);
  return nodes;
}

export type Budget = { remaining: number; depth: number; bytes: number };
export function program(shell: Shell, source: string, budget: Budget) {
  let output = "",
    clear = false,
    exited = false;
  const tick = () => {
    if (--budget.remaining < 0) fail("Script step limit exceeded");
  };
  function line(text: string) {
    tick();
    const result = shell.pipeline(text);
    if (result.clear) {
      output = "";
      clear = true;
    }
    budget.bytes -= result.output.length;
    if (budget.bytes < 0) fail("Script output limit exceeded");
    output += result.output;
    return result.status === 0;
  }
  function run(nodes: Node[]) {
    for (const {
      statement: { text, join },
      body,
      otherwise,
    } of nodes) {
      if (exited) return;
      if (
        (join === "&&" && shell.status !== 0) ||
        (join === "||" && shell.status === 0)
      )
        continue;
      if (!body) {
        if (/^exit(?:\s|$)/.test(text)) {
          const args = parse(text, shell.variables());
          const code = args[1]?.value ?? String(shell.status);
          if (args.length > 2 || !/^\d+$/.test(code) || Number(code) > 255)
            fail("Expected exit code 0–255");
          shell.status = Number(code);
          exited = true;
          shell.successful.push("exit");
          return;
        }
        line(text);
        continue;
      }
      if (text.startsWith("if ")) {
        const branch = line(text.slice(3)) ? body : otherwise;
        shell.status = 0;
        if (branch) run(branch);
      } else if (text.startsWith("while ")) {
        let last = 0;
        while (!exited && line(text.slice(6))) {
          tick();
          run(body);
          last = shell.status;
        }
        shell.status = last;
      } else {
        const loop = text.match(/^for\s+([a-zA-Z_]\w*)\s+in\s+(.+)$/);
        if (!loop || loop[1] === "__proto__")
          fail("Use for name in values; do ...; done");
        const values = parse(loop[2], shell.variables());
        if (values.some((v) => v.op || v.glob))
          fail("Use explicit loop values");
        shell.status = 0;
        for (const v of values) {
          if (exited) break;
          tick();
          shell.env[loop[1]] = v.value;
          run(body);
        }
      }
    }
  }
  try {
    run(compile(source));
  } catch (e) {
    shell.status = 1;
    output += (e as Error).message + "\n";
  }
  return { output, clear, status: shell.status };
}
