import { gradeLab } from "./labs";
import { useState, useEffect, useRef } from "react";
import { Example } from "../TutorReply";
import { interview, tracks } from "./engine";
import {
  Check,
  Circle,
  ArrowRight,
  List,
  ChevronLeft,
  ChevronRight,
  Trophy,
} from "lucide-react";
import { guide, type Shell } from "../simulator/shell";
import {
  lessons,
  scenarios,
  walkthrough,
  challenges,
  assess,
  empty,
  update,
  summary,
  streak,
  type Mode,
  type Activity,
} from "./engine";
import "./learning.css";
import { incidents, incidentFor } from "./incidents";
import { bonusTask, requestBonus } from "./bonus";

import { useProgress } from "./cloud";
import { Account } from "./Account";
export function useLearning() {
  const account = useProgress();
  const { stats, save, warning } = account;
  const [mode, setMode] = useState<Mode>("Explain");
  const [context, setContext] = useState<Activity>();
  const first = (set: Activity[]) =>
    Math.max(
      0,
      set.findIndex((a) => !stats.completed.includes(a.id)),
    );
  const [lesson, setLesson] = useState(() => first(lessons));
  const [challenge, setChallenge] = useState(() => first(challenges));

  const [round, setRound] = useState<string[]>([]);
  const active = useRef(0);
  const [bonus, setBonus] = useState<ReturnType<typeof bonusTask>>();
  const items =
    mode === "Lessons" ? lessons : bonus ? [...challenges, bonus] : challenges;
  const index = mode === "Lessons" ? lesson : challenge;
  const task =
    mode === "Lessons" || mode === "Practice" ? items[index] : undefined;
  function choose(value: Mode, keepTask = false) {
    setContext(keepTask ? task : undefined);
    setMode(value);
  }
  useEffect(() => {
    setRound([]);
    setBonus(undefined);
    setLesson(first(lessons));
    setChallenge(first(challenges));
    active.current = 0;
  }, [account.user?.id]);
  useEffect(() => {
    function mark() {
      active.current = Date.now();
    }
    window.addEventListener("pointerdown", mark);
    window.addEventListener("keydown", mark);
    const timer = setInterval(() => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - active.current < 60000
      )
        save((s) => ({ ...s, seconds: s.seconds + 5 }));
    }, 5000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pointerdown", mark);
      window.removeEventListener("keydown", mark);
    };
  }, []);
  function answer(choice: string) {
    const q = interview[round.length];
    if (!q) return;
    setRound([...round, choice]);
    save((s) =>
      update(s, { answer: { id: q.id, correct: choice === q.answer } }),
    );
  }
  function validate(shell: Shell, manual = false) {
    const solved = manual ? undefined : gradeLab(shell);
    if (solved) save((s) => update(s, { completed: solved }));
    const incident = incidentFor(shell.disk);
    if (incident && incident.checks(shell.disk).every(([, met]) => met))
      save((s) => update(s, { completed: incident.id }));
    const completed =
      task && assess(task, shell).every((c) => c.met) ? task.id : undefined;
    save((s) =>
      update(s, { commands: manual ? [] : shell.successful, completed }),
    );
  }
  function clear() {
    setBonus(undefined);
    save(empty());
    active.current = 0;
    setRound([]);
    choose("Explain");
    setLesson(0);
    setChallenge(0);
  }
  return {
    stats,
    mode,
    choose,
    items,
    index,
    task,
    tutorTask: task ?? context,
    validate,
    openLesson: (i: number) => {
      setLesson(i);
      choose("Lessons");
    },
    addBonus: (item: ReturnType<typeof bonusTask>) => {
      setBonus(item);
      setChallenge(challenges.length);
    },
    warning,
    account,
    clear,
    round,
    answer,
    retry: () => setRound([]),
    jump: mode === "Lessons" ? setLesson : setChallenge,
  };
}
type Learning = ReturnType<typeof useLearning>;

