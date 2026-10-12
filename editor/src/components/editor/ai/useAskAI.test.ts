import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";
import { useAskAI } from "@/components/editor/ai/useAskAI";
import { AskAITruncatedError, type AskAITransport } from "@/components/editor/ai/transport";

it("streams chunks from a custom transport into output", async () => {
  const seen: unknown[] = [];
  const transport: AskAITransport = async function* (request) {
    seen.push(request);
    yield "Hello";
    yield ", world";
  };
  const { result } = renderHook(() => useAskAI({ transport }));

  await act(() => result.current.run({ action: "improve", text: "hi", context: { current: "hi" } }));

  expect(result.current.output).toBe("Hello, world");
  expect(result.current.status).toBe("done");
  expect(seen).toEqual([{ action: "improve", text: "hi", context: { current: "hi" } }]);
});

it("A1: an error after output arrived is 'truncated', keeping the partial output and the reason", async () => {
  const transport: AskAITransport = async function* () {
    yield "partial";
    throw new AskAITruncatedError("The response hit the output limit and was cut off.", "max_tokens");
  };
  const { result } = renderHook(() => useAskAI({ transport }));

  await act(() => result.current.run({ action: "improve" }));

  expect(result.current.status).toBe("truncated");
  expect(result.current.error).toBe("The response hit the output limit and was cut off.");
  expect(result.current.truncation).toBe("max_tokens");
  expect(result.current.output).toBe("partial");
});

it("A1: any failure mid-stream (e.g. a dropped connection) is 'truncated', never 'done'", async () => {
  const transport: AskAITransport = async function* () {
    yield "partial";
    throw new Error("network error");
  };
  const { result } = renderHook(() => useAskAI({ transport }));
  await act(() => result.current.run({ action: "improve" }));
  expect(result.current.status).toBe("truncated");
  expect(result.current.truncation).toBe("error");
});

it("reports errors before any output as 'error'", async () => {
  const transport: AskAITransport = () => ({
    [Symbol.asyncIterator]: () => ({ next: () => Promise.reject(new Error("Rate limited")) }),
  });
  const { result } = renderHook(() => useAskAI({ transport }));

  await act(() => result.current.run({ action: "improve" }));

  expect(result.current.status).toBe("error");
  expect(result.current.error).toBe("Rate limited");
  expect(result.current.output).toBe("");
});

it("stop aborts the signal and keeps what arrived", async () => {
  let signal: AbortSignal | undefined;
  let release!: () => void;
  const transport: AskAITransport = async function* (_request, options) {
    signal = options.signal;
    yield "first";
    await new Promise<void>((resolve) => (release = resolve));
    yield "never shown";
  };
  const { result } = renderHook(() => useAskAI({ transport }));

  let running!: Promise<void>;
  act(() => {
    running = result.current.run({ action: "continue" });
  });
  await waitFor(() => expect(result.current.output).toBe("first"));
  act(() => result.current.stop());
  release();
  await act(() => running);

  expect(signal?.aborted).toBe(true);
  expect(result.current.status).toBe("done");
  expect(result.current.output).toBe("first");
});
