import { Extension } from "@tiptap/core";
import { plainTextTransport, type AskAIRequest, type AskAITransport } from "./transport";

/** The fields a suggested reply needs. A comment thread satisfies this. */
export interface CommentReplyThread {
  quote: string;
  comments: readonly { author: { name: string }; body: string }[];
}

export interface AiCommentReplyOptions {
  transport: AskAITransport | null;
  endpoint: string;
}

/** The thread as an Ask AI request. The quote is the text; the comments are the instruction. */
export function commentReplyRequest(thread: CommentReplyThread): AskAIRequest {
  return {
    action: "comment-reply",
    text: thread.quote,
    instruction: thread.comments.map((comment) => `${comment.author.name}: ${comment.body}`).join("\n"),
  };
}

export async function suggestCommentReply(
  transport: AskAITransport,
  thread: CommentReplyThread,
  signal: AbortSignal,
): Promise<string> {
  let text = "";
  for await (const chunk of transport(commentReplyRequest(thread), { signal })) text += chunk;
  return text.trim();
}

/**
 * Lets a comment thread ask for a reply when this extension is installed.
 * The comments UI reads `editor.storage.aiCommentReply.suggest` and does not
 * import this module.
 */
export const AiCommentReply = Extension.create<AiCommentReplyOptions>({
  name: "aiCommentReply",

  addOptions() {
    return { transport: null, endpoint: "/api/ai" };
  },

  addStorage() {
    return {
      suggest: (thread: CommentReplyThread, signal?: AbortSignal) => {
        const transport = this.options.transport ?? plainTextTransport(this.options.endpoint);
        const controller = signal ? null : new AbortController();
        return suggestCommentReply(transport, thread, signal ?? controller!.signal);
      },
    };
  },
});