export function Study({
  learning: l,
  gemini,
  shell,
  focus,
}: {
  learning: Learning;
  gemini: boolean;
  shell: Shell;
  focus: () => void;
}) {
  const [list, setList] = useState(false);
  const [search, filter] = useState("");
  const matches = lessons.filter((item) =>
    [
      item.track,
      item.title,
      item.demo,
      item.solution,
      item.concept,
      ...walkthrough(item.id).flat(),
    ]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  const [generation, setGeneration] = useState("");
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  async function generate() {
    const controller = new AbortController();
    pending.current = controller;
    setGeneration("Generating…");
    try {
      const response = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: requestBonus }),
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(23000),
        ]),
      });
      if (!response.ok) throw Error();
      const item = bonusTask((await response.json()).answer);
      if (controller.signal.aborted) return;
      l.addBonus(item);
      setList(false);
      setGeneration("");
    } catch {
      if (!controller.signal.aborted)
        setGeneration(
          "Could not generate a drill. Try a built-in challenge or retry later.",
        );
    }
  }
  const [checked, check] = useState(false);
  const a = l.task!;
  const checks = assess(a, shell);
  const passed = checks.filter((c) => c.met).length;
  const complete = l.stats.completed.includes(a.id);
  const score = Math.round((passed / checks.length) * 100);
  const title = l.mode === "Lessons" ? "Lesson" : "Challenge";
  const position = l.index + 1;
  if (list)
    return (
      <div className="study">
        <button
          onClick={() => {
            pending.current?.abort();
            setGeneration("");
            setList(false);
          }}
        >
          <ChevronLeft />
          Back to activity
        </button>
        <h2>{title} library</h2>
        {l.mode === "Practice" && gemini && (
          <>
            <button
              className="primary"
              disabled={generation === "Generating…"}
              onClick={generate}
            >
              Generate bonus with Gemini
            </button>
            <p role="status">
              {generation ||
                "One optional drill at a time. Only a fixed prompt goes to Google."}
            </p>
          </>
        )}
        {l.mode === "Lessons" ? (
          <>
            <input
              type="search"
              className="library-search"
              aria-label="Search lessons"
              placeholder="Search topics or commands…"
              value={search}
              onChange={(e) => filter(e.target.value)}
            />
            <p>
              {matches.length} lessons · {tracks.length} topics
            </p>
            {tracks.map((track) => {
              const group = matches.filter((t) => t.track === track);
              if (!group.length) return null;
              return (
                <details
                  key={track}
                  open={!!search || lessons[l.index]?.track === track}
                >
                  <summary>
                    {lessons
                      .filter((t) => t.track === track)
                      .every((t) => l.stats.completed.includes(t.id)) && (
                      <Check className="done inline" aria-label="Completed" />
                    )}{" "}
                    {track} ·{" "}
                    {
                      group.filter((t) => l.stats.completed.includes(t.id))
                        .length
                    }
                    /{group.length}
                  </summary>
                  {group.map((item) => (
                    <button
                      className="library-row"
                      key={item.id}
                      aria-current={item.id === a.id}
                      onClick={() => {
                        l.jump(lessons.indexOf(item));
                        setList(false);
                        filter("");
                      }}
                    >
                      {l.stats.completed.includes(item.id) && (
                        <Check className="done" aria-label="Completed" />
                      )}
                      {item.title}
                      <ChevronRight />
                    </button>
                  ))}
                </details>
              );
            })}
            {!matches.length && (
              <button onClick={() => filter("")}>Clear search</button>
            )}
          </>
        ) : (
          l.items.map((item, i) => (
            <button
              key={item.id}
              className="library-row"
              disabled={generation === "Generating…"}
              aria-current={l.index === i}
              onClick={() => {
                l.jump(i);
                setList(false);
              }}
            >
              {!l.stats.completed.includes(item.id) && (
                <span>{String(i + 1).padStart(2, "0")}</span>
              )}
              {l.stats.completed.includes(item.id) && (
                <Check className="done" aria-label="Completed" />
              )}
              {item.title}
              <ChevronRight />
            </button>
          ))
        )}
      </div>
    );
  return (
    <div className="study">
      <div className="study-row">
        <span>
          {title} {position} / {l.items.length}
        </span>
        <button onClick={() => setList(true)}>
          <List />
          Browse all
        </button>
      </div>
      <h2>
        {complete && <Check className="done inline" aria-label="Completed" />}{" "}
        {a.title}
      </h2>
      {"concept" in a ? (
        <>
          <p>{a.concept}</p>

          {["AWS", "Docker", "Git", "Terraform", "Kubernetes"].includes(
            a.track,
          ) && (
            <p>
              {a.track} · Offline sample data. Use the example as shown. No
              external connection is made.
            </p>
          )}
          {!walkthrough(a.id).some(([cmd]) => cmd === a.demo) && (
            <Example value={a.demo} />
          )}
        </>
      ) : (
        <span className="level">{a.difficulty}</span>
      )}
      <p>{a.scenario}</p>
      {"concept" in a && (
        <details className="walkthrough" open>
          <summary>
            Command walkthrough · {walkthrough(a.id).length} steps
          </summary>
          <p>
            Run these in order in the simulator. Use a fresh tab if you want to
            keep your current files unchanged.
          </p>
          {walkthrough(a.id).map(([cmd, note], i) => (
            <div className="walk-step" key={cmd}>
              <p>
                <b>{i + 1}.</b> {note}
              </p>
              <Example value={cmd} />
            </div>
          ))}
        </details>
      )}
      <section className="exercise">
        <div className="study-row">
          <strong>Your task</strong>
          <span>
            {"difficulty" in a
              ? score + " / 100"
              : passed + " of " + checks.length}
          </span>
        </div>
        <p>{a.goal}</p>
        <div aria-live="polite">
          {checks.map((c) => (
            <div className={"criterion " + (c.met ? "done" : "")} key={c.label}>
              {c.met ? <Check /> : <Circle />}
              {c.label}
            </div>
          ))}
          {complete && (
            <strong className="done award">
              <Trophy size={16} />
              {title} completed{score !== 100 ? " previously" : ""}
            </strong>
          )}
          {checked && score !== 100 && (
            <p>Still needed — {checks.find((c) => !c.met)?.label}</p>
          )}
        </div>
        <div className="study-row">
          <button
            onClick={() => {
              check(true);
              l.validate(shell, true);
              focus();
            }}
          >
            Check work
          </button>
          <button onClick={focus}>
            Focus terminal <ArrowRight />
          </button>
        </div>
      </section>
      {"hint" in a && (
        <details>
          <summary>Hint</summary>
          <p>{a.hint}</p>
        </details>
      )}
      <details>
        <summary>Worked solution</summary>
        <p>Run one line at a time. Redirection can replace a file.</p>
        {a.solution.split("\n").map((line, i) => (
          <Example key={i} value={line} />
        ))}
        {"hint" in a && <p>{a.reason}</p>}
      </details>
      {"question" in a && (
        <details>
          <summary>Interview question</summary>
          <p>{a.question}</p>
          <details>
            <summary>Review answer</summary>
            <p>
              {a.answer}. {a.reason}
            </p>
          </details>
        </details>
      )}
      <div className="study-row study-nav">
        <button disabled={l.index === 0} onClick={() => l.jump(l.index - 1)}>
          <ChevronLeft />
          Previous
        </button>
        {position < l.items.length ? (
          <button className="primary" onClick={() => l.jump(position)}>
            Next {title.toLowerCase()}
            <ArrowRight />
          </button>
        ) : (
          <button
            className="primary"
            onClick={() =>
              l.choose(l.mode === "Lessons" ? "Practice" : "Interview")
            }
          >
            {l.mode === "Lessons" ? "Practice" : "Interview"} <ArrowRight />
          </button>
        )}
      </div>
    </div>
  );
}

