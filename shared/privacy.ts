// Best-effort guard for common credentials. Never forward raw terminal input.
export function sensitive(value: string) {
  return /-----BEGIN|(?:AIza|AQ\.)[\w-]{12,}|(?:gh[pousr]_|github_pat_|sk-|AKIA|ssh-(rsa|ed25519))[\w-]+|bearer\s+\S+|(?:pass(?:word|wd)?|secret|token|api[_ -]?key|authorization)\s*[:=]\s*\S+|:\/\/[^/\s]+:[^/\s]+@|[\w+/=-]{32,}/i.test(
    value,
  );
}
