import { describe, expect, it, vi } from "vitest";
import {
  AskAIError,
  AskAITruncatedError,
  aiSdkTransport,
  defaultSseText,
  plainTextTransport,
  readServerSentEvents,
  sseTransport,
  type AskAITransport,
} from "@/components/editor/ai/transport";

const encoder = new TextEncoder();

/** A body that emits each string as its own chunk, so parsers see arbitrary splits. */
function streamOf(chunks: (string | Uint8Array)[]) {
  let cancelled = false;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      const next = chunks.shift();
      if (next === undefined) controller.close();
      else controller.enqueue(typeof next === "string" ? encoder.encode(next) : next);
    },
    cancel() {
      cancelled = true;
    },
  });
  return { stream, wasCancelled: () => cancelled };
}

function mockFetch(
  chunks: (string | Uint8Array)[],
  init: { status?: number; headers?: Record<string, string> } = {},
) {
  const body = streamOf(chunks);
  const fetch = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
    new Response(body.stream, { status: init.status ?? 200, headers: init.headers }),
  );
  return { fetch: fetch as unknown as typeof globalThis.fetch & typeof fetch, body };
}

async function collect(transport: AskAITransport, signal = new AbortController().signal) {
  const out: string[] = [];
  for await (const chunk of transport({ action: "improve", text: "hi" }, { signal })) out.push(chunk);
  return out;
}

function sentInit(fetch: ReturnType<typeof mockFetch>["fetch"]) {
  return fetch.mock.calls[0][1] as RequestInit & { headers: Headers };
}

describe("plainTextTransport", () => {
  it("posts JSON and yields the body as it streams, across split UTF-8", async () => {
    const euro = encoder.encode("€");
    const { fetch } = mockFetch(["Hel", "lo ", euro.slice(0, 2), euro.slice(2), "!"]);
    const out = await collect(plainTextTransport("/api/ai", { fetch }));

    expect(out.join("")).toBe("Hello €!");
    const init = sentInit(fetch);
    expect(fetch.mock.calls[0][0]).toBe("/api/ai");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ action: "improve", text: "hi" });
    expect(init.headers.get("Content-Type")).toBe("application/json");
  });

  it("sends custom headers, including ones computed per request", async () => {
    let token = 0;
    const { fetch } = mockFetch(["ok"]);
    await collect(
      plainTextTransport("/api/ai", {
        fetch,
        headers: async () => ({ Authorization: `Bearer t${++token}` }),
      }),
    );
    expect(sentInit(fetch).headers.get("Authorization")).toBe("Bearer t1");
  });

  it("turns error responses into AskAIError with the server's message", async () => {
    const { fetch } = mockFetch([JSON.stringify({ error: "Too many Ask AI requests." })], { status: 429 });
    const error = await collect(plainTextTransport("/api/ai", { fetch })).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AskAIError);
    expect(error).toMatchObject({ message: "Too many Ask AI requests.", status: 429 });

    const html = mockFetch(["<html>Bad gateway</html>"], { status: 502 });
    await expect(collect(plainTextTransport("/x", { fetch: html.fetch }))).rejects.toThrow(
      "Ask AI request failed (502)",
    );
  });

  it("cancels the body when the consumer stops early", async () => {
    const { fetch, body } = mockFetch(["a", "b", "c"]);
    for await (const chunk of plainTextTransport("/api/ai", { fetch })(
      { action: "improve" },
      { signal: new AbortController().signal },
    )) {
      expect(chunk).toBe("a");
      break;
    }
    expect(body.wasCancelled()).toBe(true);
  });

  it("passes the abort signal to fetch", async () => {
    const { fetch } = mockFetch(["a"]);
    const controller = new AbortController();
    await collect(plainTextTransport("/api/ai", { fetch }), controller.signal);
    expect(sentInit(fetch).signal).toBe(controller.signal);
  });
});

