import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";

export const trustDirectory = join(homedir(), ".linuxlab", "known-hosts");
export function hostPin(directory: string, host: string, port: number) {
  const id = createHash("sha256")
    .update(host + ":" + port)
    .digest("hex");
  const path = join(directory, id);
  function read() {
    try {
      const value = readFileSync(path, "utf8").trim();
      if (!/^SHA256:[A-Za-z0-9+/]{43}$/.test(value)) throw Error();
      return value;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
      throw Error(
        "Cannot read local host pin " +
          id +
          ". Check your known-hosts directory.",
      );
    }
  }
  function check(value: string) {
    const saved = read();
    if (saved && saved !== value)
      throw Error(
        "Server fingerprint changed. Connection blocked. Verify the host independently. Local pin file " +
          id,
      );
    return Boolean(saved);
  }
  function save(value: string) {
    if (!/^SHA256:[A-Za-z0-9+/]{43}$/.test(value))
      throw Error("Invalid fingerprint");
    try {
      mkdirSync(directory, { recursive: true, mode: 0o700 });
      writeFileSync(path, value, { flag: "wx", mode: 0o600 });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST" || !check(value))
        throw Error("Cannot save the local host fingerprint.");
    }
  }
  return { check, save };
}
