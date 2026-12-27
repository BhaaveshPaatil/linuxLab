import { capturePaste, commandText, pasteClipboard } from "../paste";
import { useEffect, useRef, useState } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import {
  Server,
  LockKeyhole,
  Unplug,
  ArrowLeft,
  ShieldCheck,
} from "lucide-react";
import { destination } from "../../../shared/destination";
import "./live.css";

type Target = {
  host: string;
  port: number;
  username: string;
  fingerprint: string;
  trust?: "known" | "manual" | "new";
  address?: string;
};
function Remote({
  socket,
  disconnect,
}: {
  socket: WebSocket;
  disconnect: () => void;
}) {
  const terminal = useRef<Terminal | null>(null);
  function insert(raw: string) {
    const text = commandText(raw);
    if (
      text &&
      confirm(
        "Send this input to the live server? Review the command first.\n\n" +
          text,
      )
    ) {
      terminal.current?.paste(text);
      terminal.current?.focus();
    }
  }
  const node = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const term = new Terminal({
      fontFamily: '"JetBrains Mono Variable", monospace',
      fontSize: 15,
      cursorBlink: true,
      theme: { background: "#101216" },
      scrollback: 1500,
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(node.current!);
    terminal.current = term;
    const send = (data: object) => {
      if (socket.readyState === WebSocket.OPEN)
        socket.send(JSON.stringify(data));
    };
    term.onData((data) => {
      for (let i = 0; i < data.length; i += 8192)
        send({ type: "input", data: data.slice(i, i + 8192) });
    });
    const resize = () => {
      fit.fit();
      send({ type: "resize", rows: term.rows, cols: term.cols });
    };
    const observer = new ResizeObserver(resize);
    observer.observe(node.current!);
    const write = (event: MessageEvent) => {
      if (event.data instanceof ArrayBuffer)
        term.write(new Uint8Array(event.data));
    };
    socket.addEventListener("message", write);
    resize();
    term.focus();
    send({ type: "attached" });
    return () => {
      socket.removeEventListener("message", write);
      observer.disconnect();
      terminal.current = null;
      term.dispose();
    };
  }, [socket]);
  return (
    <>
      <div
        className="live-terminal"
        onPasteCapture={(e) => capturePaste(e, insert)}
        ref={node}
      />
      <div className="live-line">
        <span>10 min idle · 1 hour maximum · EC2 billing continues</span>
        <button onClick={() => pasteClipboard(insert)}>Paste</button>
        <button onClick={disconnect}>
          <Unplug />
          Disconnect
        </button>
      </div>
    </>
  );
}

