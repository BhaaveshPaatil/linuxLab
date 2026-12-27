import { trustDirectory } from "./trust.js";
import express from "express";
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { attachGateway } from "./gateway.js";

export async function companion(directory = trustDirectory) {
  const app = express();
  app.disable("x-powered-by");
  const server = createServer(app);
  const token = randomBytes(32).toString("hex");
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string")
    throw Error("Cannot bind local workspace");
  const host = "127.0.0.1:" + address.port;
  const origin = "http://" + host;
  app.use((req, res, next) => {
    if (
      req.headers.host !== host ||
      (req.headers.origin && req.headers.origin !== origin) ||
      ["cross-site", "same-site"].includes(req.headers["sec-fetch-site"] || "")
    ) {
      res.sendStatus(403);
      return;
    }
    res.set({
      "Cache-Control": "no-store",
      "Content-Security-Policy":
        "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self' ws://" +
        host +
        "; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Opener-Policy": "same-origin",
    });
    next();
  });
  app.get("/api/ssh", (_req, res) =>
    res.json({ enabled: true, workspace: true }),
  );
  app.use(
    "/assets",
    express.static(resolve("dist/assets"), { index: false, redirect: false }),
  );
  app.get("/", (req, res) => {
    if (!("ssh" in req.query)) {
      res.redirect("/?ssh");
      return;
    }
    res.sendFile(resolve("dist/index.html"));
  });
  const sockets = attachGateway(server, {
    workspace: true,
    directory,
    local: true,
    origin,
    token,
  });
  return {
    origin,
    token,
    sockets,
    close() {
      for (const ws of sockets.clients) ws.terminate();
      server.close();
      server.closeAllConnections();
    },
  };
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const workspace = await companion();
  console.log(
    "Open " +
      workspace.origin +
      "/?ssh in a private browser window.\nLocal pairing code (keep private)\n" +
      workspace.token +
      "\nCtrl+C stops all sessions.",
  );
  process.once("SIGINT", () => workspace.close());
}
