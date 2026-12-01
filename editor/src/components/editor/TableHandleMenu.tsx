import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import {
  ArrowDownToLine,
  ArrowLeftToLine,
  ArrowRightToLine,
  ArrowUpToLine,
  Copy,
  Eraser,
  PanelLeft,
  PanelTop,
  Trash2,
} from "lucide-react";
import { useEditorContext } from "../../components/editor/editorContext";
import { useMessages } from "../../components/editor/messagesContext";
import { isEditorLocked } from "../../editor-core/lock/EditorLock";
import { HIGHLIGHT_PALETTE, TEXT_PALETTE, type ColorSwatch } from "../../lib/colorPalette";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { tableCellBackgrounds } from "./tableExtensions";
import {
  clearTableLine,
  duplicateTableLine,
  isHeaderLine,
  isPlainTable,
  lineCount,
  selectTableLine,
  tableAt,
  type TableAxis,
} from "./tableOps";
import { TABLE_MENU_EVENT, type TableMenuEventDetail } from "./tableView";
import { focusEditorOnClose } from "./useRovingToolbar";

interface Anchor {
  left: number;
  top: number;
  width: number;
  height: number;
}

function measure(element: HTMLElement): Anchor {
  const box = element.getBoundingClientRect();
  return { left: box.left, top: box.top, width: box.width, height: box.height };
}

/** Swatch for a colour item: an "A" in the text colour, on the background colour. */
function ColorGlyph({ text, background }: { text?: string | null; background?: string | null }) {
  return (
    <span
      aria-hidden="true"
      // A sample letter, not text to translate.
      translate="no"
      className="flex size-5 items-center justify-center rounded border border-border text-xs font-medium"
      style={{ color: text ?? undefined, backgroundColor: background ?? undefined }}
    >
      A
    </span>
  );
}

/**
 * The menu a table's row or column grip opens: colour, insert, duplicate,
 * clear contents, and delete, plus the header toggle on the first row or
 * column. Rendered by the `table()` add-on; drop it into `Editor.Chrome` when
 * you compose the table extensions yourself.
 */
