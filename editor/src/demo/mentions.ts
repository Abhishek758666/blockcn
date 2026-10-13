import type { FetchMentions, MentionItem } from "@/components/editor/addons/mentions";

const DEMO_MENTIONS: MentionItem[] = [
  { id: "ada", label: "Ada Lovelace" },
  { id: "grace", label: "Grace Hopper" },
  { id: "katherine", label: "Katherine Johnson" },
  { id: "alan", label: "Alan Turing" },
];

export function defaultFetchMentions(query: string): MentionItem[] {
  const q = query.trim().toLowerCase();
  return DEMO_MENTIONS.filter(
    (item) => !q || item.label.toLowerCase().includes(q) || item.id.includes(q),
  );
}

export const demoFetchMentions: FetchMentions = defaultFetchMentions;
