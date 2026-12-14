import { usePostHog } from "@posthog/react";
import { useEffect } from "react";
import { trackPlaygroundClick } from "@/analytics";

/** Listens for clicks once the PostHog React client from main.tsx is ready. */
export function PostHogClicks() {
  const posthog = usePostHog();

  useEffect(() => {
    if (!posthog) return;
    const onClick = (event: MouseEvent) => trackPlaygroundClick(posthog, event);
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [posthog]);

  return null;
}
