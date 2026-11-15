import type { Editor } from "@tiptap/core";
import { FormattingToolbar } from "@/components/editor/FormattingToolbar";
import { BannerButton } from "./addon";

/** `children` replaces the default row, so keep the buttons you still want. */
export function BannerToolbar({ editor }: { editor: Editor }) {
  return (
    <FormattingToolbar editor={editor}>
      <FormattingToolbar.Bold />
      <FormattingToolbar.Italic />
      <BannerButton />
    </FormattingToolbar>
  );
}
