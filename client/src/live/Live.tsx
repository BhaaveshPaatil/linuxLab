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
        <span>Auto-disconnect after 10 minutes without input</span>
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
      .then((v) => setState(v.enabled && secure ? "locked" : "disabled"))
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
    form.reset();
    const timer = setTimeout(() => {
      if (socket.current === ws) disconnect("Gateway timed out");
    }, 10000);
    ws.onmessage = (event) => {
      if (socket.current !== ws || typeof event.data !== "string") return;
      const message = JSON.parse(event.data);
      if (message.type === "locked") {
        ws.send(JSON.stringify({ type: "unlock", token: secret }));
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
          "Connection closed. Check SSH_ORIGIN, the server and gateway limits.",
        );
    };
  }
  async function connect(form: HTMLFormElement) {
    const ws = socket.current;
    if (!target || !ws) return;
    report("");
    try {
      const parsed = command.trim() ? destination(command) : undefined;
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
        <a href="./" onClick={() => socket.current && disconnect()}>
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
              <h2>SSH gateway is off</h2>
              <p>
                <a
                  href="https://github.com/BhaaveshPaatil/linuxLab/blob/main/docs/SSH.md"
                  target="_blank"
                  rel="noreferrer"
                >
                  Open EC2 setup and security guide ↗
                </a>
              </p>
              <p>
                {local
                  ? "Fill in the SSH settings in the project’s .env file. Restart npm run dev, then reload this page."
                  : "The owner must configure the SSH gateway on an HTTPS deployment."}
              </p>
              <code>
                SSH_COMMAND or SSH_HOST · SSH_PORT · SSH_USERNAME
                <br />
                SSH_HOST_KEY_SHA256 · SSH_ACCESS_TOKEN
                <br />
                SSH_ORIGIN = {location.origin}
              </code>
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
                Gateway access token
                <input
                  name="token"
                  type="password"
                  autoComplete="off"
                  required
                  maxLength={128}
                />
              </label>
              <button>
                <LockKeyhole />
                Unlock server
              </button>
            </form>
          )}
          {state === "opening" && <p>Verifying gateway access…</p>}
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
                <ShieldCheck size={17} /> Authorized destination
              </h2>
              <code>
                {target.username}@{target.host}:{target.port}
                <br />
                {target.fingerprint}
              </code>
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
                The gateway receives your key in memory to authenticate this
                session. Use only a gateway you trust. The app does not save
                your key.
              </p>
              <button>
                <Server />
                Connect to live server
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
