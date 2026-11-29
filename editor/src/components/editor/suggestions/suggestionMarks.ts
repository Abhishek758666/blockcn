import { Mark, mergeAttributes } from "@tiptap/core";
import { ANNOTATION_KEPT_ON_REPLACE_GROUP, CODE_ANNOTATION_GROUP } from "../../../editor-core/schema/codeBlock";
import { DELETE_MARK, INSERT_MARK } from "./suggestionModel";

function suggestionMark(name: string, tag: "ins" | "del", className: string) {
  return Mark.create({
    name,
    inclusive: false,
    excludes: "",
    spanning: true,
    // Tracked changes also mark code text; code blocks take no other marks.
    // Text replaced inside an insertion stays part of it; inside a deletion it does not.
    group: tag === "ins" ? `${CODE_ANNOTATION_GROUP} ${ANNOTATION_KEPT_ON_REPLACE_GROUP}` : CODE_ANNOTATION_GROUP,
    addAttributes() {
      return {
        id: { default: null, renderHTML: () => ({}) },
        authorId: { default: "", renderHTML: () => ({}) },
        authorName: { default: "", renderHTML: () => ({}) },
        createdAt: { default: 0, renderHTML: () => ({}) },
        color: { default: "", renderHTML: () => ({}) },
      };
    },
    parseHTML() {
      return [{ tag: `${tag}[data-${name}]` }];
    },
    renderHTML({ mark, HTMLAttributes }) {
      const color = typeof mark.attrs.color === "string" ? mark.attrs.color : "";
      return [tag, mergeAttributes(HTMLAttributes, {
        class: className,
        [`data-${name}`]: mark.attrs.id ?? "",
        "data-suggestion-author": mark.attrs.authorId ?? "",
        style: color ? `--blockcn-suggestion-color: ${color}` : undefined,
      }), 0];
    },
    // Markdown has no syntax for a pending change; inline HTML shows it, as for <sub> and <sup>.
    renderMarkdown(node, helpers) {
      return `<${tag}>${helpers.renderChildren(node)}</${tag}>`;
    },
  });
}

export const SuggestionInsert = suggestionMark(INSERT_MARK, "ins", "blockcn-suggestion-insert");
export const SuggestionDelete = suggestionMark(DELETE_MARK, "del", "blockcn-suggestion-delete");
