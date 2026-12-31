import aman from "./aman.png";
import { attemptFor, observeLab, startLab } from "./learning/labs";
import { Scenarios } from "./learning/Scenarios";
import { ClipboardPaste } from "lucide-react";
import { capturePaste, commandText, pasteClipboard } from "./paste";
import { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Terminal,
  Bug,
  ListChecks,
  Server,
  FileCode2,
  Settings2,
  Sun,
  Moon,
  Plus,
  X,
  Maximize,
  Minimize,
  RotateCcw,
  Eraser,
  Sparkles,
  ArrowUp,
  ArrowUpRight,
  PanelRight,
  PanelLeft,
  Target,
  Disc3,
  BookOpen,
  Folder,
  SquarePen,
  ChartNoAxesColumn,
  UserRound,
  Monitor,
  Check,
} from "lucide-react";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./style.css";
import { Shell, guide } from "./simulator/shell";
import { Disk, profiles, type Profile } from "./simulator/filesystem";
import { Console, type Session } from "./Terminal";
import { Debug } from "./learning/Debug";
import { ScriptEditor } from "./ScriptEditor";
import { TutorReply } from "./TutorReply";
import { Live } from "./live/Live";
import { prepare, incidentFor } from "./learning/incidents";

const make = (id: number, shell = new Shell()): Session => {
  observeLab(shell);
  return { id, shell };
};
import { useLearning, Study, Interview, Dashboard } from "./learning/Learning";
import type { Mode } from "./learning/engine";
import { GraduationCap, MessagesSquare } from "lucide-react";
import { useTutor } from "./useTutor";
import { flushSync } from "react-dom";
import type { LucideIcon } from "lucide-react";

function Segments<T extends string>({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: [T, LucideIcon][];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div
      className="segments"
      role="radiogroup"
      aria-label={label}
      style={{
        gridTemplateColumns: "repeat(" + items.length + ", minmax(0,1fr))",
      }}
    >
      <span
        aria-hidden="true"
        className="slider"
        style={{
          width: "calc((100% - 6px) / " + items.length + ")",
          transform:
            "translateX(" +
            items.findIndex(([name]) => name === value) * 100 +
            "%)",
        }}
      />
      {items.map(([name, Icon]) => (
        <label key={name}>
          <input
            type="radio"
            name={label}
            value={name}
            checked={value === name}
            onChange={() => onChange(name)}
          />
          <Icon aria-hidden="true" size={15} />
          {name}
        </label>
      ))}
    </div>
  );
}

