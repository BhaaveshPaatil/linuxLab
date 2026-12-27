import type { ClipboardEvent } from "react";

export async function pasteClipboard(insert: (text: string) => void) {
  let text: string;
  try {
    text = await navigator.clipboard.readText();
  } catch {
    alert(
      "Clipboard access unavailable. Focus the terminal and press Ctrl+V or Cmd+V.",
    );
    return;
  }
  insert(text);
}

export function capturePaste(
  event: ClipboardEvent,
  insert: (text: string) => void,
) {
  event.preventDefault();
  event.stopPropagation();
  insert(event.clipboardData.getData("text/plain"));
}

export function commandText(raw: string, script?: (text: string) => void) {
  const text = raw.replace(/\r\n?/g, "\n").replace(/\n+$/, "");
  if (!text) return;
  if (/[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/.test(text)) {
    alert("Paste blocked. Remove hidden control characters.");
    return;
  }
  if (text.includes("\n") || text.includes("\t") || text.length > 4096) {
    if (script && text.length <= 65536) script(text);
    else
      alert(
        "Paste one plain command at a time, without tabs, up to 4,096 characters.",
      );
    return;
  }
  return text;
}
