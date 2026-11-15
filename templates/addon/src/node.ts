import { defineBlockcnNode } from "@/editor-core/schema/blockcnNode";

/** A highlighted block. `block+` so it can hold paragraphs and other blocks. */
export const Banner = defineBlockcnNode({
  name: "banner",
  group: "block",
  content: "block+",
  defining: true,
  parseHTML: () => [{ tag: "aside[data-banner]" }],
  renderHTML: () => ["aside", { "data-banner": "" }, 0],
});
