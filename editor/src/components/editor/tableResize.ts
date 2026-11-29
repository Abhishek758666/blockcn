import type { Editor } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { cellAround, columnResizingPluginKey, TableMap, updateColumnsOnResize } from "@tiptap/pm/tables";
import type { EditorView } from "@tiptap/pm/view";
import { editorDirection } from "../../editor-core/direction";
import { isEditorLocked } from "../../editor-core/lock/EditorLock";
import { resizedWidth } from "./tableOps";

const HANDLE = 5;
const MIN_WIDTH = 25;

const editors = new WeakMap<EditorView, Editor>();

export function rememberTableEditor(view: EditorView, editor: Editor) {
  editors.set(view, editor);
}

export function forgetTableEditor(view: EditorView) {
  editors.delete(view);
}

export function tableEditor(view: EditorView): Editor | null {
  return editors.get(view) ?? null;
}

function rtlHandleCell(view: EditorView, event: MouseEvent): number {
  const target = event.target;
  let el: HTMLElement | null = target instanceof HTMLElement ? target : null;
  while (el && el.nodeName !== "TD" && el.nodeName !== "TH") {
    if (el.classList.contains("ProseMirror")) return -1;
    el = el.parentElement;
  }
  if (!el) return -1;
  if (event.clientX - el.getBoundingClientRect().left > HANDLE) return -1;
  const found = view.posAtCoords({ left: event.clientX + HANDLE, top: event.clientY });
  if (!found) return -1;
  return cellAround(view.state.doc.resolve(found.pos))?.pos ?? -1;
}

function columnWidth(view: EditorView, cellPos: number, attrs: { colspan?: number; colwidth?: number[] | null }): number {
  const stored = attrs.colwidth?.[attrs.colwidth.length - 1];
  if (stored) return stored;
  const dom = view.domAtPos(cellPos);
  const node = dom.node.childNodes[dom.offset];
  return node instanceof HTMLElement && node.offsetWidth > 0 ? node.offsetWidth : MIN_WIDTH;
}

function paintWidth(view: EditorView, cellPos: number, width: number) {
  const $cell = view.state.doc.resolve(cellPos);
  const table = $cell.node(-1);
  const after = $cell.nodeAfter;
  if (!table || !after) return;
  const start = $cell.start(-1);
  const col = TableMap.get(table).colCount($cell.pos - start) + after.attrs.colspan - 1;
  let dom: Node | null = view.domAtPos(start).node;
  while (dom && !(dom instanceof HTMLElement && dom.nodeName === "TABLE")) dom = dom.parentNode;
  if (!(dom instanceof HTMLTableElement) || !(dom.firstChild instanceof HTMLTableColElement)) return;
  updateColumnsOnResize(table, dom.firstChild, dom, MIN_WIDTH, col, width);
}

function writeWidth(view: EditorView, cellPos: number, width: number) {
  const $cell = view.state.doc.resolve(cellPos);
  const table = $cell.node(-1);
  const after = $cell.nodeAfter;
  if (!table || !after) return;
  const map = TableMap.get(table);
  const start = $cell.start(-1);
  const col = map.colCount($cell.pos - start) + after.attrs.colspan - 1;
  const tr = view.state.tr;
  for (let row = 0; row < map.height; row += 1) {
    const index = row * map.width + col;
    if (row && map.map[index] === map.map[index - map.width]) continue;
    const rel = map.map[index];
    if (rel == null) continue;
    const cell = table.nodeAt(rel);
    if (!cell) continue;
    const slot = cell.attrs.colspan === 1 ? 0 : col - map.colCount(rel);
    const colwidth = cell.attrs.colwidth ? [...cell.attrs.colwidth] : Array(cell.attrs.colspan).fill(0);
    colwidth[slot] = width;
    tr.setNodeMarkup(start + rel, null, { ...cell.attrs, colwidth });
  }
  if (tr.docChanged) view.dispatch(tr);
}

/**
 * prosemirror-tables grows a column when the pointer moves right. In RTL the
 * inline end is on the left, so this plugin owns the hover and the drag there.
 */
export function rtlColumnResize(editor: Editor): Plugin {
  return new Plugin({
    key: new PluginKey("rtlColumnResize"),
    props: {
      handleDOMEvents: {
        mousemove(view, event) {
          if (editorDirection(editor) !== "rtl" || !view.editable || isEditorLocked(view.state)) return false;
          const pluginState = columnResizingPluginKey.getState(view.state);
          if (!pluginState) return false;
          if (pluginState.dragging) return true;
          const target = event.target;
          const inTable = target instanceof Node && Boolean((target instanceof Element ? target : target.parentElement)?.closest("table"));
          if (!inTable) return false;
          const cell = rtlHandleCell(view, event);
          if (cell !== pluginState.activeHandle) {
            view.dispatch(view.state.tr.setMeta(columnResizingPluginKey, { setHandle: cell }));
          }
          return true;
        },
        mousedown(view, event) {
          if (editorDirection(editor) !== "rtl" || !view.editable || isEditorLocked(view.state)) return false;
          const pluginState = columnResizingPluginKey.getState(view.state);
          if (!pluginState || pluginState.activeHandle < 0 || pluginState.dragging) return false;
          const cell = view.state.doc.nodeAt(pluginState.activeHandle);
          if (!cell) return false;
          event.preventDefault();
          const startWidth = columnWidth(view, pluginState.activeHandle, cell.attrs);
          const startX = event.clientX;
          const handle = pluginState.activeHandle;
          const move = (pointer: MouseEvent) => {
            paintWidth(view, handle, resizedWidth(startWidth, startX, pointer.clientX, "rtl", MIN_WIDTH));
          };
          const finish = (pointer: MouseEvent) => {
            window.removeEventListener("mousemove", move);
            window.removeEventListener("mouseup", finish);
            writeWidth(view, handle, resizedWidth(startWidth, startX, pointer.clientX, "rtl", MIN_WIDTH));
            view.dispatch(view.state.tr.setMeta(columnResizingPluginKey, { setHandle: -1 }));
          };
          window.addEventListener("mousemove", move);
          window.addEventListener("mouseup", finish);
          return true;
        },
      },
    },
  });
}
