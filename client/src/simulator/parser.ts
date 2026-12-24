export function parse(line: string, env: Record<string, string>) {
  const tokens: { value: string; op: boolean; glob: boolean }[] = [];
  let word = "",
    quote = "",
    active = false,
    glob = false;
  function flush() {
    if (active) tokens.push({ value: word, op: false, glob });
    word = "";
    active = glob = false;
  }
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (!quote && /\s/.test(c)) {
      flush();
      continue;
    }
    if (!quote && ";&|><".includes(c)) {
      flush();
      const op = ["&&", "||", ">>"].includes(line.slice(i, i + 2))
        ? line.slice(i, ++i + 1)
        : c;
      if (op === "&") throw Error("Background tasks are unsupported");
      tokens.push({ value: op, op: true, glob: false });
      continue;
    }
    if (!quote && !active && c === "#") break;
    if (
      !quote &&
      !active &&
      c === "~" &&
      (!line[i + 1] || /[\/\s]/.test(line[i + 1]))
    )
      word = env.HOME;
    else if (!quote && (c === "'" || c === '"')) quote = c;
    else if (quote === c) quote = "";
    else if (c === "\\" && quote !== "'") {
      if (++i >= line.length) throw Error("Incomplete escape");
      word += line[i];
    } else if (c === "$" && quote !== "'") {
      const key = line.slice(i + 1).match(/^[\w]+|^\?/)?.[0];
      if (key) {
        word += Object.hasOwn(env, key) ? env[key] : "";
        i += key.length;
      } else word += c;
    } else {
      if (!quote && "*?".includes(c)) glob = true;
      word += c;
    }
    active = true;
  }
  if (quote) throw Error("Unclosed quote");
  flush();
  return tokens;
}
