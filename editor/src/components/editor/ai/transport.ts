import type { AskAIActionId } from "./actions";

/** Document text around the cursor, so the model can match tone and continuity. */
export interface AskAIContext {
  /** The document title (its first heading). */
  title?: string;
  /** Blocks before the current one, nearest last. */
  before?: string;
  /** The block(s) the cursor or selection is in. */
  current?: string;
  /** Blocks after the current one, nearest first. */
  after?: string;
}

export interface AskAIRequest {
  action: AskAIActionId;
  /** Selected text the action applies to; omitted for pure-generation actions. */
  text?: string;
  /** Free-text user prompt, either standalone ("custom") or refining another action. */
  instruction?: string;
  /** Tone/language variant for "tone" and "translate". */
  param?: string;
  /** Surrounding document text, capped by the panel's context budget. */
  context?: AskAIContext;
  /** Sent with every request from this panel. Your backend decides how to use it. */
  systemPrompt?: string;
}

/**
 * Sends one request and yields the completion as text chunks. Stop when
 * `signal` aborts. Throw to show an error in the panel.
 */
export type AskAITransport = (
  request: AskAIRequest,
  options: { signal: AbortSignal },
) => AsyncIterable<string>;

export interface HttpTransportOptions {
  /** Extra headers, e.g. `{ Authorization: "Bearer …" }`. A function runs per request, so tokens can refresh. */
  headers?: HeadersInit | (() => HeadersInit | Promise<HeadersInit>);
  credentials?: RequestCredentials;
  /** Replace `fetch`, e.g. to add retries or for tests. */
  fetch?: typeof fetch;
}

/** A failed Ask AI request. `status` is the HTTP status when there was one. */
export class AskAIError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "AskAIError";
    this.status = status;
  }
}

/** Why a stream ended early: the model declined, hit its output limit, or the request failed. */
export type AskAITruncation = "refusal" | "max_tokens" | "error";

/**
 * The server ended a stream that had started without finishing it. Whatever
 * arrived before is partial; the panel shows it as cut off.
 */
export class AskAITruncatedError extends AskAIError {
  reason: AskAITruncation;
  constructor(message: string, reason: AskAITruncation = "error") {
    super(message);
    this.name = "AskAITruncatedError";
    this.reason = reason;
  }
}

/** Response header: the server reports mid-stream failures in a trailer (blockcn example server, v1). */
export const STREAM_PROTOCOL_HEADER = "X-Blockcn-Stream";
/** Starts the plain-text error trailer; `{ error, reason }` JSON follows. NUL never appears in model text. */
export const STREAM_ERROR_TRAILER = "\n\u0000BLOCKCN_ERROR:";

function truncationFrom(payload: unknown): AskAITruncatedError {
  const record = (payload && typeof payload === "object" ? payload : {}) as { error?: unknown; reason?: unknown };
  const reason = record.reason === "refusal" || record.reason === "max_tokens" ? record.reason : "error";
  const message = typeof record.error === "string" && record.error ? record.error : "The response was cut off.";
  return new AskAITruncatedError(message, reason);
}

/**
 * Yields the text before STREAM_ERROR_TRAILER and throws the trailer as an
 * AskAITruncatedError. Text that might be the start of a trailer split across
 * chunks is held back until the next chunk shows what it is.
 */
async function* withErrorTrailer(chunks: AsyncIterable<string>): AsyncGenerator<string> {
  let pending = "";
  let trailer: string | null = null;
  for await (const chunk of chunks) {
    if (trailer !== null) {
      trailer += chunk;
      continue;
    }
    pending += chunk;
    const at = pending.indexOf(STREAM_ERROR_TRAILER);
    if (at !== -1) {
      if (at > 0) yield pending.slice(0, at);
      trailer = pending.slice(at + STREAM_ERROR_TRAILER.length);
      pending = "";
      continue;
    }
    // Hold back a suffix that is a prefix of the trailer ("\n", "\n\u0000B", …).
    let keep = 0;
    for (let length = Math.min(STREAM_ERROR_TRAILER.length - 1, pending.length); length > 0; length -= 1) {
      if (STREAM_ERROR_TRAILER.startsWith(pending.slice(-length))) {
        keep = length;
        break;
      }
    }
    const ready = pending.slice(0, pending.length - keep);
    pending = pending.slice(pending.length - keep);
    if (ready) yield ready;
  }
  if (trailer !== null) throw truncationFrom(tryJson(trailer));
  if (pending) yield pending;
}

