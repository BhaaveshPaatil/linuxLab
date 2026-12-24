import {
  defineConfig,
  loadEnv,
  type PreviewServer,
  type ViteDevServer,
} from "vite";
import { tutor } from "./server/src/tutor.ts";
import tailwind from "@tailwindcss/vite";
function install(server: ViteDevServer | PreviewServer) {
  const env = loadEnv(server.config.mode, server.config.root, "GEMINI_");
  server.middlewares.use("/api/tutor", tutor(env));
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
