import express, { type ErrorRequestHandler, type Express, type Request, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import {
  LONG_FORM_ACTIONS,
  buildSystemPrompt,
  buildUserContent,
  parseAskAIRequest,
  type AskAILimits,
} from "./prompts.js";
import { ProviderError, createProvider } from "./providers.js";

export const AI_PATH = "/api/ai";

function envNumber(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

const MAX_OUTPUT_TOKENS = envNumber("AI_MAX_OUTPUT_TOKENS", 4096);
const LONG_FORM_MAX_OUTPUT_TOKENS = envNumber("AI_LONG_FORM_MAX_OUTPUT_TOKENS", 16384);

const LIMITS: AskAILimits = {
  maxTextChars: envNumber("AI_MAX_TEXT_CHARS", 12_000),
  maxInstructionChars: envNumber("AI_MAX_INSTRUCTION_CHARS", 2_000),
  maxContextChars: envNumber("AI_MAX_CONTEXT_CHARS", 8_000),
};

export function maxOutputTokensFor(action: string): number {
  return LONG_FORM_ACTIONS.has(action) ? LONG_FORM_MAX_OUTPUT_TOKENS : MAX_OUTPUT_TOKENS;
}

const provider = createProvider();

const limiter = rateLimit({
  windowMs: envNumber("AI_RATE_LIMIT_WINDOW_MS", 60_000),
  limit: envNumber("AI_RATE_LIMIT", 20),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many Ask AI requests. Try again in a minute." },
});

const jsonBody = express.json({ limit: process.env.AI_MAX_BODY || "64kb" });

/** Turns body-parser errors (too large, bad JSON) into the `{ error }` shape. */
const handleBodyError: ErrorRequestHandler = (error, _req, res, next) => {
  const status = (error as { status?: number }).status;
  if (status === 413) {
    res.status(413).json({ error: "Request is too large." });
    return;
  }
  if (status === 400) {
    res.status(400).json({ error: "Request body is not valid JSON." });
    return;
  }
  next(error);
};

function wantsEventStream(req: Request): boolean {
  return (req.get("accept") ?? "").includes("text/event-stream");
}

async function handleAskAI(req: Request, res: Response) {
  const missing = provider.missingConfig();
  if (missing) {
    res.status(500).json({ error: `${missing} on the server. Add it to server/.env (see .env.example).` });
    return;
  }

  const parsed = parseAskAIRequest(req.body, LIMITS);
  if (!parsed.ok) {
    res.status(parsed.status).json({ error: parsed.error });
    return;
  }
  const request = parsed.value;

  // Stop paying for tokens nobody will read.
  const controller = new AbortController();
  res.on("close", () => {
    if (!res.writableEnded) controller.abort();
  });

  const sse = wantsEventStream(req);
  try {
    const stream = provider.stream({
      system: buildSystemPrompt(request.action, request.param),
      user: buildUserContent(request),
      maxOutputTokens: maxOutputTokensFor(request.action),
      signal: controller.signal,
    });

    for await (const text of stream) {
      if (!res.headersSent) {
        res.setHeader("Content-Type", sse ? "text/event-stream" : "text/plain; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        if (sse) res.setHeader("X-Accel-Buffering", "no");
      }
      res.write(sse ? `data: ${JSON.stringify({ text })}\n\n` : text);
    }
    if (!res.headersSent) {
      res.setHeader("Content-Type", sse ? "text/event-stream" : "text/plain; charset=utf-8");
    }
    if (sse) res.write("data: [DONE]\n\n");
    res.end();
  } catch (error) {
    if (controller.signal.aborted) return;
    // Provider errors can carry request ids or account details; log them, send a generic message.
    const message = error instanceof ProviderError ? error.message : "The AI provider request failed.";
    if (!(error instanceof ProviderError)) console.error(`Ask AI (${provider.name}) failed:`, error);
    if (!res.headersSent) {
      res.status(502).json({ error: message });
    } else {
      if (sse) res.write(`event: error\ndata: ${JSON.stringify({ error: message })}\n\n`);
      res.end();
    }
  }
}

/**
 * `POST /api/ai` with `{ action, text?, instruction?, param?, context? }`.
 * Streams plain text, or server-sent events (`data: {"text": …}`) when the
 * request sends `Accept: text/event-stream`.
 */
export function attachAI(app: Express) {
  app.post(AI_PATH, limiter, jsonBody, handleBodyError, handleAskAI);
}

export function describeAI(): string {
  return `Ask AI on POST ${AI_PATH} (${provider.name}, ${provider.model})`;
}