describe("readServerSentEvents", () => {
  it("handles CRLF, multi-line data, comments, named events and lines split across chunks", async () => {
    const { stream } = streamOf([
      ": keep-alive\r\n",
      "data: one\r\n\r\nevent: custom\ndata: two\nda",
      "ta: lines\n\nid: 7\ndata: last",
    ]);
    const events = [];
    for await (const event of readServerSentEvents(stream)) events.push(event);
    expect(events).toEqual([
      { event: "message", data: "one" },
      { event: "custom", data: "two\nlines" },
      { event: "message", data: "last" },
    ]);
  });
});

describe("sseTransport", () => {
  it("reads JSON text events until [DONE] and asks for an event stream", async () => {
    const { fetch } = mockFetch([
      'data: {"text":"Hel',
      'lo"}\n\n',
      'data: " world"\n\n',
      "data: [DONE]\n\n",
      'data: {"text":"ignored"}\n\n',
    ]);
    expect((await collect(sseTransport("/api/ai", { fetch }))).join("")).toBe("Hello world");
    expect(sentInit(fetch).headers.get("Accept")).toBe("text/event-stream");
  });

  it("throws on an error event, keeping chunks that already arrived", async () => {
    const { fetch } = mockFetch(['data: {"text":"partial"}\n\n', 'event: error\ndata: {"error":"Model overloaded"}\n\n']);
    const out: string[] = [];
    const run = async () => {
      for await (const chunk of sseTransport("/api/ai", { fetch })({ action: "x" }, { signal: new AbortController().signal })) {
        out.push(chunk);
      }
    };
    await expect(run()).rejects.toThrow("Model overloaded");
    expect(out).toEqual(["partial"]);
  });

  it("accepts a custom parser", async () => {
    const { fetch } = mockFetch(['event: token\ndata: {"t":"a"}\n\n', 'event: ping\ndata: {}\n\n', 'event: token\ndata: {"t":"b"}\n\n']);
    const parse = (data: string, event: string) => (event === "token" ? (JSON.parse(data) as { t: string }).t : null);
    expect(await collect(sseTransport("/api/ai", { fetch, parse }))).toEqual(["a", "b"]);
  });

  it("default parser understands common payload shapes", () => {
    expect(defaultSseText("plain")).toBe("plain");
    expect(defaultSseText('{"delta":"d"}')).toBe("d");
    expect(defaultSseText('{"choices":[{"delta":{"content":"c"}}]}')).toBe("c");
    expect(defaultSseText('{"other":1}')).toBeNull();
    expect(() => defaultSseText('{"error":"nope"}')).toThrow("nope");
  });
});

describe("aiSdkTransport", () => {
  it("sends useCompletion's prompt field alongside the request", async () => {
    const { fetch } = mockFetch(["text"]);
    await aiSdkTransport("/api/completion", { fetch })(
      { action: "custom", text: "selected", instruction: "make it fun" },
      { signal: new AbortController().signal },
    )[Symbol.asyncIterator]().next();
    expect(JSON.parse(sentInit(fetch).body as string)).toEqual({
      prompt: "make it fun",
      action: "custom",
      text: "selected",
      instruction: "make it fun",
    });
  });

  it("reads a UI message stream (toUIMessageStreamResponse)", async () => {
    const { fetch } = mockFetch(
      [
        'data: {"type":"start"}\n\n',
        'data: {"type":"text-start","id":"t"}\n\n',
        'data: {"type":"text-delta","id":"t","delta":"Hi "}\n\n',
        'data: {"type":"text-delta","id":"t","delta":"there"}\n\n',
        'data: {"type":"finish"}\n\n',
        "data: [DONE]\n\n",
      ],
      { headers: { "Content-Type": "text/event-stream", "x-vercel-ai-ui-message-stream": "v1" } },
    );
    expect((await collect(aiSdkTransport("/api/completion", { fetch }))).join("")).toBe("Hi there");
  });

  it("surfaces UI message stream errors", async () => {
    const { fetch } = mockFetch(['data: {"type":"error","errorText":"Quota exceeded"}\n\n'], {
      headers: { "Content-Type": "text/event-stream" },
    });
    await expect(collect(aiSdkTransport("/api/completion", { fetch }))).rejects.toThrow("Quota exceeded");
  });

  it("reads the data stream protocol (toDataStreamResponse)", async () => {
    const { fetch } = mockFetch(['f:{"messageId":"m"}\n0:"Hel', 'lo"\n0:" again"\ne:{"finishReason":"stop"}\n'], {
      headers: { "x-vercel-ai-data-stream": "v1" },
    });
    expect((await collect(aiSdkTransport("/api/completion", { fetch }))).join("")).toBe("Hello again");

    const failing = mockFetch(['0:"a"\n3:"Rate limited"\n'], { headers: { "x-vercel-ai-data-stream": "v1" } });
    await expect(collect(aiSdkTransport("/x", { fetch: failing.fetch }))).rejects.toThrow("Rate limited");
  });

  it("falls back to plain text (toTextStreamResponse)", async () => {
    const { fetch } = mockFetch(["just ", "text"], { headers: { "Content-Type": "text/plain; charset=utf-8" } });
    expect((await collect(aiSdkTransport("/api/completion", { fetch }))).join("")).toBe("just text");
  });
});

