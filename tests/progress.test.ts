import test from "node:test";
import assert from "node:assert/strict";
import { empty, lessons } from "../client/src/learning/engine.ts";
import { decode, merge, reconcile } from "../client/src/learning/progress.ts";
const id = lessons[0].id;
const base = {
  revision: "a",
  generation: "one",
  stats: {
    ...empty(),
    commands: ["ls"],
    seconds: 30,
    answers: { [id]: { right: 2, wrong: 1 } },
  },
};
const local = {
  base,
  reset: false,
  stats: {
    ...base.stats,
    commands: ["ls", "pwd"],
    seconds: 40,
    answers: { [id]: { right: 3, wrong: 1 } },
  },
};
test("two devices add only new seconds and answers and union achievements", () => {
  const remote = {
    ...base,
    revision: "b",
    stats: {
      ...base.stats,
      commands: ["ls", "cd"],
      seconds: 35,
      answers: { [id]: { right: 2, wrong: 2 } },
    },
  };
  const next = reconcile(local, remote);
  assert.equal(next.stats.seconds, 45);
  assert.deepEqual(next.stats.commands, ["ls", "cd", "pwd"]);
  assert.deepEqual(next.stats.answers[id], { right: 3, wrong: 2 });
  assert.deepEqual(merge(next.stats, next.stats, next.stats), next.stats);
});
test("a cloud reset invalidates a stale tab", () => {
  const reset = { revision: "c", generation: "two", stats: empty() };
  assert.deepEqual(reconcile(local, reset).stats, empty());
  assert.deepEqual(
    reconcile({ ...local, reset: true, stats: empty() }, base).stats,
    empty(),
  );
});
test("lost write acknowledgement does not duplicate interview counts", () => {
  const pending = { ...base, revision: "p", stats: local.stats };
  const saved = decode(JSON.stringify({ ...local, pending }));
  assert.deepEqual(reconcile(saved, pending).stats, local.stats);
});
test("invalid account cache cannot inject commands or raw terminal contents", () => {
  assert.deepEqual(decode("{").stats, empty());
  assert.deepEqual(
    decode(
      JSON.stringify({
        stats: { commands: ["ls", "cat secret.txt"], raw: "secret" },
      }),
    ).stats,
    { ...empty(), commands: ["ls"] },
  );
});
