import "dotenv/config";
import express, { type Request, type Response } from "express";
import cors from "cors";
import { GoogleGenAI } from "@google/genai";
import {
  attachCollaboration,
  COLLABORATION_PATH,
  flushCollaboration,
} from "./collaboration.js";

const PORT = Number(process.env.PORT) || 8001;
const MODEL = process.env.GEMINI_MODEL || "gemini-3.6-flash";

type AskAIActionId =
  | "improve"
  | "fix-grammar"
  | "shorter"
  | "longer"
  | "simplify"
  | "tone"
  | "translate"
  | "explain"
  | "action-items"
  | "summarize"
  | "continue"
  | "brainstorm"
  | "outline"
  | "blog-post"
  | "custom";

interface AskAIRequestBody {
  action?: string;
  text?: string;
  instruction?: string;
  param?: string;
}

/**
 * Same contract as landing/src/app/api/ai/route.ts — POST { action, text?,
 * instruction?, param? } -> streamed plain text — just backed by Gemini
 * instead of Anthropic, as a drop-in `endpoint` swap for AskAIPanel.
 */
const REPLY_WITH_ONLY_THE_RESULT =
  " Reply with only the result — no preamble, no quotes, no markdown fences.";

const SYSTEM_PROMPTS: Record<AskAIActionId, string> = {
  improve:
    "Improve the writing quality of the given text: fix awkward phrasing, tighten sentences, and improve word choice. Keep the original meaning, language, and roughly the same length." +
    REPLY_WITH_ONLY_THE_RESULT,
  "fix-grammar":
    "Fix all spelling and grammar mistakes in the given text. Preserve the original meaning, tone, and formatting." +
    REPLY_WITH_ONLY_THE_RESULT,
  shorter:
    "Rewrite the given text to be noticeably shorter and more concise, while keeping the key meaning." +
    REPLY_WITH_ONLY_THE_RESULT,
  longer:
    "Expand the given text with more supporting detail, while keeping the same meaning and tone." +
    REPLY_WITH_ONLY_THE_RESULT,
  simplify:
    "Rewrite the given text with simpler words and shorter sentences so it's easier to understand, keeping the same meaning." +
    REPLY_WITH_ONLY_THE_RESULT,
  tone:
    "Rewrite the given text in a {{param}} tone, keeping the same meaning." +
    REPLY_WITH_ONLY_THE_RESULT,
  translate: "Translate the given text into {{param}}." + REPLY_WITH_ONLY_THE_RESULT,
  explain:
    "Explain the given text clearly and concisely, as if to someone unfamiliar with the topic.",
  "action-items":
    "Extract a bullet list of clear, actionable to-do items from the given text. Reply with only a markdown bullet list.",
  summarize: "Summarize the given text concisely, capturing only the key points.",
  continue:
    "Continue writing naturally from the given text, matching its tone and style." +
    REPLY_WITH_ONLY_THE_RESULT,
  brainstorm:
    "Brainstorm a markdown bullet list of ideas related to the user's prompt.",
  outline:
    "Write a clear, well-structured outline (markdown headings and bullets) for the user's prompt.",
  "blog-post":
    "Write a short, engaging blog post draft based on the user's prompt, using markdown formatting.",
  custom: "Follow the user's instruction precisely.",
};

function buildSystemPrompt(action: AskAIActionId, param?: string): string {
  const template = SYSTEM_PROMPTS[action];
  return param ? template.split("{{param}}").join(param) : template;
}

function buildUserContent(text?: string, instruction?: string): string {
  const parts: string[] = [];
  if (text) parts.push(`Text:\n"""\n${text}\n"""`);
  if (instruction) parts.push(`Instruction: ${instruction}`);
  return parts.length ? parts.join("\n\n") : "Write something interesting.";
}

const app = express();
app.use(cors());
app.use(express.json());

app.post("/api/ai", async (req: Request, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res
      .status(500)
      .send("GEMINI_API_KEY is not set on the server. Add it to server/.env (see .env.example).");
    return;
  }

  const body = req.body as AskAIRequestBody;
  const action = body.action as AskAIActionId | undefined;
  if (!action || !(action in SYSTEM_PROMPTS)) {
    res.status(400).send(`Unknown action: ${body.action}`);
    return;
  }

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const stream = await ai.models.generateContentStream({
      model: MODEL,
      contents: buildUserContent(body.text, body.instruction),
      config: {
        systemInstruction: buildSystemPrompt(action, body.param),
        maxOutputTokens: 1024,
      },
    });

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");

    for await (const chunk of stream) {
      if (res.destroyed) break;
      if (chunk.text) res.write(chunk.text);
    }
    res.end();
  } catch (error) {
    if (!res.headersSent) {
      res.status(500).send(error instanceof Error ? error.message : "Ask AI request failed");
    } else {
      res.end();
    }
  }
});

const server = app.listen(PORT, () => {
  console.log(`Ask AI (Gemini) server listening on http://localhost:${PORT}`);
  console.log(`Collaboration (Hocuspocus) on ws://localhost:${PORT}${COLLABORATION_PATH}`);
});
attachCollaboration(server);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    flushCollaboration();
    // The flush starts the writes but isn't awaitable; give them a moment.
    setTimeout(() => process.exit(0), 300);
  });
}
