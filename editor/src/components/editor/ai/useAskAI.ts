import { useCallback, useEffect, useRef, useState } from "react";
import {
  AskAITruncatedError,
  plainTextTransport,
  type AskAIRequest,
  type AskAITransport,
  type AskAITruncation,
  type HttpTransportOptions,
} from "@/components/editor/ai/transport";

export type { AskAIRequest, AskAITransport, AskAITruncation };

/**
 * `truncated`: output arrived, then the stream failed (cut off, declined, or
 * the connection dropped). The partial output stays in `output`, and
 * `truncation` says why. `error`: it failed before any output.
 */
export type AskAIStatus = "idle" | "streaming" | "done" | "error" | "truncated";

export interface UseAskAIOptions {
  /** How requests reach your backend. Defaults to `plainTextTransport(endpoint, { headers })`. */
  transport?: AskAITransport;
  /** POST endpoint for the default plain-text transport. Ignored when `transport` is set. */
  endpoint?: string;
  /** Headers for the default transport, e.g. an auth token. Ignored when `transport` is set. */
  headers?: HttpTransportOptions["headers"];
  /** `error` for a failure that has no message. */
  failedMessage?: string;
}

function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

/**
 * Streams a completion through `transport` and accumulates it into
 * `output`. The latest options are read on each run, so inline objects
 * don't need memoizing.
 */
export function useAskAI({
  transport,
  endpoint = "/api/ai",
  headers,
  failedMessage = "Something went wrong",
}: UseAskAIOptions = {}) {
  const [status, setStatus] = useState<AskAIStatus>("idle");
  const [output, setOutput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [truncation, setTruncation] = useState<AskAITruncation | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const optionsRef = useRef({ transport, endpoint, headers, failedMessage });
  useEffect(() => {
    optionsRef.current = { transport, endpoint, headers, failedMessage };
  }, [transport, endpoint, headers, failedMessage]);

  const run = useCallback(async (request: AskAIRequest) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setStatus("streaming");
    setOutput("");
    setError(null);
    setTruncation(null);
    let received = false;

    const options = optionsRef.current;
    const send =
      options.transport ?? plainTextTransport(options.endpoint, { headers: options.headers });

    try {
      for await (const chunk of send(request, { signal: controller.signal })) {
        if (controller.signal.aborted) return;
        if (chunk) received = true;
        setOutput((prev) => prev + chunk);
      }
      if (!controller.signal.aborted) setStatus("done");
    } catch (err) {
      if (controller.signal.aborted || isAbort(err)) return;
      setError(err instanceof Error && err.message ? err.message : optionsRef.current.failedMessage);
      if (received) {
        setTruncation(err instanceof AskAITruncatedError ? err.reason : "error");
        setStatus("truncated");
      } else {
        setStatus("error");
      }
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
    setTruncation(null);
  }, []);

  return { status, output, error, truncation, run, stop, reset };
}
