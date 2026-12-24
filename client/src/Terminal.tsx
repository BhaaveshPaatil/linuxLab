import { useEffect, useRef } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { Shell } from "./simulator/shell";
import { home, profiles } from "./simulator/filesystem";

export type Session = { id: number; shell: Shell; term?: Terminal };
export function Console({
  session,
  active,
  light,
  font,
  onSubmit,
}: {
  session: Session;
  active: boolean;
  light: boolean;
  font: number;
  onSubmit: (line: string, output: string, status: number) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const submit = useRef(onSubmit);
  submit.current = onSubmit;
  useEffect(() => {
    const el = host.current!,
      shell = session.shell;
    const term = (session.term = new Terminal({
      convertEol: true,
      fontFamily: '"JetBrains Mono Variable", monospace',
      lineHeight: 1.45,
      cursorBlink: true,
      cursorStyle: "bar",
      scrollback: 3000,
    }));
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(el);
    function resize() {
      if (el.clientWidth && el.clientHeight) fit.fit();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    document.fonts.ready.then(() => {
      if (el.isConnected) resize();
    });
    let line = "",
      cursor = 0,
      index = 0,
      draft = "";
    const color = (code: number, s: string) =>
      "\x1b[1;" + code + "m" + s + "\x1b[0m";
    function prompt() {
      const dir =
        shell.cwd === home || shell.cwd.startsWith(home + "/")
          ? "~" + shell.cwd.slice(home.length)
          : shell.cwd;
      term.write(color(32, "student@linuxlab") + ":" + color(34, dir) + "$ ");
    }
    term.writeln(
      color(33, "●  " + profiles[shell.disk.profile].label) +
        "   " +
        color(90, "/   LinuxLab simulation"),
    );
    term.writeln("");
    term.writeln("Welcome to LinuxLab. Your sandbox is ready.");
    term.writeln(
      "Type " +
        color(36, "help") +
        " for commands or " +
        color(36, "cat welcome.txt") +
        " to start.\n",
    );
    prompt();
    const back = (n: number) => (n ? "\x1b[" + n + "D" : "");
    function replace(next: string, pos = next.length) {
      term.write(back(cursor) + "\x1b[K" + next + back(next.length - pos));
      line = next;
      cursor = pos;
    }
    term.onData((data) => {
      if (data === "\x1b[A" || data === "\x1b[B") {
        if (index === shell.history.length) draft = line;
        index = Math.min(
          shell.history.length,
          Math.max(0, index + (data.endsWith("A") ? -1 : 1)),
        );
        replace(shell.history[index] ?? draft);
        return;
      }
      if (
        data === "\x1b[D" ||
        data === "\x1b[C" ||
        data === "\x1b[H" ||
        data === "\x1b[F"
      ) {
        const pos = data.endsWith("H")
          ? 0
          : data.endsWith("F")
            ? line.length
            : cursor + (data.endsWith("D") ? -1 : 1);
        if (pos >= 0 && pos <= line.length) replace(line, pos);
        return;
      }
      if (data === "\x1b[3~") {
        replace(line.slice(0, cursor) + line.slice(cursor + 1), cursor);
        return;
      }
      if (data.startsWith("\x1b")) return;
      if (data === "\t") {
        const matches = shell.complete(line);
        if (matches.length === 1)
          replace(
            line.slice(0, line.length - line.split(/\s/).pop()!.length) +
              matches[0] +
              (matches[0].endsWith("/") ? "" : " "),
          );
        else if (matches.length) {
          term.writeln("\n" + matches.join("  "));
          prompt();
          term.write(line);
          cursor = line.length;
        }
        return;
      }
      if (data === "\x7f") {
        if (cursor)
          replace(line.slice(0, cursor - 1) + line.slice(cursor), cursor - 1);
        return;
      }
      if (data === "\x0c") {
        term.clear();
        return;
      }
      if (data === "\r" || data === "\x03") {
        term.writeln(data === "\r" ? "" : "^C");
        if (data === "\r" && line.trim()) {
          const r = shell.run(line);
          if (r.clear) {
            term.write("\x1b[2J\x1b[H\x1b[3J");
          }
          if (r.output) term.write(r.status ? color(31, r.output) : r.output);
          submit.current(line, r.output, r.status);
        }
        line = draft = "";
        cursor = 0;
        index = shell.history.length;
        prompt();
        return;
      }
      const s = data
        .replace(/[\r\n]+/g, " ")
        .replace(/[\x00-\x1f\x7f-\x9f]/g, "");
      if (line.length + s.length > 4096) return;
      if (cursor === line.length) {
        term.write(s);
        line += s;
        cursor += s.length;
      } else
        replace(
          line.slice(0, cursor) + s + line.slice(cursor),
          cursor + s.length,
        );
    });
    return () => {
      observer.disconnect();
      term.dispose();
    };
  }, [session]);
  useEffect(() => {
    const term = session.term!;
    term.options.theme = {
      background: light ? "#fffaf8" : "#101216",
      foreground: light ? "#202630" : "#dfe3ea",
      cursor: light ? "#242936" : "#fafafa",
      green: light ? "#08784e" : "#71dfad",
      blue: light ? "#3257b8" : "#89afff",
      yellow: light ? "#b54b13" : "#ff9866",
      cyan: light ? "#00758a" : "#8bd9ff",
      red: "#ea626b",
      brightBlack: light ? "#657082" : "#949cae",
    };
    term.options.fontSize = font;
    if (active) term.focus();
  }, [light, font, active]);
  return <div className="absolute inset-0" ref={host} hidden={!active} />;
}
