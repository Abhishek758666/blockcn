import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";

const root = createRoot(document.getElementById("root")!);

/**
 * PostHog is ~146 KB gzip. Load it in its own chunk so the demo main entry
 * stays under the check-main-chunk budget; analytics starts after that import.
 */
async function boot() {
  const [{ default: posthog }, { PostHogProvider }, { initPlaygroundPostHog }, { PostHogClicks }] =
    await Promise.all([
      import("posthog-js"),
      import("@posthog/react"),
      import("./analytics.ts"),
      import("./demo/PostHogClicks.tsx"),
    ]);

  // Init before render. The React guide drops any capture that happens first.
  initPlaygroundPostHog(posthog);

  root.render(
    <StrictMode>
      <PostHogProvider client={posthog}>
        <PostHogClicks />
        <App />
      </PostHogProvider>
    </StrictMode>,
  );
}

void boot();
