import type { ReactNode } from "react";
import { defineAddon, type BlockcnAddon } from "../../../editor-core/addon";
import { columnsSlashCategory, createColumnsExtensions, type ColumnsOptions } from "./columns";
import { columnsSerializers } from "./columnsSerialize";

export type { ColumnsOptions };

/** Resizable 2–4 column layouts. */
export function columns(options?: ColumnsOptions): BlockcnAddon<ReactNode> {
  return defineAddon<ReactNode>({
    id: "columns",
    extensions: createColumnsExtensions(options),
    slash: columnsSlashCategory(options),
    serializers: columnsSerializers,
  });
}
