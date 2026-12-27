import { hostPin } from "./trust.js";
import { createHash, timingSafeEqual } from "node:crypto";
import type { Server } from "node:http";
import ssh2, { type ClientChannel } from "ssh2";
import { WebSocketServer, WebSocket } from "ws";
import { publicDestination } from "./public.js";
import { destination } from "../../../shared/destination.js";

export function configuration(
  env: Record<string, string | undefined>,
  hosted = false,
) {
  const origin = env.SSH_ORIGIN || "";
  let host = env.SSH_HOST || "",
    username = env.SSH_USERNAME || "",
    port = Number(env.SSH_PORT || 22);
  const token = env.SSH_ACCESS_TOKEN || "",
    fingerprint = env.SSH_HOST_KEY_SHA256 || "";
  let local = false;
  try {
    if (env.SSH_COMMAND) {
      if (host || username) return null;
      const target = destination(env.SSH_COMMAND);
      host = target.host;
      username = target.username;
      port = target.port;
    }
    const url = new URL(origin);
    local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (
      hosted ||
      !local ||
      url.origin !== origin ||
      !["http:", "https:"].includes(url.protocol)
    )
      return null;
  } catch {
    return null;
  }
  if (
    !/^[a-z0-9][a-z0-9.-]{0,252}$/i.test(host) ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    !/^[a-z_][\w.-]{0,63}$/i.test(username) ||
    !/^SHA256:[A-Za-z0-9+/]{43}$/.test(fingerprint) ||
    !/^[\w-]{43,128}$/.test(token)
  )
    return null;
  return { origin, local, host, username, port, token, fingerprint };
}
type Fixed = NonNullable<ReturnType<typeof configuration>>;
export type Workspace = Pick<Fixed, "origin" | "token"> & {
  local: true;
  workspace: true;
  directory: string;
};
type Config = Fixed | Workspace;
export function fingerprint(raw: Buffer) {
  return (
    "SHA256:" +
    createHash("sha256").update(raw).digest("base64").replace(/=$/, "")
  );
}
const digest = (value: string) => createHash("sha256").update(value).digest();
const validSize = (n: unknown) =>
  typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 1000;

