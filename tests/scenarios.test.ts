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
    assert.equal(new Set(s.options).size, 3);
    assert.ok(s.options.includes(s.answer));
    const result = update(empty(), { completed: s.id });
    assert.deepEqual(restore(JSON.stringify(result), null), result);
  }
});
