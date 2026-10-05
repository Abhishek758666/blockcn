import Anthropic from "@anthropic-ai/sdk";

export const runtime = "nodejs";

const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5";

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

export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return new Response(
      "ANTHROPIC_API_KEY is not set on the server. Add it to landing/.env.local (see .env.example).",
      { status: 500 },
    );
  }

  let body: AskAIRequestBody;
  try {
    body = await request.json();
  } catch {
    return new Response("Invalid JSON body", { status: 400 });
  }

  const action = body.action as AskAIActionId | undefined;
  if (!action || !(action in SYSTEM_PROMPTS)) {
    return new Response(`Unknown action: ${body.action}`, { status: 400 });
  }

  const anthropic = new Anthropic();
  const messageStream = anthropic.messages.stream({
    model: MODEL,
    max_tokens: 1024,
    system: buildSystemPrompt(action, body.param),
    messages: [
      { role: "user", content: buildUserContent(body.text, body.instruction) },
    ],
  });

  const encoder = new TextEncoder();
  const readable = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of messageStream) {
          if (
            event.type === "content_block_delta" &&
            event.delta.type === "text_delta"
          ) {
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
    cancel() {
      messageStream.abort();
    },
  });

  return new Response(readable, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

export async function OPTIONS() {
  return new Response(null, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}
