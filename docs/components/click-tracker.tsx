'use client';

import { usePostHog } from '@posthog/next';
import { useEffect } from 'react';

const CONTROL = "a, button, [role='menuitem'], [role='option']";

export function ClickTracker({ surface }: { surface: string }) {
  const posthog = usePostHog();

  useEffect(() => {
    if (!posthog) return;

    function onClick(event: MouseEvent) {
      const node = event.target;
      if (!(node instanceof Element)) return;
      const control = node.closest(CONTROL);
      if (!(control instanceof HTMLElement)) return;
      const label = (control.getAttribute('aria-label') || control.innerText || '').replace(/\s+/g, ' ').trim();
      if (!label || label.length > 120) return;
      const anchor = control instanceof HTMLAnchorElement ? control : control.closest('a');
      posthog.capture('clicked', {
        surface,
        label,
        ...(anchor instanceof HTMLAnchorElement ? { href: anchor.href.slice(0, 200) } : {}),
      });
    }

    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [posthog, surface]);

  return null;
}
