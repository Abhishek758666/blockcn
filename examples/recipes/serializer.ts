import type { ReactNode } from "react";
import type { JSONContent } from "@tiptap/core";
import { createBlockcnEditor, defineAddon } from "@/components/editor/preset";
import { renderDocument } from "@/lib/export/serialize";

const banner = defineAddon<ReactNode>({
  id: "banner",
  extensions: [],
  serializers: {
    banner: { html: (node) => `<section>${String(node.attrs?.label ?? "")}</section>` },
  },
});

export const kit = createBlockcnEditor({ addons: [banner] });

export function bannerHtml(json: JSONContent) {
  return renderDocument(json, { addons: [banner] });
}