function App() {
  const [tabs, setTabs] = useState(() => [make(1)]);
  const [id, select] = useState(1),
    seq = useRef(1);
  const tab = tabs.find((t) => t.id === id)!;
  const [light, theme] = useState(false),
    [font, resize] = useState(15),
    [auto, toggle] = useState(true);
  const [pane, show] = useState("both"),
    [width, split] = useState(35);
  const [query, edit] = useState("");
  const learning = useLearning();
  const { mode, task, stats, tutorTask } = learning;
  const [script, setScript] = useState<string>();
  function insertCommand(raw: string) {
    const text = commandText(raw, (value) => {
      setScript(value);
      open("Script editor");
    });
    if (text) {
      tab.term?.paste(text);
      tab.term?.focus();
    }
  }
  const [modal, open] = useState("");
  const {
    messages,
    chat,
    model,
    record,
    reset,
    busy,
    ask: askTutor,
  } = useTutor(
    id,
    profiles[tab.shell.disk.profile].label,
    tutorTask?.goal ??
      attemptFor(tab.shell.disk)?.lab.goal ??
      incidentFor(tab.shell.disk)?.symptom,
  );
  const end = useRef<HTMLDivElement>(null),
    workspace = useRef<HTMLElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [messages]);

  function focusTerminal() {
    if (pane !== "both") flushSync(() => show("both"));
    tab.term?.focus();
  }
  function addTab(profile: Profile, disk = new Disk(profile)) {
    const next = make(++seq.current, new Shell(disk));
    setTabs([...tabs, next]);
    select(next.id);
  }
  function restart(factory = false) {
    const next = make(
      ++seq.current,
      new Shell(factory ? new Disk(tab.shell.disk.profile) : tab.shell.disk),
    );
    setTabs(tabs.map((t) => (t === tab ? next : t)));
    select(next.id);
    open("");
  }
  function submit(line: string, output: string, status: number) {
    record(line, status, output, tab.shell.cwd);
    const c = line.trim().split(/\s/)[0];
    learning.validate(tab.shell);
    if (auto)
      chat((m) => [
        ...m,
        {
          cmd: line,
          text:
            (status
              ? (output.trim().slice(-180) || "Exit status " + status) + "\n"
              : "") +
            (Object.hasOwn(guide, c)
              ? guide[c]
              : "Type help to see the commands available in this simulator."),
        },
      ]);
  }
  function ask(q: string) {
    if (!q.trim()) return;
    const cmd = q
      .toLowerCase()
      .split(/[^a-z0-9_]+/)
      .find((k) => Object.hasOwn(guide, k));
    const text = cmd
      ? guide[cmd]
      : /pipe/i.test(q)
        ? "A pipe sends output into another command. Try ls | wc -w."
        : /director|folder/i.test(q)
          ? guide.mkdir
          : /file/i.test(q)
            ? guide.touch
            : /hint/i.test(q) && tutorTask
              ? "hint" in tutorTask
                ? tutorTask.hint
                : tutorTask.demo
              : "My offline guide covers commands, pipes, files and directories. Ask about a command like ls or grep.";
    void askTutor(q.trim(), text);
    edit("");
  }
  const total = Object.keys(guide).length;
  return (
    <div className={"app " + (light ? "light" : "")}>
      <header className="flex items-center gap-3">
        <div className="brand flex items-center gap-2">
          <b>
            <Terminal size={21} />
          </b>
          LinuxLab
        </div>
        <span className="sep" />
        <span className="status flex items-center gap-2">
          <i />
          Simulation
        </span>
        <div className="selectors">
          <Segments<Profile>
            label="Linux environment"
            items={[
              ["Ubuntu", Disc3],
              ["Linux", Terminal],
            ]}
            value={tab.shell.disk.profile}
            onChange={(profile) => {
              const existing = [...tabs]
                .reverse()
                .find((t) => t.shell.disk.profile === profile);
              if (existing) select(existing.id);
              else addTab(profile);
            }}
          />
          <Segments<Mode>
            label="Learning mode"
            items={[
              ["Explain", BookOpen],
              ["Practice", Target],
              ["Lessons", GraduationCap],
              ["Interview", MessagesSquare],
              ["Debug", Bug],
              ["Scenarios", ListChecks],
            ]}
            value={mode}
            onChange={(value) => {
              learning.choose(value);
              show("both");
            }}
          />
        </div>
        <div className="grow" />
        <a
          className="live-link"
          href="?ssh"
          target="_blank"
          rel="noopener noreferrer"
          title="Live SSH"
          aria-label="Live SSH"
        >
          <Server size={16} />
          <span>Live SSH</span>
        </a>
        <button title="Account and sync" onClick={() => open("Progress")}>
          <UserRound size={16} />
          <span className="wide">
            {learning.account.user ? "Profile" : "Account"}
          </span>
        </button>
        <button title="Learning progress" onClick={() => open("Progress")}>
          <ChartNoAxesColumn size={17} />
          <span className="wide">
            {stats.commands.length} / {total} commands
          </span>
        </button>
        <button title="Settings" onClick={() => open("Settings")}>
          <Settings2 />
        </button>
        <button
          title="Toggle theme"
          onClick={() => {
            if (
              !document.startViewTransition ||
              matchMedia("(prefers-reduced-motion: reduce)").matches
            )
              theme((v) => !v);
            else
              document.startViewTransition(() =>
                flushSync(() => theme((v) => !v)),
              );
          }}
        >
          {light ? <Moon /> : <Sun />}
        </button>
      </header>
      <main className={"flex grow min-h-0 " + pane} ref={workspace}>
        <section className="console flex flex-col min-w-0 grow">
          <div className="bar flex items-center">
            <div className="flex overflow-x-auto">
              {tabs.map((t) => (
                <div
                  key={t.id}
                  className={
                    "tab flex items-center " + (t === tab ? "active" : "")
                  }
                >
                  <button onClick={() => select(t.id)}>
                    <Terminal />
                    {attemptFor(t.shell.disk)
                      ? "Scenario"
                      : t.shell.disk.machine.scenario
                        ? "Debug"
                        : t.shell.disk.profile}{" "}
                    {t.id}
                  </button>
                  {tabs.length > 1 && (
                    <button
                      title="Close tab"
                      onClick={() => {
                        const rest = tabs.filter((x) => x !== t);
                        setTabs(rest);
                        if (t === tab) select(rest[0].id);
                      }}
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
              ))}
            </div>
            <button
              title="New terminal"
              onClick={() => {
                addTab(tab.shell.disk.profile);
              }}
            >
              <Plus />
            </button>
            <div className="grow" />
            <button
              title="Paste command"
              onClick={() => pasteClipboard(insertCommand)}
            >
              <ClipboardPaste />
            </button>
            <button title="Script editor" onClick={() => open("Script editor")}>
              <FileCode2 />
            </button>
            <button
              title="Clear display"
              onClick={() => {
                tab.term?.clear();
                tab.term?.focus();
              }}
            >
              <Eraser />
            </button>
            <button title="Restart shell" onClick={() => restart()}>
              <RotateCcw />
            </button>
            <button
              title="Toggle fullscreen"
              onClick={() =>
                document.fullscreenElement
                  ? document.exitFullscreen()
                  : workspace.current?.requestFullscreen()
              }
            >
              {pane === "terminal" ? <Minimize /> : <Maximize />}
            </button>
            <button
              title="Toggle tutor"
              onClick={() => show(pane === "terminal" ? "both" : "terminal")}
            >
              <PanelRight />
            </button>
          </div>
          <div
            className="grow relative m-5 min-h-0"
            onPasteCapture={(e) => capturePaste(e, insertCommand)}
          >
            {tabs.map((t) => (
              <Console
                key={t.id}
                session={t}
                active={t === tab}
                light={light}
                font={font}
                onSubmit={submit}
              />
            ))}
          </div>
          <footer className="flex items-center gap-2">
            <Folder size={14} />
            {tab.shell.cwd}
            <div className="grow" />
            <Monitor size={14} />
            {profiles[tab.shell.disk.profile].label}
            <span className="sep" />
            bash
          </footer>
        </section>
        <div
          className="drag"
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId))
              split(
                Math.min(
                  65,
                  Math.max(25, 100 - (e.clientX / window.innerWidth) * 100),
                ),
              );
          }}
        />
        <aside style={{ width: width + "%" }} className="flex flex-col">
          <div className="bar flex items-center gap-1 px-3">
            {mode !== "Explain" ? (
              <>
                <GraduationCap className="purple" size={18} />
                <strong className="ml-1">
                  {mode === "Lessons"
                    ? "Guided lessons"
                    : mode === "Practice"
                      ? "Practical challenges"
                      : mode === "Debug"
                        ? "Debugging lab"
                        : mode === "Scenarios"
                          ? "Scenarios"
                          : "Interview"}
                </strong>
                <div className="grow" />
                <button
                  title="Open tutor"
                  onClick={() => learning.choose("Explain", true)}
                >
                  <Sparkles />
                </button>
              </>
            ) : (
              <>
                <img className="aman" src={aman} alt="" />
                <strong className="ml-1">Aman · AI Tutor</strong>
                <span
                  className="badge"
                  title={model || "Open Settings to configure Gemini"}
                >
                  {model ? "Gemini" : "Offline guide"}
                </span>
                <div className="grow" />
                <button
                  title="New conversation"
                  onClick={() => {
                    reset();
                    edit("");
                  }}
                >
                  <SquarePen />
                </button>
              </>
            )}
            <button
              title="Toggle terminal"
              onClick={() => show(pane === "tutor" ? "both" : "tutor")}
            >
              <PanelLeft />
            </button>
          </div>
          {mode === "Scenarios" ? (
            <Scenarios
              key={id + (learning.account.user?.id ?? "guest")}
              completed={stats.completed}
              shell={tab.shell}
              focus={focusTerminal}
              start={(lab) => {
                addTab(
                  tab.shell.disk.profile,
                  startLab(lab, tab.shell.disk.profile),
                );
                show("both");
              }}
              openLesson={learning.openLesson}
            />
          ) : mode === "Debug" ? (
            <Debug
              key={id}
              completed={stats.completed}
              disk={tab.shell.disk}
              start={(item) => {
                const profile = tab.shell.disk.profile;
                addTab(profile, prepare(item, profile));
                show("both");
              }}
              focus={focusTerminal}
            />
          ) : task ? (
            <Study
              gemini={Boolean(model)}
              key={id + task.id}
              learning={learning}
              shell={tab.shell}
              focus={focusTerminal}
            />
          ) : mode === "Interview" ? (
            <Interview learning={learning} />
          ) : (
            <>
              <div className="feed grow overflow-y-auto">
                <div className="flex gap-3">
                  <img className="aman welcome-avatar" src={aman} alt="" />
                  <div>
                    <strong>Hi, I’m Aman.</strong>
                    <p>
                      {model
                        ? "I’ll guide you through Linux one command at a time. Try a command or ask me about an error."
                        : "I’ll explain commands locally. Ask about a Linux command below, or open Settings to connect Gemini."}
                    </p>
                    {!messages.length && (
                      <div className="suggestions">
                        {[
                          "What does ls -la do?",
                          "How do I create a directory?",
                          "How do pipes work?",
                        ].map((q) => (
                          <button key={q} onClick={() => ask(q)}>
                            {q}
                            <ArrowUpRight />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                {messages.map((m, i) => (
                  <div key={i} className={m.user ? "question" : "answer"}>
                    {!m.user && (
                      <div className="aman-byline">
                        <img className="aman" src={aman} alt="" />
                        <strong>Aman</strong>
                        {m.source && (
                          <span className="tutor-note">{m.source}</span>
                        )}
                      </div>
                    )}
                    {m.cmd && <code>$ {m.cmd}</code>}
                    {m.user ? m.text : <TutorReply text={m.text} />}
                  </div>
                ))}
                {busy && (
                  <div role="status" className="tutor-note">
                    Aman is thinking…
                  </div>
                )}
                <div ref={end} />
              </div>
              <div className="compose">
                {model && (
                  <div className="tutor-note">
                    Questions, recent chat and command summaries go to Google.
                    Leave out secrets.
                  </div>
                )}
                <button
                  role="switch"
                  aria-checked={auto}
                  onClick={() => toggle(!auto)}
                >
                  <span className={"switch " + (auto ? "on" : "")} />
                  Auto-explain commands
                </button>
                <form
                  className="flex items-center"
                  onSubmit={(e) => {
                    e.preventDefault();
                    ask(query);
                  }}
                >
                  <input
                    className="grow min-w-0"
                    placeholder="Ask Aman about a command…"
                    aria-label="Tutor question"
                    maxLength={1500}
                    disabled={busy}
                    value={query}
                    onChange={(e) => edit(e.target.value)}
                  />
                  <button
                    title="Send question"
                    disabled={busy || !query.trim()}
                  >
                    <ArrowUp />
                  </button>
                </form>
              </div>
            </>
          )}
        </aside>
        {modal === "Script editor" && (
          <ScriptEditor
            initial={script}
            shell={tab.shell}
            close={() => {
              setScript(undefined);
              open("");
              requestAnimationFrame(() => tab.term?.focus());
            }}
          />
        )}
      </main>
      {modal && modal !== "Script editor" && (
        <dialog
          className={modal === "Progress" ? "report" : ""}
          open
          onKeyDown={(e) => {
            if (e.key === "Escape") open("");
          }}
        >
          <div className="flex items-center justify-between">
            <strong>{modal}</strong>
            <button autoFocus title="Close" onClick={() => open("")}>
              <X />
            </button>
          </div>
          {modal === "Settings" ? (
            <>
              <p>
                Ubuntu and generic Linux are simulations. Both work without a
                login, password or API key.
              </p>
              <strong>Gemini tutor · optional</strong>
              <p>
                {model
                  ? "Gemini configured · " + model
                  : "The offline guide is active. Only the app owner needs a key."}{" "}
                {["localhost", "127.0.0.1", "[::1]"].includes(
                  location.hostname,
                ) && (
                  <>
                    Set <b>GEMINI_API_KEY</b> in the project’s <b>.env</b> file
                    and restart npm run dev.{" "}
                    <a
                      className="underline"
                      href="https://aistudio.google.com/apikey"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Google AI Studio
                    </a>
                  </>
                )}
              </p>
              <label>
                Terminal font size · {font}px
                <input
                  type="range"
                  min="12"
                  max="22"
                  value={font}
                  onChange={(e) => resize(+e.target.value)}
                />
              </label>
              <button onClick={() => open("Factory reset")}>
                Factory reset this tab
              </button>
              <button onClick={() => open("Reset progress")}>
                Reset progress
              </button>
            </>
          ) : modal === "Progress" ? (
            <Dashboard learning={learning} />
          ) : (
            <>
              <p>
                {modal === "Factory reset"
                  ? "Delete virtual changes in this tab? Your learning progress will stay intact."
                  : learning.account.user
                    ? "Reset your account progress on all devices? Your files and guest progress will stay intact."
                    : "Clear all learning progress, interview scores and activity history? Your files will stay intact."}
              </p>
              <button
                onClick={() => {
                  if (modal === "Factory reset") restart(true);
                  else learning.clear();
                  open("");
                }}
              >
                <Check />
                Confirm
              </button>
            </>
          )}
        </dialog>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  new URLSearchParams(location.search).has("ssh") ? <Live /> : <App />,
);
