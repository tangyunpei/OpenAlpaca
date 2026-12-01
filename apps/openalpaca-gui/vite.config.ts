import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { configDefaults, defineConfig } from "vitest/config";

import { devServerHost } from "./scripts/dev-server-host.ts";

// The two suites that set `TZ` (see `test.projects` below).
const TIME_ZONE_SUITES = [
  "src/lib/time.test.ts",
  "src/views/chat/transcript-model.test.ts",
];

// https://vite.dev/config/ — tuned for the Tauri shell:
//   * relative `base` so the bundle loads from the `tauri://` asset protocol
//   * fixed dev port (tauri.conf.json `devUrl` points at 1420) and no auto-open
//   * `static/` as the public dir so `favicon.png` keeps its path
//   * `VITE_OPENALPACA_HOST=dev-server` adds the dev server's host plugin
//     (`scripts/dev-server-host.ts`, Q07), never under vitest
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    ...(process.env.VITE_OPENALPACA_HOST === "dev-server" && !process.env.VITEST
      ? [devServerHost()]
      : []),
  ],
  base: "./",
  publicDir: "static",
  // Don't wipe the Rust compiler's output during `tauri dev`.
  clearScreen: false,
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    port: 1420,
    strictPort: true,
    open: false,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    // All three Tauri webviews (WKWebView, WebView2, webkit2gtk) handle ES2022.
    target: "es2022",
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    css: true,
    // A worker thread gets its own copy of the environment, so a `TZ` written
    // at runtime cannot change its time zone; these two suites test what
    // happens only off UTC, so they keep child processes (forks).
    projects: [
      {
        extends: true,
        test: {
          name: "threads",
          pool: "threads",
          include: ["src/**/*.{test,spec}.{ts,tsx}", "scripts/**/*.test.ts"],
          exclude: [...configDefaults.exclude, ...TIME_ZONE_SUITES],
        },
      },
      {
        extends: true,
        test: {
          name: "tz-forks",
          pool: "forks",
          include: [...TIME_ZONE_SUITES],
        },
      },
    ],
  },
});
