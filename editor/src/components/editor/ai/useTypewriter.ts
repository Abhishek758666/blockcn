import { useEffect, useState } from "react";

/**
 * Reveals `text` gradually, one animation frame at a time, so bursty
 * streamed chunks read as steady typing. Speed scales with the backlog —
 * a big chunk catches up quickly instead of lagging far behind the stream.
 */
export function useTypewriter(text: string): { visible: string; caughtUp: boolean } {
  const [length, setLength] = useState(0);
  const shown = Math.min(length, text.length);

  useEffect(() => {
    if (shown >= text.length) return;
    const frame = requestAnimationFrame(() => {
      const backlog = text.length - shown;
      // Clamped: overshooting the end would look like a new, shorter run below.
      setLength(Math.min(text.length, shown + Math.max(2, Math.ceil(backlog / 16))));
    });
    return () => cancelAnimationFrame(frame);
  }, [text, shown]);

  // A new run clears `text`; start the reveal over rather than jumping ahead.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a new run clears the text, so the reveal starts over
    if (text.length < length) setLength(0);
  }, [text, length]);

  return { visible: text.slice(0, shown), caughtUp: shown >= text.length };
}