export function Interview({ learning: l }: { learning: Learning }) {
  const lessons = interview;
  const [index, move] = useState(Math.min(l.round.length, lessons.length));
  const current = lessons[index];
  const selection = l.round[index];
  const score = l.round.filter(
    (choice, i) => choice === lessons[i].answer,
  ).length;
  if (!current)
    return (
      <div className="study">
        <Trophy className="done" />
        <h2>Interview complete</h2>
        <p>
          {score} correct out of {lessons.length}
        </p>
        {lessons.map(
          (q, i) =>
            l.round[i] !== q.answer && (
              <details key={q.id}>
                <summary>{q.title}</summary>
                <p>{q.question}</p>
                <strong>{q.answer}</strong>
                <p>{q.reason}</p>
              </details>
            ),
        )}
        <button
          className="primary"
          onClick={() => {
            l.retry();
            move(0);
          }}
        >
          Start another round
        </button>
      </div>
    );
  return (
    <div className="study" key={index}>
      <div className="study-row">
        Question {index + 1} / {lessons.length}
        <span>{score} correct</span>
      </div>
      <progress max={lessons.length} value={l.round.length} />
      <p>{current.title}</p>
      <h2>{current.question}</h2>
      {current.options.map((choice, i) => (
        <button
          className={
            "choice " +
            (selection
              ? choice === current.answer
                ? "correct"
                : choice === selection
                  ? "wrong"
                  : ""
              : "")
          }
          key={choice}
          disabled={!!selection}
          onClick={() => l.answer(choice)}
        >
          <span>{"ABC"[i]}</span>
          {choice}
        </button>
      ))}
      {selection && (
        <div role="status">
          <strong>
            {selection === current.answer ? "Correct" : "Review this answer"}
          </strong>
          <p>
            {current.answer}. {current.reason}
          </p>
          <button className="primary" onClick={() => move(index + 1)}>
            {index + 1 === lessons.length ? "View results" : "Next question"}
            <ArrowRight />
          </button>
        </div>
      )}
    </div>
  );
}

