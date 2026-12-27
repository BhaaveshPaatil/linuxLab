// Extract EC2 connection details without invoking a shell or reading a key path.
export function destination(command: string) {
  const tokens: string[] = command.trim().match(/"[^"]*"|'[^']*'|[^\s'"]+/g) ?? [];
  const invalid = (): never => {
    throw Error(
      'Use ssh [-i "file.pem"] [-p port] user@host without extra commands.',
    );
  };
  if (
    tokens.shift() !== "ssh" ||
    /[\r\n;&|$\x60<>]/.test(command) ||
    command.replace(/\s/g, "") !==
      tokens.reduce((s, t) => s + t.replace(/\s/g, ""), "ssh")
  )
    return invalid();
  let key = "",
    port = 22,
    hasPort = false;
  while (tokens.length > 1) {
    const option = tokens.shift(),
      value = tokens.shift();
    if (!value) return invalid();
    if (option === "-i" && !key) {
      key =
        value
          .replace(/^["']|["']$/g, "")
          .split(/[\\/]/)
          .pop() || "";
      if (!key) return invalid();
    } else if (option === "-p" && !hasPort && /^\d+$/.test(value)) {
      port = Number(value);
      hasPort = true;
      if (port < 1 || port > 65535) return invalid();
    } else return invalid();
  }
  const match = tokens[0]?.match(
    /^([a-z_][\w.-]{0,63})@([a-z0-9][a-z0-9.-]{0,252})$/i,
  );
  if (!match) return invalid();
  return { username: match[1], host: match[2].toLowerCase(), port, key };
}
