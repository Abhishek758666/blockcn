import { useCallback, useRef, useState } from "react";
import type { AskAIActionId } from "@/components/editor/ai/actions";

export type AskAIStatus = "idle" | "streaming" | "done" | "error";

export interface AskAIRequest {
  action: AskAIActionId;
  /** Selected text the action applies to; omitted for pure-generation actions. */
  text?: string;
  /** Free-text user prompt, either standalone ("custom") or refining another action. */
  instruction?: string;
  /** Tone/language variant for "tone" and "translate". */
  param?: string;
}

export interface UseAskAIOptions {
  /** POST endpoint that streams the completion back as plain text chunks. Point this at your own backend. */
  endpoint?: string;
}

/**
 * Streams a completion from `endpoint` and accumulates it into `output`.
 * The wire format is intentionally plain text (not SSE/JSON) so any backend
 * that streams a text body works without a client-side parser.
 */
export function useAskAI({ endpoint = "/api/ai" }: UseAskAIOptions = {}) {
  const [status, setStatus] = useState<AskAIStatus>("idle");
  const [output, setOutput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const run = useCallback(
    async (request: AskAIRequest) => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;

      setStatus("streaming");
      setOutput("");
      setError(null);

      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(request),
          signal: controller.signal,
        });

        if (!response.ok || !response.body) {
          throw new Error(`Ask AI request failed (${response.status})`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          setOutput((prev) => prev + decoder.decode(value, { stream: true }));
        }

        setStatus("done");
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Something went wrong");
        setStatus("error");
      }
    },
    [endpoint],
  );

  /** Aborts the request, keeping whatever output already arrived. */
  const stop = useCallback(() => {
    controllerRef.current?.abort();
    // The aborted fetch's catch deliberately leaves status alone (so a new
    // run() aborting the old one doesn't clobber it) — settle it here.
    setStatus((current) => (current === "streaming" ? "done" : current));
  }, []);

  const reset = useCallback(() => {
    controllerRef.current?.abort();
    setStatus("idle");
    setOutput("");
    setError(null);
  }, []);

  return { status, output, error, run, stop, reset };
}