async function errorMessage(response: Response): Promise<string> {
  const fallback = `Ask AI request failed (${response.status})`;
  let body = "";
  try {
    body = await response.text();
  } catch {
    return fallback;
  }
  try {
    const parsed = JSON.parse(body) as { error?: unknown; message?: unknown };
    const message = parsed.error ?? parsed.message;
    if (typeof message === "string" && message) return message;
    if (message && typeof message === "object" && "message" in message) {
      return String((message as { message: unknown }).message);
    }
  } catch {
    // Not JSON; use the text below.
  }
  const text = body.trim();
  return text && text.length <= 300 && !text.startsWith("<") ? text : fallback;
}

async function post(
  endpoint: string,
  body: unknown,
  signal: AbortSignal,
  options: HttpTransportOptions,
  accept: string,
): Promise<ReadableStream<Uint8Array>> {
  const extra = typeof options.headers === "function" ? await options.headers() : options.headers;
  const headers = new Headers(extra);
  if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (!headers.has("Accept")) headers.set("Accept", accept);

  const response = await (options.fetch ?? fetch)(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal,
    credentials: options.credentials,
  });
  if (!response.ok) throw new AskAIError(await errorMessage(response), response.status);
  if (!response.body) throw new AskAIError("Ask AI response has no body.", response.status);
  return response.body;
}