function session(ws: WebSocket, config: Config, idleMs: number) {
  const client = new ssh2.Client();
  let probe: ssh2.Client | undefined;
  let pin: ReturnType<typeof hostPin> | undefined;
  let trust: "new" | "manual" | "known" | undefined;
  // Discovery never authenticates. Recheck the exact key in the real SSH handshake.
  function discover(host: string, port: number, username: string) {
    return new Promise<string>((resolve, reject) => {
      const failed = () =>
        reject(
          Error(
            "Could not detect the SSH host key. Check the address and port 22.",
          ),
        );
      probe = new ssh2.Client();
      probe.on("error", failed).once("close", failed);
      probe.connect({
        host,
        port,
        username,
        readyTimeout: 10000,
        hostVerifier: (key: Buffer) => {
          resolve(fingerprint(key));
          return false;
        },
      });
    });
  }
  let channel: ClientChannel | undefined;
  let state: "locked" | "authorized" | "connecting" | "ready" | "closed" =
    "locked";
  let target:
    | (Pick<Fixed, "host" | "port" | "username" | "fingerprint"> & {
        address?: string;
      })
    | undefined;
  const lifetime = setTimeout(
    () => finish("Session limit reached"),
    60 * 60 * 1000,
  );
  let mismatch = false;
  const send = (data: object) => {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
  };
  let timeout = setTimeout(() => finish("Access timed out"), 30000);
  function finish(reason: string) {
    if (state === "closed") return;
    state = "closed";
    clearTimeout(lifetime);
    clearTimeout(timeout);
    channel?.destroy();
    probe?.destroy();
    client.destroy();
    if (ws.readyState === WebSocket.OPEN) {
      send({ type: "closed", reason });
      ws.close(1000);
    }
  }
  function arm(delay: number, reason: string) {
    clearTimeout(timeout);
    timeout = setTimeout(() => finish(reason), delay);
  }
  const idle = () => arm(idleMs, "Disconnected after inactivity");
  function forward(data: Buffer) {
    if (ws.readyState !== WebSocket.OPEN || ws.bufferedAmount > 1048576)
      return finish("Output buffer full");
    ws.send(data, { binary: true });
  }
  client.on("error", () =>
    finish(
      mismatch
        ? "Host fingerprint mismatch. Connection blocked."
        : "SSH connection failed. Check the host, username and key.",
    ),
  );
  client.on("close", () => finish("SSH session closed"));
  ws.on("close", () => finish("Disconnected"));
  ws.on("error", () => finish("Connection error"));
  send({ type: "locked" });
  ws.on("message", async (data, binary) => {
    try {
      if (binary) return finish("Invalid message");
      const message = JSON.parse(data.toString());
      if (message.type === "disconnect") return finish("Disconnected");
      if (state === "locked") {
        if (
          message.type !== "unlock" ||
          typeof message.token !== "string" ||
          !timingSafeEqual(digest(config.token), digest(message.token))
        )
          return finish("Access denied");
        state = "authorized";
        arm(120000, "Connection form timed out");
        if ("workspace" in config) {
          try {
            const resolved = await publicDestination(
              message.command,
              message.fingerprint,
            );
            if (ws.readyState !== WebSocket.OPEN || state !== "authorized")
              return;
            const detected = await discover(
              resolved.address,
              resolved.port,
              resolved.username,
            );
            pin = hostPin(config.directory, resolved.host, resolved.port);
            const known = pin.check(detected);
            if (resolved.fingerprint && detected !== resolved.fingerprint)
              return finish("Manual fingerprint mismatch. Connection blocked.");
            trust = known ? "known" : resolved.fingerprint ? "manual" : "new";
            target = { ...resolved, fingerprint: detected };
          } catch (e) {
            return finish((e as Error).message);
          }
          if (ws.readyState !== WebSocket.OPEN || state !== "authorized")
            return;
        } else target = config;
        const { host, port, username, fingerprint, address } = target;
        send({
          type: "target",
          trust,
          host,
          port,
          username,
          fingerprint,
          address,
        });
        return;
      }
      if (state === "authorized" && target) {
        const { privateKey, passphrase, host, port, username } = message;
        if (
          message.type !== "connect" ||
          (pin && message.approve !== target.fingerprint) ||
          host !== target.host ||
          port !== target.port ||
          username !== target.username ||
          typeof privateKey !== "string" ||
          !privateKey.length ||
          privateKey.length > 32768 ||
          typeof passphrase !== "string" ||
          passphrase.length > 1024
        )
          return finish("Invalid key or unauthorized destination");
        pin?.check(target.fingerprint);
        state = "connecting";
        arm(20000, "SSH handshake timed out");
        client.once("ready", () => {
          if (state !== "connecting") return;
          if (pin && target) {
            try {
              pin.save(target.fingerprint);
            } catch (e) {
              return finish((e as Error).message);
            }
          }
          client.shell(
            { term: "xterm-256color", cols: 80, rows: 24 },
            (error, stream) => {
              if (error) return finish("Remote shell unavailable");
              if (state !== "connecting") {
                stream.destroy();
                return;
              }
              channel = stream;
              stream.on("error", () => finish("Remote shell error"));
              stream.on("close", () => finish("Remote shell closed"));
              state = "ready";
              idle();
              send({ type: "ready" });
              stream.stderr.on("error", () => finish("Remote stream error"));
            },
          );
        });
        client.connect({
          host: target.address ?? target.host,
          port: target.port,
          username: target.username,
          privateKey,
          passphrase: passphrase || undefined,
          authHandler: ["publickey"],
          agentForward: false,
          readyTimeout: 15000,
          keepaliveInterval: 15000,
          hostVerifier: (key: Buffer) => {
            mismatch = fingerprint(key) !== target?.fingerprint;
            return !mismatch;
          },
        });
        return;
      }
      if (state === "ready" && channel) {
        if (message.type === "attached" && !channel.listenerCount("data")) {
          channel.on("data", forward);
          channel.stderr.on("data", forward);
          return;
        }
        if (
          message.type === "resize" &&
          validSize(message.rows) &&
          validSize(message.cols)
        ) {
          channel.setWindow(message.rows, message.cols, 0, 0);
          return;
        }
        if (
          message.type === "input" &&
          typeof message.data === "string" &&
          message.data.length > 0 &&
          message.data.length <= 16384
        ) {
          if (channel.writableLength > 262144)
            return finish("Input buffer full");
          idle();
          channel.write(message.data);
          return;
        }
      }
      finish("Unexpected request");
    } catch {
      finish("Invalid key or session request");
    }
  });
}

export function attachGateway(
  server: Server,
  config: Config | null,
  idleMs = 10 * 60 * 1000,
) {
  const wss = new WebSocketServer({
    noServer: true,
    perMessageDeflate: false,
    maxPayload: 65536,
  });
  let start = 0,
    attempts = 0;
  server.on("upgrade", (req, socket, head) => {
    if (req.url !== "/api/ssh") return;
    const reject = () =>
      socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
    if (
      !config?.local ||
      ("workspace" in config &&
        (!config.local ||
          !/^http:\/\/127\.0\.0\.1:\d+$/.test(config.origin) ||
          !/^[a-f0-9]{64}$/.test(config.token))) ||
      req.headers.origin !== config.origin ||
      req.headers.host !== new URL(config.origin).host
    )
      return reject();
    if (
      config.local &&
      !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
        req.socket.remoteAddress || "",
      )
    )
      return reject();
    if (Date.now() - start >= 60000) {
      attempts = 0;
      start = Date.now();
    }
    if (++attempts > 20 || wss.clients.size >= 5) return reject();
    wss.handleUpgrade(req, socket, head, (ws) => session(ws, config, idleMs));
  });
  server.on("close", () => {
    for (const ws of wss.clients) ws.terminate();
    wss.close();
  });
  return wss;
}
