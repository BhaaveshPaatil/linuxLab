import { useEffect, useRef, useState } from "react";
import { sensitive } from "../../shared/privacy";
import { guide } from "./simulator/shell";

type Message = { user?: boolean; text: string; cmd?: string; source?: string };
export function useTutor(tabId: number, profile: string, task?: string) {
  const [model, setModel] = useState("");
  const [messages, chat] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const active = useRef<AbortController | null>(null);
  const history = useRef<string[]>([]);
  const recent = useRef<string[]>([]);
  const cache = useRef(new Map<string, string>());
  useEffect(() => {
    fetch("/api/tutor")
      .then((r) => r.json())
      .then((s) => {
        if (s.enabled) setModel(s.model);
      })
      .catch(() => {});
  }, []);
  function reset() {
    active.current?.abort();
    active.current = null;
    history.current = [];
    recent.current = [];
    cache.current.clear();
    chat([]);
    setBusy(false);
  }
  useEffect(reset, [tabId]);
  function record(line: string, status: number, output: string, cwd: string) {
    const [cmd, ...args] = line.trim().split(/\s+/);
    const name = Object.hasOwn(guide, cmd) ? cmd : "unknown command";
    const flags = args
      .filter((v) => /^-[alnrifpcwv]{1,3}$/.test(v))
      .slice(0, 3);
    const error = [
      "Permission denied",
      "No such file or directory",
      "File exists",
      "Not a directory",
      "Is a directory",
      "unsupported option",
      "command not found",
    ].find((e) => status && output.includes(e));
    const dir = ["/", "/home/student", "/tmp", "/etc", "/var/log"].includes(cwd)
      ? cwd
      : "custom directory";
    recent.current = [
      ...recent.current.slice(-3),
      [name, ...flags, "exit", status, error || "", "cwd", dir].join(" "),
    ];
  }
  async function ask(question: string, fallback: string) {
    if (active.current) return;
    chat((m) => [...m, { user: true, text: question }]);
    const local = (source: string) =>
      chat((m) => [...m, { text: fallback, source }]);
    if (sensitive(question)) {
      local("Possible credential · kept offline");
      return;
    }
    if (!model) {
      local("Offline guide");
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    const context = [
      ...recent.current,
      profile + " · " + (task ? "Practice: " + task : "Explain mode"),
    ];
    const body = JSON.stringify({
      question,
      context,
      history: history.current,
    });
    try {
      let answer = cache.current.get(body);
      if (!answer) {
        const response = await fetch("/api/tutor", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(23000),
          ]),
        });
        if (!response.ok) {
          local(
            response.status === 429
              ? "Request limit reached · try again later"
              : response.status === 424
                ? "Check your Gemini key or model"
                : response.status === 422
                  ? "Possible credential · kept offline"
                  : "Gemini unavailable · offline guide",
          );
          return;
        }
        const data = await response.json();
        if (typeof data.answer !== "string" || !data.answer.trim())
          throw Error();
        answer = String(data.answer);
        if (controller.signal.aborted) return;
        if (cache.current.size >= 20) cache.current.clear();
        cache.current.set(body, answer);
      }
      history.current = [
        ...history.current.slice(-4),
        "Student: " + question.slice(0, 1400),
        "Tutor: " + answer.slice(0, 1400),
      ];
      chat((m) => [...m, { text: answer, source: "Gemini" }]);
    } catch {
      if (!controller.signal.aborted)
        local("Gemini unavailable · offline guide");
    } finally {
      if (active.current === controller) {
        active.current = null;
        setBusy(false);
      }
    }
  }
  return { model, messages, chat, busy, reset, record, ask };
}
