import { useCallback, useEffect, useRef, useState } from "react";
import {
  plainTextTransport,
  type AskAIRequest,
  type AskAITransport,
  type HttpTransportOptions,
} from "@/components/editor/ai/transport";

export type { AskAIRequest, AskAITransport };

export type AskAIStatus = "idle" | "streaming" | "done" | "error";

export interface UseAskAIOptions {
  /** How requests reach your backend. Defaults to `plainTextTransport(endpoint, { headers })`. */
  transport?: AskAITransport;
  /** POST endpoint for the default plain-text transport. Ignored when `transport` is set. */
  endpoint?: string;
  /** Headers for the default transport, e.g. an auth token. Ignored when `transport` is set. */
  headers?: HttpTransportOptions["headers"];
}

function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

/**
 * Streams a completion through `transport` and accumulates it into
 * `output`. The latest options are read on each run, so inline objects
 * don't need memoizing.
 */
export function useAskAI({ transport, endpoint = "/api/ai", headers }: UseAskAIOptions = {}) {
  const [status, setStatus] = useState<AskAIStatus>("idle");
  const [output, setOutput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const optionsRef = useRef({ transport, endpoint, headers });
  useEffect(() => {
    optionsRef.current = { transport, endpoint, headers };
  }, [transport, endpoint, headers]);

  const run = useCallback(async (request: AskAIRequest) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setStatus("streaming");
    setOutput("");
    setError(null);

    const options = optionsRef.current;
    const send =
      options.transport ?? plainTextTransport(options.endpoint, { headers: options.headers });

    try {
      for await (const chunk of send(request, { signal: controller.signal })) {
        if (controller.signal.aborted) return;
        setOutput((prev) => prev + chunk);
      }
      if (!controller.signal.aborted) setStatus("done");
    } catch (err) {
      if (controller.signal.aborted || isAbort(err)) return;
      setError(err instanceof Error ? err.message : "Something went wrong");
      setStatus("error");
    }
  }, []);

  /** Aborts the request, keeping whatever output already arrived. */
  const stop = useCallback(() => {
    controllerRef.current?.abort();
    // The aborted run deliberately leaves status alone (so a new run()
    // aborting the old one doesn't clobber it) — settle it here.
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
