import { useEffect, useRef, useState } from "react";
import { X, Save } from "lucide-react";
import { home } from "./simulator/filesystem";
import type { Shell } from "./simulator/shell";

export function ScriptEditor({
  initial,
  shell,
  close,
}: {
  initial?: string;
  shell: Shell;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("~/demo.sh");
  const [code, setCode] = useState(
    initial ??
      '#!/bin/bash\nfor stage in build test deploy; do\n  echo "$stage"\ndone\n',
  );
  const [message, report] = useState("");
  const [loaded, remember] = useState("");
  const path = shell.path(name.replace(/^~\//, home + "/"));
  const exists = shell.disk.nodes.has(path);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  function action(save: boolean) {
    try {
      if (!name || !/^[-a-zA-Z0-9_./~]+$/.test(name) || !name.endsWith(".sh"))
        throw Error("Use a .sh path without spaces.");
      if (save) {
        if (code.length > 65536 || /[\x00-\x08\x0b-\x1f\x7f-\x9f]/.test(code))
          throw Error("Use plain text up to 65,536 characters.");
        shell.disk.write(path, code);
        remember(path);
        report("Saved in this tab. Run bash " + name);
      } else {
        setCode(shell.disk.read(path));
        remember(path);
        report("Loaded " + name);
      }
    } catch (e) {
      report((e as Error).message);
    }
  }
  return (
    <dialog
      className="script-editor"
      ref={ref}
      onCancel={close}
      aria-label="Script editor"
    >
      <div className="flex items-center justify-between">
        <strong>Virtual script editor</strong>
        <button title="Close editor" onClick={close}>
          <X />
        </button>
      </div>
      <p>
        Save a script in this simulation tab. Run it from the terminal when
        ready.
      </p>
      <div className="flex items-center gap-2">
        <input
          className="grow min-w-0"
          aria-label="Script path"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            report("");
          }}
        />
        <button onClick={() => action(false)} disabled={!exists}>
          Load file
        </button>
      </div>
      <textarea
        aria-label="Script contents"
        value={code}
        spellCheck={false}
        onChange={(e) => {
          setCode(e.target.value);
          report("");
        }}
      />
      <div className="flex items-center justify-between gap-3">
        <span role="status">
          {message ||
            (exists && loaded !== path
              ? "Load this file before editing."
              : "Try if, for, while or test.")}
        </span>
        <button
          className="primary"
          disabled={!name || (exists && loaded !== path)}
          onClick={() => action(true)}
        >
          <Save />
          Save script
        </button>
      </div>
    </dialog>
  );
}
