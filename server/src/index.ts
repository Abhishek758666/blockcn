import "dotenv/config";
import express from "express";
import cors, { type CorsOptions } from "cors";
import { createCollaborationFromEnv } from "./collaboration.js";
import { attachAI, describeAI } from "./ai/route.js";
import { attachUploads, describeUploads } from "./uploads.js";

const PORT = Number(process.env.PORT) || 8001;

/**
 * CORS_ORIGINS is a comma-separated allowlist ("*" allows any origin). When
 * unset, only localhost origins are allowed, which suits local development.
 * Requests without an Origin header (curl, server-to-server) aren't affected;
 * CORS only governs browsers.
 */
function corsOptions(): CorsOptions {
  const configured = process.env.CORS_ORIGINS?.split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean);
  if (configured?.includes("*")) return { origin: true };
  const isLocalhost = (origin: string) =>
    /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin);
  return {
    origin: (origin, done) => {
      if (!origin) return done(null, true);
      const allowed = configured?.length ? configured.includes(origin) : isLocalhost(origin);
      done(null, allowed);
    },
  };
}

const app = express();
// Behind a proxy, set TRUST_PROXY (e.g. 1) so rate limits see the client's IP.
if (process.env.TRUST_PROXY) {
  const value = process.env.TRUST_PROXY;
  app.set("trust proxy", /^\d+$/.test(value) ? Number(value) : value);
}
app.use(cors(corsOptions()));
attachAI(app);
attachUploads(app);

const collaboration = createCollaborationFromEnv();

const server = app.listen(PORT, () => {
  console.log(`${describeAI()} on http://localhost:${PORT}`);
  console.log(`${collaboration.describe()} (ws://localhost:${PORT})`);
  console.log(describeUploads());
});
collaboration.attach(server);

/** How long shutdown may take to write pending documents before giving up. */
const SHUTDOWN_TIMEOUT_MS = Number(process.env.COLLAB_SHUTDOWN_TIMEOUT_MS) || 10_000;
let shuttingDown = false;

async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal}: saving open documents…`);
  const timeout = setTimeout(() => {
    console.error(`Shutdown took longer than ${SHUTDOWN_TIMEOUT_MS} ms; exiting with unsaved changes.`);
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  timeout.unref();

  server.close();
  try {
    await collaboration.close();
    process.exit(0);
  } catch (error) {
    console.error("Shutdown failed:", error);
    process.exit(1);
  }
}

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => void shutdown(signal));
}
