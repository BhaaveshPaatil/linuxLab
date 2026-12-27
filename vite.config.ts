import {
  defineConfig,
  loadEnv,
  type PreviewServer,
  type ViteDevServer,
} from "vite";
import { tutor } from "./server/src/tutor.ts";
import { Server as HttpServer } from "node:http";
import { Server as HttpsServer } from "node:https";
import { attachGateway, configuration } from "./server/src/ssh/gateway.ts";
import tailwind from "@tailwindcss/vite";
function install(server: ViteDevServer | PreviewServer) {
  const env = loadEnv(server.config.mode, server.config.root, "GEMINI_");
  server.middlewares.use("/api/tutor", tutor(env));
  const ssh = configuration(
    loadEnv(server.config.mode, server.config.root, "SSH_"),
  );
  const http = server.httpServer;
  const supported = http instanceof HttpServer || http instanceof HttpsServer;
  if (supported) attachGateway(http, ssh?.local ? ssh : null);
  server.middlewares.use("/api/ssh", (_req, res) => {
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify({ enabled: !!ssh?.local && supported }));
  });
}
export default defineConfig({
  plugins: [
    tailwind(),
    {
      name: "linuxlab-tutor",
      configureServer: install,
      configurePreviewServer: install,
    },
  ],
});
