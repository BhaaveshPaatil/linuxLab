import { useState } from "react";
import { Check, ChevronRight, List, ArrowRight } from "lucide-react";
import { Example } from "../TutorReply";
import { scenarios, lessons } from "./engine";

export function Scenarios({
  completed,
  solve,
  openLesson,
}: {
  completed: string[];
  solve: (id: string) => void;
  openLesson: (index: number) => void;
}) {
  const [current, select] = useState<number>();
  const [choice, pick] = useState("");
  const count = scenarios.filter((s) => completed.includes(s.id)).length;
  function show(i?: number) {
    pick("");
    select(i);
  }
  const status = (
    <span>
      {count} / {scenarios.length} solved
    </span>
  );
  if (current === undefined)
    return (
      <div className="study" key="list">
        <div className="study-row">{status}</div>
        <h2>Scenario-based questions</h2>
        <p>
          Choose the best next command for each situation. Answers are checked
          here. Nothing runs on your machine.
        </p>
        <progress
          value={count}
          max={scenarios.length}
          aria-label="Scenarios solved"
        />
        {scenarios.map((s, i) => (
          <button key={s.id} className="library-row" onClick={() => show(i)}>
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
  const q = scenarios[current],
    correct = choice === q.answer;
  const index = lessons.findIndex((l) => l.id === q.guide);
  const next = scenarios.findIndex(
    (s, i) => i > current && !completed.includes(s.id),
  );
  return (
    <div className="study" key={q.id}>
      <div className="study-row">
        {status}
        <button onClick={() => show()}>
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
      <p>{q.question}</p>
      {q.options.map((cmd, i) => (
        <button
          key={cmd}
          className={
            "choice scenario-option " +
            (choice === cmd ? (correct ? "correct" : "wrong") : "")
          }
          disabled={correct}
          onClick={() => {
            pick(cmd);
            if (cmd === q.answer) solve(q.id);
          }}
        >
          <span>{String.fromCharCode(65 + i)}</span>
          {cmd}
        </button>
      ))}
      <div aria-live="polite">
        {choice &&
          (correct ? (
            <section className="exercise">
              <strong className="done award">
                <Check />
                Correct
              </strong>
              <p>{q.reason}</p>
              <Example value={q.answer} />
            </section>
          ) : (
            <p>Try another option. {q.reason}</p>
          ))}
      </div>
      <div className="study-row study-nav">
        <button onClick={() => openLesson(index)}>Review lesson</button>
        {correct && (
          <button
            className="primary"
            onClick={() => show(next < 0 ? undefined : next)}
          >
            {next < 0 ? "All scenarios" : "Next unsolved"}
            <ArrowRight />
          </button>
        )}
      </div>
    </div>
  );
}
