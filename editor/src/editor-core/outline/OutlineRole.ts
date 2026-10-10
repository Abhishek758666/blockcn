import { Extension, type Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import type { TopLevelBlock } from "@/editor-core/commands/blockCommands";

/** Pinned outline role stored on the block. `null` means the block is not pinned. */
export type OutlineRole = "section" | "item";

export const OUTLINE_BLOCK_TYPES = ["paragraph", "heading", "blockquote"] as const;

export function isOutlineBlock(node: PMNode): boolean {
  return (OUTLINE_BLOCK_TYPES as readonly string[]).includes(node.type.name);
}

export function readOutlineRole(node: PMNode): OutlineRole | null {
  const value = node.attrs.outline;
  return value === "section" || value === "item" ? value : null;
}

function parseOutlineRole(element: HTMLElement): OutlineRole | null {
  const value = element.getAttribute("data-outline");
  return value === "section" || value === "item" ? value : null;
}

/**
 * Optional `outline` attribute on text blocks. Headings still join the
 * outline from their level; this attribute pins any of these blocks in
 * explicitly, and travels with the document (including collaboration).
 */
export const OutlineRoleExtension = Extension.create({
  name: "outlineRole",

  addGlobalAttributes() {
    return [
      {
        types: [...OUTLINE_BLOCK_TYPES],
        attributes: {
          outline: {
            default: null,
            keepOnSplit: false,
            parseHTML: parseOutlineRole,
            renderHTML: (attributes) => {
              const role = attributes.outline;
              if (role !== "section" && role !== "item") return {};
              return { "data-outline": role };
            },
          },
        },
      },
    ];
  },
});

export function setBlockOutline(
  editor: Editor,
  block: TopLevelBlock,
  role: OutlineRole | null,
) {
  if (!isOutlineBlock(block.node)) return;
  editor
    .chain()
    .focus()
    .command(({ tr }) => {
      tr.setNodeAttribute(block.pos, "outline", role);
      return true;
    })
    .run();
}