/** Decodes a byte stream to text chunks, cancelling it if the consumer stops early. */
export async function* readText(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let done = false;
  try {
    for (;;) {
      const result = await reader.read();
      if (result.done) {
        done = true;
        break;
      }
      const text = decoder.decode(result.value, { stream: true });
      if (text) yield text;
    }
    const tail = decoder.decode();
    if (tail) yield tail;
  } finally {
    if (!done) await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

/** Splits a text stream into lines (LF or CRLF), including a final unterminated line. */
async function* readLines(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  let buffer = "";
  for await (const text of readText(body)) {
    buffer += text;
    let newline = buffer.indexOf("\n");
    while (newline !== -1) {
      yield buffer.slice(0, newline).replace(/\r$/, "");
      buffer = buffer.slice(newline + 1);
      newline = buffer.indexOf("\n");
    }
  }
  if (buffer) yield buffer.replace(/\r$/, "");
}

export interface ServerSentEvent {
  event: string;
  data: string;
}

/** Parses a `text/event-stream` body into events. Comments and `id`/`retry` fields are skipped. */
export async function* readServerSentEvents(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<ServerSentEvent> {
  let event = "message";
  let data: string[] = [];
  const flush = () => {
    const out = data.length ? { event, data: data.join("\n") } : null;
    event = "message";
    data = [];
    return out;
  };
  for await (const line of readLines(body)) {
    if (line === "") {
      const out = flush();
      if (out) yield out;
      continue;
    }
    if (line.startsWith(":")) continue;
    const colon = line.indexOf(":");
    const field = colon === -1 ? line : line.slice(0, colon);
    const value = colon === -1 ? "" : line.slice(colon + 1).replace(/^ /, "");
    if (field === "event") event = value;
    else if (field === "data") data.push(value);
  }
  const out = flush();
  if (out) yield out;
}

function tryJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

/**
 * Default SSE payload reader: a JSON string, or an object with `text`,
 * `delta`, `content` or an OpenAI-style `choices[0].delta.content`. Anything
 * that isn't JSON is used as-is.
 */
export function defaultSseText(data: string): string | null {
  const parsed = tryJson(data);
  if (parsed === undefined) return data;
  if (typeof parsed === "string") return parsed;
  if (!parsed || typeof parsed !== "object") return null;
  const record = parsed as Record<string, unknown>;
  if (typeof record.error === "string") throw new AskAIError(record.error);
  for (const key of ["text", "delta", "content"]) {
    if (typeof record[key] === "string") return record[key] as string;
  }
  const choice = (record.choices as { delta?: { content?: unknown } }[] | undefined)?.[0];
  return typeof choice?.delta?.content === "string" ? choice.delta.content : null;
}

function errorFromEvent(data: string): AskAIError {
  const parsed = tryJson(data) as { error?: unknown; errorText?: unknown; message?: unknown; reason?: unknown } | undefined;
  if (parsed && typeof parsed === "object" && "reason" in parsed) return truncationFrom(parsed);
  const message = parsed?.error ?? parsed?.errorText ?? parsed?.message ?? data;
  return new AskAIError(typeof message === "string" && message ? message : "Ask AI stream failed.");
}

/**
 * POSTs the request as JSON and yields the response body as it arrives.
 * This is the original wire format and the panel's default. When the
 * response has `X-Blockcn-Stream: v1`, a failure after the stream started
 * arrives as a trailer and is thrown as AskAITruncatedError.
 */
export function plainTextTransport(
  endpoint = "/api/ai",
  options: HttpTransportOptions = {},
): AskAITransport {
  return async function* (request, { signal }) {
    const fetcher = options.fetch ?? fetch;
    let response: Response | undefined;
    const capture: typeof fetch = async (input, init) => (response = await fetcher(input, init));
    const body = await post(endpoint, request, signal, { ...options, fetch: capture }, "text/plain");
    const text = readText(body);
    yield* response?.headers.get(STREAM_PROTOCOL_HEADER) === "v1" ? withErrorTrailer(text) : text;
  };
}

export interface SseTransportOptions extends HttpTransportOptions {
  /** Pull the text out of one event's `data`. Return null to skip it. Defaults to `defaultSseText`. */
  parse?: (data: string, event: string) => string | null | undefined;
}

/**
 * POSTs the request as JSON and reads server-sent events. `data: [DONE]`
 * ends the stream, and an `event: error` event becomes an error. The
 * example server answers with SSE when sent `Accept: text/event-stream`.
 */
export function sseTransport(endpoint = "/api/ai", options: SseTransportOptions = {}): AskAITransport {
  const parse = options.parse ?? defaultSseText;
  return async function* (request, { signal }) {
    const body = await post(endpoint, request, signal, options, "text/event-stream");
    for await (const { event, data } of readServerSentEvents(body)) {
      if (data === "[DONE]") return;
      if (event === "error") throw errorFromEvent(data);
      const text = parse(data, event);
      if (text) yield text;
    }
  };
}

/**
 * Talks to a route built with the Vercel AI SDK. The body is the request
 * plus `prompt` (the instruction, else the selected text), which is what
 * `useCompletion` sends. Reads any of the SDK's responses:
 * `toUIMessageStreamResponse()` (SSE with `text-delta` chunks),
 * `toDataStreamResponse()` (`0:"text"` lines) and `toTextStreamResponse()`.
 */
export function aiSdkTransport(endpoint = "/api/completion", options: HttpTransportOptions = {}): AskAITransport {
  return async function* (request, { signal }) {
    const prompt = request.instruction ?? request.text ?? "";
    const fetcher = options.fetch ?? fetch;
    let response: Response | undefined;
    // Keep the response so its headers can pick a parser.
    const capture: typeof fetch = async (input, init) => (response = await fetcher(input, init));
    const body = await post(
      endpoint,
      { prompt, ...request },
      signal,
      { ...options, fetch: capture },
      "text/event-stream, text/plain",
    );

    const contentType = response?.headers.get("Content-Type") ?? "";
    if (response?.headers.has("x-vercel-ai-data-stream")) {
      for await (const line of readLines(body)) {
        const colon = line.indexOf(":");
        if (colon === -1) continue;
        const code = line.slice(0, colon);
        const value = tryJson(line.slice(colon + 1));
        if (code === "0" && typeof value === "string") yield value;
        if (code === "3") throw new AskAIError(typeof value === "string" ? value : "Ask AI stream failed.");
      }
      return;
    }
    if (response?.headers.has("x-vercel-ai-ui-message-stream") || contentType.includes("text/event-stream")) {
      for await (const { data } of readServerSentEvents(body)) {
        if (data === "[DONE]") return;
        const chunk = tryJson(data) as { type?: string; delta?: unknown; textDelta?: unknown; errorText?: unknown } | undefined;
        if (!chunk) continue;
        if (chunk.type === "text-delta") {
          const text = chunk.delta ?? chunk.textDelta;
          if (typeof text === "string" && text) yield text;
        } else if (chunk.type === "error") {
          throw new AskAIError(typeof chunk.errorText === "string" ? chunk.errorText : "Ask AI stream failed.");
        }
      }
      return;
    }
    yield* readText(body);
  };
}
