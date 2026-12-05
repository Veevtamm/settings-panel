import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/** Vite 8 serves `kit.tsx` for `/kit`. The playground still picks the page in the browser. */
function playgroundPages(): Plugin {
  return {
    name: "playground-pages",
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const pathName = req.url?.split("?")[0];
        if (pathName === "/kit" || pathName === "/admin") req.url = `/${req.url?.slice(pathName.length) ?? ""}`;
        next();
      });
    },
  };
}

const port = Number(process.env.PORT) || undefined;
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export default defineConfig({
  plugins: [playgroundPages(), react(), tailwindcss()],
  server: {
    host: process.env.HOST || "127.0.0.1",
    port,
    strictPort: port != null,
    allowedHosts: [".localhost"],
    fs: {
      allow: [repoRoot],
    },
  },
});