export function Live() {
  const [state, setState] = useState<
    | "checking"
    | "disabled"
    | "locked"
    | "opening"
    | "authorized"
    | "connecting"
    | "ready"
  >("checking");
  const [workspace, setWorkspace] = useState(false);
  const [target, setTarget] = useState<Target>();
  const [error, report] = useState("");
  const socket = useRef<WebSocket | null>(null);
  const [command, edit] = useState("");
  const [hint, setHint] = useState("");
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  const secure = location.protocol === "https:" || local;
  function disconnect(reason = "Disconnected") {
    const ws = socket.current;
    socket.current = null;
    ws?.close();
    setTarget(undefined);
    edit("");
    setHint("");
    setState("locked");
    report(reason);
  }
  useEffect(() => {
    document.title = "Live SSH · LinuxLab";
    fetch("/api/ssh", { cache: "no-store" })
      .then((r) => r.json())
      .then((v) => {
        setWorkspace(local && v.workspace === true);
        setState(v.enabled && secure && local ? "locked" : "disabled");
      })
      .catch(() => setState("disabled"));
    const leave = () => disconnect();
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      socket.current?.close();
    };
  }, []);
  function unlock(form: HTMLFormElement) {
    const token = form.elements.namedItem("token") as HTMLInputElement;
    report("");
    const ws = new WebSocket(
      (location.protocol === "https:" ? "wss://" : "ws://") +
        location.host +
        "/api/ssh",
    );
    socket.current = ws;
    ws.binaryType = "arraybuffer";
    setState("opening");
    let secret = token.value.trim();
    const fingerprint = String(
      new FormData(form).get("fingerprint") ?? "",
    ).trim();
    const submitted = String(new FormData(form).get("command") ?? "");
    form.reset();
    const timer = setTimeout(() => {
      if (socket.current === ws) disconnect("Gateway timed out");
    }, 18000);
    ws.onmessage = (event) => {
      if (socket.current !== ws || typeof event.data !== "string") return;
      const message = JSON.parse(event.data);
      if (message.type === "locked") {
        ws.send(
          JSON.stringify({
            type: "unlock",
            token: secret,
            ...(workspace ? { command: submitted, fingerprint } : {}),
          }),
        );
        secret = "";
      }
      if (message.type === "target") {
        clearTimeout(timer);
        setTarget(message);
        setState("authorized");
      }
      if (message.type === "ready") setState("ready");
      if (message.type === "closed") disconnect(message.reason);
    };
    ws.onclose = () => {
      secret = "";
      clearTimeout(timer);
      if (socket.current === ws)
        disconnect(
          "Connection closed. Check your local companion and session limits.",
        );
    };
  }
  async function connect(form: HTMLFormElement) {
    const ws = socket.current;
    if (!target || !ws) return;
    report("");
    try {
      const parsed =
        !workspace && command.trim() ? destination(command) : undefined;
      if (
        parsed &&
        (parsed.host !== target.host.toLowerCase() ||
          parsed.username !== target.username ||
          parsed.port !== target.port)
      )
        throw Error(
          "Command does not match the authorized server. Check the host, port and username.",
        );
      const key = (form.elements.namedItem("keyfile") as HTMLInputElement)
        .files?.[0];
      if (!key || key.size > 32768 || !key.size)
        throw Error("Select a private key file up to 32 KiB.");
      const privateKey = await key.text();
      if (socket.current !== ws || ws.readyState !== WebSocket.OPEN) return;
      if (
        !/^-----BEGIN (?:OPENSSH |RSA |EC |DSA |ENCRYPTED )?PRIVATE KEY-----/.test(
          privateKey,
        )
      )
        throw Error("Select a PEM or OpenSSH private key, not a public key.");
      const passphrase = (
        form.elements.namedItem("passphrase") as HTMLInputElement
      ).value;
      const { host, port, username } = target;
      ws.send(
        JSON.stringify({
          type: "connect",
          approve: target.fingerprint,
          host,
          port,
          username,
          privateKey,
          passphrase,
        }),
      );
      form.reset();
      edit("");
      setHint("");
      setState("connecting");
    } catch (e) {
      report((e as Error).message);
    }
  }
  return (
    <div className="app live">
      <header>
        <a
          href={workspace ? "https://linux-lab-virid.vercel.app/" : "./"}
          onClick={() => socket.current && disconnect()}
        >
          <ArrowLeft size={17} />
          Simulation
        </a>
        <strong>LinuxLab / SSH</strong>
        <span className="warning">
          {state === "ready" ? "LIVE SERVER" : "Live SSH"}
        </span>
      </header>
      {state === "ready" && target && socket.current ? (
        <section className="remote">
          <div className="live-line">
            <b>
              {target.username}@{target.host}:{target.port}
            </b>
            <span>Real commands · AI disabled</span>
          </div>
          <Remote socket={socket.current} disconnect={() => disconnect()} />
        </section>
      ) : (
        <section className="access">
          <Server className="purple" size={28} />
          <h1>Connect to a server</h1>
          <p>
            This terminal runs real commands. It is separate from your
            simulator, progress and AI tutor.
          </p>
          {state === "checking" && <p>Checking gateway…</p>}
          {state === "disabled" && (
            <>
              <h2>Connect from your computer</h2>
              <p>
                Keep your key on your device. Run the local companion from your
                LinuxLab checkout with Node 24.
              </p>
              <code>
                npm ci
                <br />
                npm run ssh
              </code>
              <p>
                Open the printed 127.0.0.1 address and enter your private
                pairing code there. Paste your SSH command. The companion
                detects the fingerprint automatically. Review it before
                selecting your PEM. Manual fingerprint entry is optional.
              </p>
              <p>
                Public IPv4 · Port 22 · Non-root users only. Disconnecting does
                not stop EC2 billing.
              </p>
              <a
                href="https://github.com/BhaaveshPaatil/linuxLab/blob/main/docs/SSH.md"
                target="_blank"
                rel="noreferrer"
              >
                Installation and EC2 security guide ↗
              </a>
            </>
          )}
          {state === "locked" && (
            <form
              autoComplete="off"
              onSubmit={(e) => {
                e.preventDefault();
                unlock(e.currentTarget);
              }}
            >
              <label>
                {workspace ? "Local pairing code" : "Gateway access token"}
                <input
                  name="token"
                  type="password"
                  autoComplete="off"
                  required
                  maxLength={128}
                />
              </label>
              {workspace && (
                <>
                  <label>
                    SSH command
                    <input
                      name="command"
                      maxLength={1024}
                      required
                      placeholder='ssh -i "key.pem" ubuntu@host.example.com'
                    />
                  </label>
                  <label>
                    Trusted server fingerprint (optional)
                    <input
                      name="fingerprint"
                      maxLength={60}
                      placeholder="SHA256:…"
                    />
                  </label>
                  <p>
                    Leave blank to detect automatically, or paste the host
                    fingerprint from your EC2 system log. Port 22 only. Never
                    share the pairing code.
                  </p>
                </>
              )}
              <button>
                <LockKeyhole />
                {workspace ? "Review destination" : "Unlock server"}
              </button>
            </form>
          )}
          {state === "opening" && (
            <p>Checking access and detecting the host key…</p>
          )}
          {state === "connecting" && (
            <p>Checking the host key and authenticating…</p>
          )}
          {state === "authorized" && target && (
            <form
              autoComplete="off"
              onSubmit={(e) => {
                e.preventDefault();
                void connect(e.currentTarget);
              }}
            >
              <h2>
                <ShieldCheck size={17} /> Review server before connecting
              </h2>
              <code>
                {target.username}@{target.host}:{target.port}
                <br />
                {target.address && (
                  <>
                    Pinned IP {target.address}
                    <br />
                  </>
                )}
                {target.fingerprint}
              </code>
              {workspace && (
                <p role="status">
                  {target.trust === "known"
                    ? "Matches the saved fingerprint on this computer."
                    : target.trust === "manual"
                      ? "Matches your manual fingerprint. Saved locally after login."
                      : "First connection. Compare this fingerprint with the server owner or EC2 system log. Automatic detection alone cannot prove identity. Trust saves the fingerprint locally after login."}
                </p>
              )}
              {!workspace && (
                <label>
                  EC2 SSH command (optional)
                  <input
                    placeholder={'ssh -i "key.pem" ubuntu@host'}
                    value={command}
                    maxLength={1024}
                    onChange={(e) => {
                      edit(e.target.value);
                      try {
                        setHint(destination(e.target.value).key);
                      } catch {
                        setHint("");
                      }
                    }}
                  />
                </label>
              )}
              <label>
                Private key {hint ? "· Select " + hint : "(.pem or OpenSSH)"}
                <input name="keyfile" type="file" required />
              </label>
              <label>
                Key passphrase (if encrypted)
                <input
                  name="passphrase"
                  type="password"
                  autoComplete="off"
                  maxLength={1024}
                />
              </label>
              <p>
                Only this local process receives your key in memory. Confirm the
                destination above. Commands can change real resources and incur
                charges.
              </p>
              <button>
                <Server />
                {target.trust === "new"
                  ? "Trust & Connect"
                  : "Connect to live server"}
              </button>
            </form>
          )}
          {["opening", "authorized", "connecting"].includes(state) && (
            <button onClick={() => disconnect()}>Cancel</button>
          )}
          {error && <p role="alert">{error}</p>}
          <a
            href="https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/connection-prereqs-general.html"
            target="_blank"
            rel="noreferrer"
          >
            EC2 host and fingerprint guide ↗
          </a>
        </section>
      )}
    </div>
  );
}
