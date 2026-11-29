import type { ReactNode } from "react";
import { defineAddon, type BlockcnAddon } from "../../../editor-core/addon";
import {
  createMentionExtensions,
  mentionSlashCategory,
  warnMissingFetchMentions,
  type FetchMentions,
  type MentionExtensionsOptions,
} from "./mentions";

export type MentionOptions = MentionExtensionsOptions;

/** `@` mentions. `fetchMentions` is required. */
export function mentions(options: MentionOptions): BlockcnAddon<ReactNode> {
  warnMissingFetchMentions(options?.fetchMentions);
  const fetchMentions: FetchMentions = options?.fetchMentions ?? (() => []);
  return defineAddon<ReactNode>({
    id: "mentions",
    extensions: createMentionExtensions({
      fetchMentions,
      renderItem: options?.renderItem,
      trigger: options?.trigger,
    }),
    slash: mentionSlashCategory(options?.trigger),
  });
}
