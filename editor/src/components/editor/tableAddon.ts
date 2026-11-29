import { createElement, type ReactNode } from "react";
import { defineAddon, type BlockcnAddon } from "../../editor-core/addon";
import { createTableExtensions, type TableOptions } from "./tableExtensions";
import { TABLE_SLASH_CATEGORY } from "./tableSlashItems";
import { TableHandleMenu } from "./TableHandleMenu";

export type { TableOptions };

/** Tables with row and column grips. Pass it in `createBlockcnEditor({ addons })`. */
export function table(options?: TableOptions): BlockcnAddon<ReactNode> {
  return defineAddon<ReactNode>({
    id: "table",
    extensions: createTableExtensions(options),
    slash: TABLE_SLASH_CATEGORY,
    chrome: createElement(TableHandleMenu),
  });
}
