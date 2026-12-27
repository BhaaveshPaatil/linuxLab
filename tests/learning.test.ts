import test from "node:test";
import assert from "node:assert/strict";
import {
  lessons,
  challenges,
  assess,
  update,
  restore,
  empty,
  streak,
  summary,
} from "../client/src/learning/engine.ts";
import { Shell } from "../client/src/simulator/shell.ts";
import { Disk } from "../client/src/simulator/filesystem.ts";
import { bonusTask } from "../client/src/learning/bonus.ts";

test("bonus drills use bounded parameters and local grading", () => {
  for (const report of ["disk", "service", "log"]) {
    const task = bonusTask(
      JSON.stringify({ project: "quartz", report, mode: "640" }),
    );
    const shell = new Shell();
    for (const cmd of task.solution.split("\n"))
      assert.equal(shell.run(cmd).status, 0);
    assert.ok(assess(task, shell).every((c) => c.met));
    const stats = update(empty(), { completed: task.id });
    assert.deepEqual(restore(JSON.stringify(stats), null), stats);
    assert.equal(summary(stats).percent, 0);
  }
  for (const project of ["a/../b", "untrusted; echo text", "test\n", ""])
    assert.throws(() =>
      bonusTask(JSON.stringify({ project, report: "log", mode: "600" })),
    );
  assert.throws(() => bonusTask("invalid"));
});

for (const task of [...lessons, ...challenges])
  test(task.title, () => {
    for (const profile of ["Linux", "Ubuntu"] as const) {
      const s = new Shell(new Disk(profile));
      s.run("cd /tmp");
      assert.ok(!assess(task, s).every((c) => c.met));
      if ("demo" in task) {
        if ("options" in task && Array.isArray(task.options))
          assert.ok(task.options.includes(task.answer));
        if ("options" in task && Array.isArray(task.options))
          assert.equal(new Set(task.options).size, 3);
        assert.equal(s.run(task.demo).status, 0);
      }
      for (const line of task.solution.split("\n")) {
        const r = s.run(line);
        assert.equal(r.status, 0, r.output);
      }
      assert.deepEqual(
        assess(task, s).filter((c) => !c.met),
        [],
      );
    }
  });
test("checks state across equivalent solutions and detects regressions", () => {
  const s = new Shell();
  s.run('echo "mkdir -p ~/ops/logs"');
  assert.equal(assess(challenges[0], s)[0].met, false);
  s.run('mkdir ops && cd ops && mkdir logs && echo -n "" > logs/today.log');
  assert.ok(assess(challenges[0], s).every((c) => c.met));
  s.run("echo test >> logs/today.log");
  assert.ok(!assess(challenges[0], s).every((c) => c.met));
  assert.deepEqual(s.successful, ["echo"]);
});
test("migration, streak, scoring, repeated awards, persistence and reset", () => {
  const s = restore(null, '["pwd","ls","pwd","fake"]');
  assert.deepEqual(s.commands, ["pwd", "ls"]);
  const a = update(
    s,
    { completed: "identity", answer: { id: "identity", correct: false } },
    "2026-1-31",
  );
  const b = update(
    a,
    { completed: "identity", answer: { id: "logs", correct: true } },
    "2026-2-1",
  );
  assert.equal(streak(b.days, new Date(2026, 1, 2)), 2);
  assert.equal(streak(b.days, new Date(2026, 1, 3)), 0);
  assert.deepEqual(restore(JSON.stringify(b), null), b);
  assert.deepEqual(summary(b), {
    lessonCount: 1,
    challengeCount: 0,
    right: 1,
    wrong: 1,
    weak: [lessons[0]],
    percent: 2,
  });
  assert.deepEqual(restore("invalid", null), empty());
  assert.deepEqual(summary(empty()).weak, []);
});
