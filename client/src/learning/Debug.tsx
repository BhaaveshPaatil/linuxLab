import { useState } from "react";
import { Bug, Check, Circle, ChevronRight, List } from "lucide-react";
import { incidents, incidentFor, type Incident } from "./incidents";
import type { Disk } from "../simulator/filesystem";
export function Debug({
  disk,
  completed,
  start,
  focus,
}: {
  disk: Disk;
  completed: string[];
  start: (i: Incident) => void;
  focus: () => void;
}) {
  const [list, browse] = useState(false);
  const item = incidentFor(disk);
  if (!item || list)
    return (
      <div className="study">
        <div className="study-row">
          <span>
            {incidents.filter((i) => completed.includes(i.id)).length} /{" "}
            {incidents.length} solved
          </span>
          {item && (
            <button onClick={() => browse(false)}>Back to incident</button>
          )}
        </div>
        <h2>Choose an incident</h2>
        <p>
          Each case opens a new simulation tab. Inspect the symptoms, fix the
          problem and verify the result.
        </p>
        {incidents.map((i) => (
          <button className="library-row" key={i.id} onClick={() => start(i)}>
            {completed.includes(i.id) ? <Check className="done" /> : <Bug />}
            {i.title}
            <span>{i.level}</span>
            <ChevronRight />
          </button>
        ))}
      </div>
    );
  const checks = item.checks(disk);
  const solved = checks.every(([, ok]) => ok);
  return (
    <div className="study">
      <div className="study-row">
        <span>{item.level}</span>
        <button onClick={() => browse(true)}>
          <List />
          All incidents
        </button>
      </div>
      <h2>{item.title}</h2>
      <p>{item.symptom}</p>
      <h3>Start investigating</h3>
      <code>{item.inspect}</code>
      <section className="exercise" aria-live="polite">
        <div className="study-row">
          <strong>{solved ? "Incident resolved" : "Recovery checklist"}</strong>
          <span>
            {checks.filter(([, ok]) => ok).length} / {checks.length}
          </span>
        </div>
        {checks.map(([label, met]) => (
          <div key={label} className={"criterion " + (met ? "done" : "")}>
            {met ? <Check /> : <Circle />}
            {label}
          </div>
        ))}
        <button onClick={focus}>Focus terminal</button>
      </section>
      <details>
        <summary>Hint</summary>
        <p>{item.hint}</p>
      </details>
      <details>
        <summary>Worked solution</summary>
        <p>Run one line at a time in the incident tab.</p>
        <code>{item.solution}</code>
      </details>
      <div className="study-row study-nav">
        <button onClick={() => start(item)}>Retry in new tab</button>
        <button className="primary" onClick={() => browse(true)}>
          More cases
          <ChevronRight />
        </button>
      </div>
    </div>
  );
}
