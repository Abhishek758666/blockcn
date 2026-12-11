import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import posthog from "posthog-js";
import { PostHogProvider } from "@posthog/react";
import { initPlaygroundPostHog } from "./analytics.ts";
import { PostHogClicks } from "./demo/PostHogClicks.tsx";
import "./index.css";
import App from "./App.tsx";

// Init before render. The React guide drops any capture that happens first.
initPlaygroundPostHog(posthog);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PostHogProvider client={posthog}>
      <PostHogClicks />
      <App />
    </PostHogProvider>
  </StrictMode>,
);
