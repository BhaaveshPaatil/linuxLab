import scenarios from "./scenarios.json" with { type: "json" };
import guides from "./guides.json" with { type: "json" };
export { scenarios };
export function walkthrough(id: string): string[][] {
  return (guides as Record<string, string[][]>)[id] ?? [];
}
import interview from "./lessons.json" with { type: "json" };
import extended from "./extended.json" with { type: "json" };
export { interview };
export const tracks = [...new Set(extended.map((l) => l.track))];
const catalog = [
  ...interview.map((l) => ({ ...l, track: l.title })),
  ...extended,
];
const lessons = tracks.flatMap((track) =>
  catalog.filter((l) => l.track === track),
);
import challenges from "./challenges.json" with { type: "json" };
import { home } from "../simulator/filesystem.ts";
import { incidents } from "./incidents.ts";
import { guide, type Shell } from "../simulator/shell.ts";
export { lessons, challenges };
export type Activity = (typeof lessons)[number] | (typeof challenges)[number];
export type Mode =
  "Explain" | "Practice" | "Lessons" | "Interview" | "Debug" | "Scenarios";

export function assess(task: Activity, shell: Shell) {
  return task.rules.map((rule) => {
    const [kind, path, ...rest] = rule.split(" ");
    const value = rest.join(" ");
    const node = shell.disk.nodes.get(home + "/" + path);
    const file = node && !node.dir;
    const name = "~/" + path;
    switch (kind) {
      case "index":
        return {
          label: "Package index refreshed",
          met: shell.disk.machine.refreshed,
        };
      case "package":
        return {
          label: path + " installed",
          met: shell.disk.machine.installed.has(path),
        };
      case "online":
        return {
          label: "Network interface up",
          met: shell.disk.machine.online,
        };
      case "running":
        return {
          label: path + " running",
          met: !!shell.disk.machine.units.get(path)?.pid,
        };
      case "enabled":
        return {
          label: path + " enabled",
          met: !!shell.disk.machine.units.get(path)?.enabled,
        };
      case "script":
        return {
          label: name + " executed successfully",
          met:
            shell.disk.machine.ran.has(home + "/" + path) &&
            shell.disk.machine.ran.get(home + "/" + path) === node?.data,
        };
      case "directory":
        return { label: name + " is a directory", met: !!node?.dir };
      case "file":
        return { label: name + " is a file", met: !!file };
      case "empty":
        return {
          label: name + " is an empty file",
          met: !!file && node.data === "",
        };
      case "text":
        return {
          label: name + " has the expected contents",
          met: !!file && node.data.replace(/\n$/, "") === value,
        };
      case "mode":
        return {
          label: name + " has mode " + value,
          met: node?.mode === value,
        };
      case "cwd":
        return {
          label: "Working in " + name,
          met: shell.cwd === home + "/" + path,
        };
      case "env":
        return { label: path + " = " + value, met: shell.env[path] === value };
      default:
        throw Error("Unknown rule " + kind);
    }
  });
}
export function day(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join("-");
}
export function streak(days: string[], now = new Date()) {
  const d = new Date(now);
  if (!days.includes(day(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.includes(day(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
export type Stats = {
  commands: string[];
  completed: string[];
  days: string[];
  seconds: number;
  answers: Record<string, { right: number; wrong: number }>;
};
export function empty(): Stats {
  return { commands: [], completed: [], days: [], seconds: 0, answers: {} };
}
export const key = "linuxlab.learning.v1";
export function restore(raw: string | null, legacy: string | null): Stats {
  try {
    const data = JSON.parse(raw || "{}");
    const list = (v: unknown): string[] =>
      Array.isArray(v)
        ? [...new Set(v.filter((x) => typeof x === "string"))]
        : [];
    const stats = empty();
    stats.commands = list(data.commands ?? JSON.parse(legacy || "[]")).filter(
      (c) => Object.hasOwn(guide, c),
    );
    stats.days = list(data.days);
    stats.completed = list(data.completed).filter(
      (id) =>
        [...lessons, ...challenges, ...incidents, ...scenarios].some(
          (t) => t.id === id,
        ) ||
        scenarios.some((q) => id === "scenario-" + q.guide) ||
        /^bonus-[a-z]{3,16}-(log|disk|service)-(600|640)$/.test(id),
    );
    if (Number.isSafeInteger(data.seconds) && data.seconds > 0)
      stats.seconds = data.seconds;
    for (const l of lessons) {
      const a = data.answers?.[l.id];
      if (
        a &&
        [a.right, a.wrong].every((x) => Number.isSafeInteger(x) && x >= 0)
      )
        stats.answers[l.id] = a;
    }
    return stats;
  } catch {
    return empty();
  }
}
export function update(
  stats: Stats,
  event: {
    commands?: string[];
    completed?: string;
    answer?: { id: string; correct: boolean };
  },
  today = day(),
) {
  const next = { ...stats, days: [...new Set([...stats.days, today])] };
  if (event.commands)
    next.commands = [...new Set([...stats.commands, ...event.commands])];
  if (event.completed && !stats.completed.includes(event.completed))
    next.completed = [...stats.completed, event.completed];
  if (event.answer) {
    const { id, correct } = event.answer;
    const counts = { ...(stats.answers[id] ?? { right: 0, wrong: 0 }) };
    if (correct) counts.right++;
    else counts.wrong++;
    next.answers = { ...stats.answers, [id]: counts };
  }
  return next;
}
export function summary(stats: Stats) {
  let right = 0,
    wrong = 0;
  const weak = lessons.filter((l) => {
    const a = stats.answers[l.id];
    if (!a) return false;
    right += a.right;
    wrong += a.wrong;
    return a.wrong > a.right;
  });
  const count = (items: Activity[]) =>
    items.filter((l) => stats.completed.includes(l.id)).length;
  const lessonCount = count(lessons),
    challengeCount = count(challenges);
  return {
    right,
    wrong,
    weak,
    lessonCount,
    challengeCount,
    percent: Math.round(
      (100 * (lessonCount + challengeCount)) /
        (lessons.length + challenges.length),
    ),
  };
}
