import { useEffect, useRef, useState, Fragment } from "react";
import { Check, Copy } from "lucide-react";

export function Example({ value }: { value: string }) {
  const [state, set] = useState("Copy");
  const timer = useRef<number | undefined>(undefined);
  const block = useRef<HTMLPreElement>(null);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      set("Copied");
    } catch {
      const selection = window.getSelection();
      if (selection && block.current) {
        const range = document.createRange();
        range.selectNodeContents(block.current);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      set("Copy manually");
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => set("Copy"), 2500);
  }
  return (
    <div className="snippet">
      <div>
        <span>Example</span>
        <button type="button" onClick={copy} aria-live="polite">
          {state === "Copied" ? <Check /> : <Copy />}
          {state}
        </button>
      </div>
      <pre ref={block}>{value}</pre>
    </div>
  );
}

// Only recognize fenced examples and inline code. Model text never becomes HTML.
export function TutorReply({ text }: { text: string }) {
  const pieces = text
    .replace(/\r\n/g, "\n")
    .split(/^[ \t]*```[\w.+-]*[ \t]*\n([\s\S]*?)\n[ \t]*```[ \t]*$/gm);
  return (
    <>
      {pieces.map((piece, i) =>
        i % 2 ? (
          <Example key={i} value={piece} />
        ) : (
          <Fragment key={i}>
            {piece
              .trim()
              .split(/`([^`\n]+)`/g)
              .map((part, j) =>
                j % 2 ? (
                  <span className="inline-command" key={j}>
                    {part}
                  </span>
                ) : (
                  part
                ),
              )}
          </Fragment>
        ),
      )}
    </>
  );
}
