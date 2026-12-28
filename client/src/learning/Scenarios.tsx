import { useState } from "react";
import {
  Check,
  ChevronRight,
  List,
  ArrowRight,
  Circle,
  Lightbulb,
} from "lucide-react";
import { Example } from "../TutorReply";
import { scenarios, lessons } from "./engine";
import { attemptFor, goalMet, type Lab } from "./labs";
import type { Shell } from "../simulator/shell";

export function Scenarios({
  completed,
  shell,
  start,
  focus,
  openLesson,
}: {
  completed: string[];
  shell: Shell;
  start: (lab: Lab) => void;
  focus: () => void;
  openLesson: (index: number) => void;
}) {
  const a = attemptFor(shell.disk);
  const [list, browse] = useState(false);
  const [revealed, reveal] = useState("");
  const count = scenarios.filter((s) => completed.includes(s.id)).length;
  const status = (
    <span>
      {count} / {scenarios.length} solved
    </span>
  );
  if (!a || list)
    return (
      <div className="study" key="list">
        <div className="study-row">
          {status}
          {a && <button onClick={() => browse(false)}>Resume scenario</button>}
        </div>
        <h2>Terminal scenarios</h2>
        <p>
          Choose a case to open a fresh simulator tab. Run commands in the
          terminal. Each step is checked automatically.
        </p>
        <progress
          value={count}
          max={scenarios.length}
          aria-label="Scenarios solved"
        />
        {scenarios.map((s, i) => (
          <button
            key={s.id}
            className="library-row"
            onClick={() => {
              if (s === a?.lab) browse(false);
              else start(s);
            }}
          >
            {completed.includes(s.id) ? (
              <Check className="done" aria-label="Completed" />
            ) : (
              <span>{String(i + 1).padStart(2, "0")}</span>
            )}
            {s.title}
            <ChevronRight />
          </button>
        ))}
      </div>
    );
  const q = a.lab,
    goal = goalMet(shell, a),
    done = a.inspected && goal && completed.includes(q.id);
  const next = scenarios.find((s) => !completed.includes(s.id));
  const step = a.inspected ? "resolve" : "inspect";
  const hint = a.inspected ? q.tip : q.hint;
  const solution = a.inspected ? q.last : q.first;
  return (
    <div className="study" key={q.id}>
      <div className="study-row">
        {status}
        <button onClick={() => browse(true)}>
          <List />
          All scenarios
        </button>
      </div>
      <h2>
        {completed.includes(q.id) && (
          <Check className="done inline" aria-label="Completed" />
        )}{" "}
        {q.title}
      </h2>
      <p>{q.brief}</p>
      <section className="exercise" aria-live="polite">
        <strong>{done ? "Scenario solved" : "Terminal checklist"}</strong>
        {[
          { met: a.inspected, label: q.inspect },
          { met: goal, label: q.goal },
        ].map(({ met, label }) => (
          <div className={"criterion " + (met ? "done" : "")} key={label}>
            {met ? <Check /> : <Circle />}
            {label}
          </div>
        ))}
        {!done && (
          <p>
            {a.failed
              ? "The command failed. Check the terminal error and try again."
              : a.attempts
                ? "Next step: " + (a.inspected ? q.goal : q.inspect)
                : "Run your first command to begin."}
          </p>
        )}
        {done ? (
          <div className="study-row">
            <button onClick={() => start(q)}>Try again</button>
            {next && (
              <button className="primary" onClick={() => start(next)}>
                Next unsolved
                <ArrowRight />
              </button>
            )}
          </div>
        ) : (
          <div className="study-row">
            <button onClick={focus}>
              Focus terminal
              <ArrowRight />
            </button>
            <button onClick={() => reveal(step)}>
              <Lightbulb />
              Show hint
            </button>
          </div>
        )}
      </section>
      {!done && (revealed === step || a.attempts >= 3) && (
        <div key={step}>
          <h3>Hint</h3>
          <p>{hint}</p>
          <details>
            <summary>Show example commands</summary>
            {solution.split("\n").map((cmd) => (
              <Example key={cmd} value={cmd} />
            ))}
          </details>
        </div>
      )}
      <div className="study-row study-nav">
        <button
          onClick={() => openLesson(lessons.findIndex((l) => l.id === q.guide))}
        >
          Review lesson
        </button>
        {!done && <button onClick={() => start(q)}>Retry in new tab</button>}
      </div>
    </div>
  );
}
