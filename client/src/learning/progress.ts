import { empty, restore, type Stats } from "./engine.ts";

export type Row = { revision: string; generation: string; stats: Stats };
export type Snapshot = {
  base: Row | null;
  stats: Stats;
  reset: boolean;
  pending?: Row;
};
export function decode(raw: string | null): Snapshot {
  try {
    const data = JSON.parse(raw || "{}");
    const base =
      data.base &&
      typeof data.base.revision === "string" &&
      typeof data.base.generation === "string"
        ? {
            ...data.base,
            stats: restore(JSON.stringify(data.base.stats), null),
          }
        : null;
    return {
      base,
      pending: data.pending?.revision
        ? {
            ...data.pending,
            stats: restore(JSON.stringify(data.pending.stats), null),
          }
        : undefined,
      stats: restore(JSON.stringify(data.stats), null),
      reset: data.reset === true,
    };
  } catch {
    return { base: null, stats: empty(), reset: false };
  }
}
export function merge(
  local: Stats,
  remote: Stats,
  base: Stats = empty(),
): Stats {
  const union = (a: string[], b: string[]) => [...new Set([...a, ...b])];
  const answers = { ...remote.answers };
  for (const [id, counts] of Object.entries(local.answers)) {
    const old = base.answers[id],
      current = remote.answers[id];
    answers[id] = {
      right:
        (current?.right ?? 0) + Math.max(0, counts.right - (old?.right ?? 0)),
      wrong:
        (current?.wrong ?? 0) + Math.max(0, counts.wrong - (old?.wrong ?? 0)),
    };
  }
  return {
    commands: union(remote.commands, local.commands),
    completed: union(remote.completed, local.completed),
    days: union(remote.days, local.days),
    seconds: remote.seconds + Math.max(0, local.seconds - base.seconds),
    answers,
  };
}
export function reconcile(local: Snapshot, remote: Row | null): Snapshot {
  // A write may have committed even when its response was lost.
  if (remote && local.pending?.revision === remote.revision)
    return { base: remote, stats: local.stats, reset: local.reset };
  if (remote && local.base && remote.generation !== local.base.generation)
    return { base: remote, stats: remote.stats, reset: false };
  if (
    local.pending &&
    local.base &&
    local.pending.generation !== local.base.generation
  )
    return { ...local, base: remote, reset: true, pending: undefined };
  if (!remote || local.reset) return { ...local, base: remote };
  return {
    base: remote,
    stats: merge(local.stats, remote.stats, local.base?.stats),
    reset: false,
  };
}
