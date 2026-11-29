import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

// The example server and the demo app, on ports that don't clash with `pnpm dev`.
export const SERVER_PORT = 8011;
export const APP_PORT = 5183;
/** Stands in for the Anthropic API behind the example server's /api/ai. */
export const AI_STUB_PORT = 8012;
export const COLLAB_SECRET = "e2e-collab-secret-that-is-at-least-32-chars";
const data = mkdtempSync(path.join(os.tmpdir(), "blockcn-e2e-"));

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  // One worker. The functional suite should finish within 4 minutes; the
  // measured time is recorded on the Q1 line in FIX_PROGRESS.md.
  expect: {
    timeout: 10_000,
    toHaveScreenshot: {
      animations: "disabled",
      caret: "hide",
      scale: "css",
    },
  },
  fullyParallel: false,
  workers: 1,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: `http://localhost:${APP_PORT}`,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "node e2e/ai-provider-stub.mjs",
      port: AI_STUB_PORT,
      reuseExistingServer: false,
      env: { PORT: String(AI_STUB_PORT) },
    },
    {
      command: "pnpm exec tsx src/index.ts",
      cwd: path.resolve(import.meta.dirname, "../server"),
      port: SERVER_PORT,
      reuseExistingServer: false,
      env: {
        PORT: String(SERVER_PORT),
        ENABLE_UPLOADS: "true",
        UPLOADS_ALLOW_ANONYMOUS: "true",
        UPLOAD_DIR: path.join(data, "uploads"),
        COLLAB_SECRET,
        COLLAB_ALLOW_ANONYMOUS: "true",
        COLLAB_SEED: "demo",
        COLLAB_STORAGE: "file",
        COLLAB_DATA_DIR: path.join(data, "rooms"),
        // The real /api/ai route and Anthropic SDK, talking to the stub.
        AI_PROVIDER: "anthropic",
        ANTHROPIC_API_KEY: "e2e-stub",
        ANTHROPIC_BASE_URL: `http://localhost:${AI_STUB_PORT}`,
        ANTHROPIC_FALLBACKS: "off",
      },
    },
    {
      command: `pnpm exec vite --port ${APP_PORT} --strictPort`,
      port: APP_PORT,
      reuseExistingServer: false,
      env: {
        VITE_COLLAB_URL: `ws://localhost:${SERVER_PORT}/collaboration`,
        VITE_UPLOAD_URL: `http://localhost:${SERVER_PORT}/api/upload`,
        VITE_UPLOAD_TOKEN: "",
        // Cross-origin (5183 → 8011), as in a real deployment with a separate API server.
        VITE_AI_URL: `http://localhost:${SERVER_PORT}/api/ai`,
      },
    },
  ],
});
