import {
  startLab,
  observeLab,
  gradeLab,
  attemptFor,
} from "../client/src/learning/labs.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {
  lessons,
  scenarios,
  walkthrough,
  empty,
  update,
  restore,
  assess,
} from "../client/src/learning/engine.ts";
import { Shell } from "../client/src/simulator/shell.ts";
import { Disk } from "../client/src/simulator/filesystem.ts";
for (const lesson of lessons)
  test("Walkthrough and task: " + lesson.id, () => {
    const steps = walkthrough(lesson.id);
    assert.ok(new Set(steps.map(([cmd]) => cmd)).size >= 5);
    for (const profile of ["Linux", "Ubuntu"] as const) {
      const shell = new Shell(new Disk(profile));
      for (const cmd of [
        lesson.demo,
        ...steps.map(([cmd]) => cmd),
        ...lesson.solution.split("\n"),
      ]) {
        const r = shell.run(cmd);
        assert.equal(r.status, 0, profile + " " + cmd + " " + r.output);
      }
      assert.ok(assess(lesson, shell).every((c) => c.met));
    }
  });
test("Each scenario links to a lesson and keeps its completion after restore", () => {
  assert.equal(new Set(scenarios.map((s) => s.id)).size, scenarios.length);
  for (const s of scenarios) {
    assert.ok(lessons.some((l) => l.id === s.guide));
    const result = update(empty(), { completed: s.id });
    assert.deepEqual(restore(JSON.stringify(result), null), result);
  }
});

for (const q of scenarios)
  test("Terminal case: " + q.id, () => {
    for (const profile of ["Linux", "Ubuntu"] as const) {
      const shell = new Shell(startLab(q, profile));
      observeLab(shell);
      const run = (c: string) => {
        let r = shell.run(c);
        assert.equal(r.status, 0, c + " " + r.output);
        return gradeLab(shell);
      };
      assert.equal(run("echo student"), undefined);
      assert.equal(run(q.first), undefined);
      assert.ok(attemptFor(shell.disk)?.inspected, q.first);
      let solved;
      for (const c of q.last.split("\n")) solved = run(c);
      assert.equal(solved, q.id);
      assert.equal(attemptFor(new Disk(profile)), undefined);
    }
  });
test("Quiz history stays distinct from hands-on credit", () => {
  const stats = restore(
    JSON.stringify({ completed: ["scenario-identity"] }),
    null,
  );
  assert.deepEqual(stats.completed, ["scenario-identity"]);
  assert.ok(!scenarios.some((s) => stats.completed.includes(s.id)));
});
