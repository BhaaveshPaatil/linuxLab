import ssh2 from "ssh2";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { fingerprint } from "../server/src/ssh/gateway.ts";

export async function fixture() {
  const host = ssh2.utils.generateKeyPairSync("ed25519");
  const user = ssh2.utils.generateKeyPairSync("ed25519");
  const pub = ssh2.utils.parseKey(user.public);
  if (pub instanceof Error) throw pub;
  let connections = 0;
  const server = new ssh2.Server({ hostKeys: [host.private] }, (client) => {
    connections++;
    client.on("error", () => {});
    client.on("authentication", (ctx) => {
      if (
        ctx.method === "publickey" &&
        ctx.username === "student" &&
        ctx.key.data.equals(pub.getPublicSSH()) &&
        (!ctx.signature ||
          (ctx.blob &&
            pub.verify(ctx.blob, ctx.signature, ctx.hashAlgo) === true))
      )
        ctx.accept();
      else ctx.reject();
    });
    client.on("ready", () =>
      client.on("session", (accept) => {
        const session = accept();
        session.on("pty", (accept) => accept?.());
        session.on("window-change", (accept) => accept?.());
        session.on("shell", (accept) => {
          const stream = accept();
          stream.on("error", () => {});
          stream.write("Test shell ready\r\n");
          stream.on("data", (data: Buffer) => stream.write(data));
        });
      }),
    );
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const addr = server.address();
  if (!addr || typeof addr === "string") throw Error("Missing test port");
  const env = {
    SSH_HOST: "127.0.0.1",
    SSH_PORT: String(addr.port),
    SSH_USERNAME: "student",
    SSH_ACCESS_TOKEN: randomBytes(32).toString("hex"),
    SSH_HOST_KEY_SHA256: fingerprint(
      Buffer.from(host.public.split(" ")[1], "base64"),
    ),
  };
  return {
    env,
    privateKey: user.private,
    connections: () => connections,
    close: () => server.close(),
  };
}