export function TableHandleMenu({ editor: editorProp }: { editor?: Editor } = {}) {
  const editor = useEditorContext(editorProp);
  const messages = useMessages(editor);
  const labels = messages.table;
  const [menu, setMenu] = useState<TableMenuEventDetail | null>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const editable = useEditorState({
    editor,
    selector: ({ editor: current }) => current.isEditable && !isEditorLocked(current),
  });

  // On the document: this can mount before the editor's view does. Only this editor's grips count.
  useEffect(() => {
    const open = (event: Event) => {
      if (editor.isDestroyed) return;
      let dom: Element | null = null;
      try {
        dom = editor.view.dom;
      } catch {
        return;
      }
      if (event.target !== dom) return;
      const detail = (event as CustomEvent<TableMenuEventDetail>).detail;
      if (!detail) return;
      setMenu(detail);
      setAnchor(measure(detail.anchor));
    };
    document.addEventListener(TABLE_MENU_EVENT, open);
    return () => document.removeEventListener(TABLE_MENU_EVENT, open);
  }, [editor]);

  // The grip stays visible while its menu is open, and the menu follows it on scroll.
  useLayoutEffect(() => {
    if (!menu) return;
    const grip = menu.anchor;
    grip.setAttribute("data-open", "");
    const follow = () => {
      if (grip.isConnected) setAnchor(measure(grip));
    };
    window.addEventListener("scroll", follow, true);
    window.addEventListener("resize", follow);
    return () => {
      grip.removeAttribute("data-open");
      window.removeEventListener("scroll", follow, true);
      window.removeEventListener("resize", follow);
    };
  }, [menu]);

  useEffect(() => {
    if (!editable) setMenu(null);
  }, [editable]);

  const close = useCallback(() => setMenu(null), []);

  /** Re-selects the menu's row or column, then runs a command on it. */
  const onLine = useCallback(
    (command: (editor: Editor, line: TableMenuEventDetail) => void) => {
      if (!menu || editor.isDestroyed) return;
      const { state, view } = editor;
      const tr = state.tr;
      if (!selectTableLine(state, tr, menu.tablePos, menu.axis, menu.index)) return;
      view.dispatch(tr);
      command(editor, menu);
    },
    [editor, menu],
  );

  const table = menu && !editor.isDestroyed ? tableAt(editor.state, menu.tablePos) : null;
  const axis: TableAxis = menu?.axis ?? "row";
  const plain = table ? isPlainTable(table) : false;
  const onlyLine = table ? lineCount(table, axis) <= 1 : true;
  const header = table && menu ? isHeaderLine(table, axis, menu.index) : false;
  const colors = tableCellBackgrounds(editor);

  const runOps = (op: typeof duplicateTableLine) =>
    onLine((current, line) => {
      const tr = current.state.tr;
      if (op(current.state, tr, line.tablePos, line.axis, line.index)) current.view.dispatch(tr);
      current.commands.focus();
    });

  const setColor = (attribute: "textColor" | "backgroundColor", swatch: ColorSwatch) =>
    onLine((current) => {
      current.chain().focus().setCellAttribute(attribute, swatch.value).run();
    });

  const colorName = (swatch: ColorSwatch) => (swatch.id && messages.colors[swatch.id]) || swatch.name;

  return (
    <DropdownMenu open={menu != null && table != null} onOpenChange={(open) => !open && close()} modal={false}>
      <DropdownMenuTrigger asChild>
        <span
          aria-hidden="true"
          tabIndex={-1}
          className="pointer-events-none fixed"
          style={anchor ? { left: anchor.left, top: anchor.top, width: anchor.width, height: anchor.height } : { display: "none" }}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="bottom"
        align="start"
        className="w-56"
        aria-label={axis === "row" ? labels.rowOptions : labels.columnOptions}
        // The trigger is an empty stand-in for the grip, so it can't name the menu.
        aria-labelledby={undefined}
        onCloseAutoFocus={focusEditorOnClose(editor)}
      >
        {menu && menu.index === 0 ? (
          <>
            <DropdownMenuCheckboxItem
              checked={header}
              onSelect={() =>
                onLine((current) => {
                  if (axis === "row") current.chain().focus().toggleHeaderRow().run();
                  else current.chain().focus().toggleHeaderColumn().run();
                })
              }
            >
              {axis === "row" ? <PanelTop /> : <PanelLeft />}
              {axis === "row" ? labels.headerRow : labels.headerColumn}
            </DropdownMenuCheckboxItem>
            <DropdownMenuSeparator />
          </>
        ) : null}
        {colors ? (
          <>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <ColorGlyph />
                {labels.color}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="max-h-80 w-52 overflow-y-auto">
                <DropdownMenuLabel className="text-xs text-muted-foreground">{labels.textColor}</DropdownMenuLabel>
                {TEXT_PALETTE.map((swatch) => (
                  <DropdownMenuItem key={`text-${swatch.name}`} onSelect={() => setColor("textColor", swatch)}>
                    <ColorGlyph text={swatch.value} />
                    {colorName(swatch)}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-xs text-muted-foreground">{labels.backgroundColor}</DropdownMenuLabel>
                {HIGHLIGHT_PALETTE.map((swatch) => (
                  <DropdownMenuItem key={`bg-${swatch.name}`} onSelect={() => setColor("backgroundColor", swatch)}>
                    <ColorGlyph background={swatch.value} />
                    {colorName(swatch)}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuSeparator />
          </>
        ) : null}
        {axis === "row" ? (
          <>
            <DropdownMenuItem onSelect={() => onLine((current) => current.chain().focus().addRowBefore().run())}>
              <ArrowUpToLine />
              {labels.insertAbove}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onLine((current) => current.chain().focus().addRowAfter().run())}>
              <ArrowDownToLine />
              {labels.insertBelow}
            </DropdownMenuItem>
          </>
        ) : (
          <>
            <DropdownMenuItem onSelect={() => onLine((current) => current.chain().focus().addColumnBefore().run())}>
              <ArrowLeftToLine className="rtl:-scale-x-100" />
              {labels.insertLeft}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onLine((current) => current.chain().focus().addColumnAfter().run())}>
              <ArrowRightToLine className="rtl:-scale-x-100" />
              {labels.insertRight}
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuItem disabled={!plain} onSelect={() => runOps(duplicateTableLine)}>
          <Copy />
          {labels.duplicate}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!plain} onSelect={() => runOps(clearTableLine)}>
          <Eraser />
          {labels.clearContents}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onSelect={() =>
            onLine((current) => {
              const chain = current.chain().focus();
              if (onlyLine) chain.deleteTable().run();
              else if (axis === "row") chain.deleteRow().run();
              else chain.deleteColumn().run();
            })
          }
        >
          <Trash2 />
          {axis === "row" ? labels.deleteRow : labels.deleteColumn}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