describe("A1: cut-off streams", () => {
  const TRAILER = "\n\u0000BLOCKCN_ERROR:";
  const v1 = { headers: { "X-Blockcn-Stream": "v1" } };

  async function settle(transport: AskAITransport) {
    const out: string[] = [];
    try {
      for await (const chunk of transport({ action: "continue" }, { signal: new AbortController().signal })) out.push(chunk);
      return { text: out.join(""), error: null as unknown };
    } catch (error) {
      return { text: out.join(""), error };
    }
  }

  it("plain text: strips the trailer and throws AskAITruncatedError with the reason, keeping the partial text", async () => {
    const payload = JSON.stringify({ error: "The response hit the output limit and was cut off.", reason: "max_tokens" });
    // Split the trailer across chunks, including between the newline and NUL.
    const { fetch } = mockFetch(["Partial answer", "\n", `\u0000BLOCKCN_`, `ERROR:${payload.slice(0, 10)}`, payload.slice(10)], v1);
    const { text, error } = await settle(plainTextTransport("/api/ai", { fetch }));
    expect(text).toBe("Partial answer");
    expect(error).toBeInstanceOf(AskAITruncatedError);
    expect(error).toMatchObject({ reason: "max_tokens", message: "The response hit the output limit and was cut off." });
  });

  it("plain text: a trailing newline that isn't a trailer is still delivered", async () => {
    const { fetch } = mockFetch(["Line one\n", "Line two\n"], v1);
    const { text, error } = await settle(plainTextTransport("/api/ai", { fetch }));
    expect(error).toBeNull();
    expect(text).toBe("Line one\nLine two\n");
  });

  it("plain text: refusal and generic errors come through as their reasons", async () => {
    for (const reason of ["refusal", "error"]) {
      const { fetch } = mockFetch(["x", `${TRAILER}${JSON.stringify({ error: "stop", reason })}`], v1);
      const { error } = await settle(plainTextTransport("/api/ai", { fetch }));
      expect(error).toMatchObject({ reason, message: "stop" });
    }
  });

  it("plain text without the protocol header passes NUL text through unchanged", async () => {
    const { fetch } = mockFetch([`a${TRAILER}{"error":"x"}`]);
    const { text, error } = await settle(plainTextTransport("/api/ai", { fetch }));
    expect(error).toBeNull();
    expect(text).toBe(`a${TRAILER}{"error":"x"}`);
  });

  it("SSE: an error event with a reason is an AskAITruncatedError", async () => {
    const { fetch } = mockFetch([
      'data: {"text":"Part"}\n\n',
      'event: error\ndata: {"error":"The model declined this request.","reason":"refusal"}\n\n',
    ]);
    const { text, error } = await settle(sseTransport("/api/ai", { fetch }));
    expect(text).toBe("Part");
    expect(error).toBeInstanceOf(AskAITruncatedError);
    expect(error).toMatchObject({ reason: "refusal" });
  });
});
