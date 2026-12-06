"use client";

import { usePostHog } from "@posthog/next";
import { useEffect } from "react";

const CONTROL = "a, button, [role='menuitem'], [role='option']";
// The live editor on the page holds the visitor's document. Clicks inside it stay out of analytics.
const SKIP =
  ".ProseMirror, [contenteditable='true'], [data-blockcn-comments], [data-blockcn-comments-sidebar], [data-comment-thread-view]";

export function ClickTracker({ surface }: { surface: string }) {
  const posthog = usePostHog();

  useEffect(() => {
    if (!posthog) return;

    function onClick(event: MouseEvent) {
      const node = event.target;
      if (!(node instanceof Element)) return;
      const control = node.closest(CONTROL);
      if (!(control instanceof HTMLElement) || control.closest(SKIP)) return;
      const label = controlLabel(control);
      if (!label) return;
      const anchor = control instanceof HTMLAnchorElement ? control : control.closest("a");
      posthog.capture("clicked", {
        surface,
        label,
        ...(anchor instanceof HTMLAnchorElement ? { href: anchor.href.slice(0, 200) } : {}),
      });
    }

    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [posthog, surface]);

  return null;
}

function controlLabel(control: HTMLElement): string | undefined {
  const label = (control.getAttribute("aria-label") || control.innerText || "").replace(/\s+/g, " ").trim();
  if (!label || label.length > 120) return;
  return label;
}
