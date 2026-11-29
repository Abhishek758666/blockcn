import type { JSONContent } from "@tiptap/core";
import { CALLOUT_ADMONITION, CALLOUT_TYPE_COLOR, calloutTypeFromAdmonition, type CalloutType } from "./calloutTypes";

const MARKER = /^\[!(NOTE|TIP|INFO|IMPORTANT|SUCCESS|WARNING|CAUTION|DANGER)\]\s*(.*)$/i;

function textOf(node: JSONContent | undefined): string {
  if (!node) return "";
  if (node.type === "text") return node.text ?? "";
  return (node.content ?? []).map((child) => textOf(child)).join("");
}

function paragraph(text: string): JSONContent {
  return text ? { type: "paragraph", content: [{ type: "text", text }] } : { type: "paragraph" };
}

function fromBlockquote(node: JSONContent): JSONContent | null {
  const first = node.content?.[0];
  const match = MARKER.exec(textOf(first).trim());
  if (!match) return null;
  const type = calloutTypeFromAdmonition(match[1] ?? "");
  if (!type) return null;
  const rest = (node.content ?? []).slice(1).map(lift);
  const inline = (match[2] ?? "").trim();
  const content = inline ? [paragraph(inline), ...rest] : rest;
  return {
    type: "callout",
    attrs: { type, icon: type, color: CALLOUT_TYPE_COLOR[type], emoji: "💡" },
    content: content.length ? content : [paragraph("")],
  };
}

function lift(node: JSONContent): JSONContent {
  if (node.type === "blockquote") return fromBlockquote(node) ?? { ...node, content: node.content?.map(lift) };
  if (!node.content) return node;
  return { ...node, content: node.content.map(lift) };
}

/** Turns `> [!WARNING]` quotes into callout nodes. Other blocks are left as they are. */
export function calloutsFromAdmonitions(doc: JSONContent): JSONContent {
  return lift(doc);
}

export function admonitionLabel(type: unknown): string | null {
  if (type === "info" || type === "warning" || type === "success" || type === "danger" || type === "note") {
    return CALLOUT_ADMONITION[type];
  }
  return null;
}

export function isPresetCallout(type: unknown): type is Exclude<CalloutType, "custom"> {
  return admonitionLabel(type) !== null;
}
