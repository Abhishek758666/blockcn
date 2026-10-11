import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";
import OpenAI from "openai";

export interface CompletionRequest {
  system: string;
  user: string;
  maxOutputTokens: number;
  signal: AbortSignal;
}

export interface AIProvider {
  name: "gemini" | "anthropic" | "openai";
  model: string;
  /** Why the provider can't run (e.g. a missing key), or null when it's ready. */
  missingConfig(): string | null;
  stream(request: CompletionRequest): AsyncIterable<string>;
}

/** A provider-side failure whose message is safe to show to the user. */
export class ProviderError extends Error {}

function geminiProvider(): AIProvider {
  const model = process.env.GEMINI_MODEL || "gemini-3.6-flash";
  let client: GoogleGenAI | null = null;
  return {
    name: "gemini",
    model,
    missingConfig: () => (process.env.GEMINI_API_KEY ? null : "GEMINI_API_KEY is not set"),
    async *stream({ system, user, maxOutputTokens, signal }) {
      client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const stream = await client.models.generateContentStream({
        model,
        contents: user,
        config: { systemInstruction: system, maxOutputTokens, abortSignal: signal },
      });
      for await (const chunk of stream) {
        if (chunk.text) yield chunk.text;
      }
    },
  };
}

function anthropicProvider(): AIProvider {
  const model = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";
  const effort = (process.env.ANTHROPIC_EFFORT || "medium") as "low" | "medium" | "high";
  // Server-side refusal fallback; turn off when ANTHROPIC_BASE_URL points at a proxy that rejects it.
  const fallbacks = process.env.ANTHROPIC_FALLBACKS !== "off";
  let client: Anthropic | null = null;
  return {
    name: "anthropic",
    model,
    missingConfig: () =>
      process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN
        ? null
        : "ANTHROPIC_API_KEY is not set",
    async *stream({ system, user, maxOutputTokens, signal }) {
      client ??= new Anthropic();
      const stream = client.beta.messages.stream(
        {
          model,
          max_tokens: maxOutputTokens,
          system,
          messages: [{ role: "user", content: user }],
          output_config: { effort },
          ...(fallbacks
            ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
            : {}),
        },
        { signal },
      );
      for await (const event of stream) {
        if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
          yield event.delta.text;
        }
      }
      const message = await stream.finalMessage();
      if (message.stop_reason === "refusal") {
        throw new ProviderError("The model declined this request.");
      }
    },
  };
}

function openaiProvider(): AIProvider {
  const model = process.env.OPENAI_MODEL || "gpt-5-mini";
  let client: OpenAI | null = null;
  return {
    name: "openai",
    model,
    missingConfig: () => (process.env.OPENAI_API_KEY ? null : "OPENAI_API_KEY is not set"),
    async *stream({ system, user, maxOutputTokens, signal }) {
      client ??= new OpenAI();
      const stream = await client.chat.completions.create(
        {
          model,
          stream: true,
          max_completion_tokens: maxOutputTokens,
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
        },
        { signal },
      );
      for await (const chunk of stream) {
        const text = chunk.choices[0]?.delta?.content;
        if (text) yield text;
      }
    },
  };
}

const PROVIDERS = {
  gemini: geminiProvider,
  anthropic: anthropicProvider,
  openai: openaiProvider,
} as const;

/** The provider named by AI_PROVIDER (gemini, anthropic or openai). Defaults to gemini. */
export function createProvider(name = process.env.AI_PROVIDER || "gemini"): AIProvider {
  const factory = PROVIDERS[name.toLowerCase() as keyof typeof PROVIDERS];
  if (!factory) {
    throw new Error(`Unknown AI_PROVIDER "${name}". Use gemini, anthropic or openai.`);
  }
  return factory();
}
