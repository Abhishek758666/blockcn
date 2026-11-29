import { createBlockcnEditor } from "@/components/editor/preset";

/** `false` drops the block, its slash item, toolbar control, and HTML serializer. */
export const kit = createBlockcnEditor({
  core: {
    callout: false,
    toggle: false,
    horizontalRule: false,
  },
});