export function Dashboard({ learning: l }: { learning: Learning }) {
  const { stats: s } = l;
  const { right, wrong, weak, lessonCount, challengeCount, percent } =
    summary(s);
  const minutes = Math.floor(s.seconds / 60);
  return (
    <div className="dashboard">
      <Account key={l.account.user?.id ?? "guest"} account={l.account} />
      <h2>{percent}% of activities completed</h2>
      <progress
        value={lessonCount + challengeCount}
        max={lessons.length + challenges.length}
      />
      <div className="metrics">
        {Object.entries({
          Lessons: lessonCount + " / " + lessons.length,
          Scenarios:
            scenarios.filter((q) => s.completed.includes(q.id)).length +
            " / " +
            scenarios.length,
          Challenges: challengeCount + " / " + challenges.length,
          Commands: s.commands.length + " / " + Object.keys(guide).length,
          "Practice streak": streak(s.days) + " days",
          "Active time": minutes + "m " + (s.seconds % 60) + "s",
          "Interview accuracy":
            right + wrong
              ? Math.round((100 * right) / (right + wrong)) + "%"
              : "—",
        }).map(([name, value]) => (
          <div key={name}>
            <small>{name}</small>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <details>
        <summary>
          Debugging ·{" "}
          {incidents.filter((i) => s.completed.includes(i.id)).length} /{" "}
          {incidents.length} solved
        </summary>
        {incidents.map((i) => (
          <div className="criterion" key={i.id}>
            {s.completed.includes(i.id) ? (
              <Check className="done" />
            ) : (
              <Circle />
            )}
            {i.title}
          </div>
        ))}
      </details>
      <h3>Interview history</h3>
      <p>
        {right} correct · {wrong} incorrect
      </p>
      {s.completed.some((id) => id.startsWith("bonus-")) && (
        <p>
          Bonus drills completed ·{" "}
          {s.completed.filter((id) => id.startsWith("bonus-")).length}
        </p>
      )}
      <h3>Topics to review</h3>
      <p>
        {weak.length
          ? weak.map((q) => q.title).join(" · ")
          : right + wrong
            ? "No topics with more misses than correct answers."
            : "Answer interview questions to identify weak topics."}
      </p>
      <details>
        <summary>Completed activities</summary>
        {[...lessons, ...challenges, ...incidents, ...scenarios]
          .filter((t) => s.completed.includes(t.id))
          .map((t) => (
            <div className="criterion done" key={t.id}>
              <Check />
              {t.title}
            </div>
          ))}
        {scenarios
          .filter((q) => s.completed.includes("scenario-" + q.guide))
          .map((q) => (
            <div key={q.id} className="criterion done">
              <Check />
              {q.title} (previous quiz)
            </div>
          ))}
        {!s.completed.length && <p>Try your first lesson.</p>}
      </details>
      <details>
        <summary>Commands practised</summary>
        <p>
          {s.commands.join(", ") || "Run a command in the terminal to begin."}
        </p>
      </details>
      {l.warning && (
        <p>
          Local storage is unavailable. Progress is limited to this session.
        </p>
      )}
    </div>
  );
}
