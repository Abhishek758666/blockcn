import { Editor, type Extensions, type JSONContent } from "@tiptap/core";
import Collaboration from "@tiptap/extension-collaboration";
import { closeHistory } from "@tiptap/pm/history";
import { TextSelection } from "@tiptap/pm/state";
import fc, { type IProperty } from "fast-check";
import { describe, it } from "vitest";
import * as Y from "yjs";
import { createColumnsExtensions } from "@/components/editor/addons/columns";
import { createEditorExtensions, editorExtensions } from "@/editor-core/schema/extensions";
import { stripNullBlockIds } from "@/editor-core/schema/blockId";
import {
  blockSelection,
  deleteSelectedBlocks,
  duplicateSelectedBlocks,
  moveSelectedBlocks,
  turnSelectedBlocksInto,
} from "@/editor-core/selection/multiBlock";
import { createEditor } from "@/test/editor";

/**
 * Random edits. A failure includes the seed and the shrunk counterexample.
 * Replay with `fc.check(property, { seed, path })`.
 */

type Edit =
  | { kind: "type"; text: string }
  | { kind: "split" }
  | { kind: "join" }
  | { kind: "delete" }
  | { kind: "move"; direction: 1 | -1 }
  | { kind: "duplicate" }
  | { kind: "turn"; id: string }
  | { kind: "columns"; count: number };

const startDoc: JSONContent = {
  type: "doc",
  content: [
    { type: "paragraph", content: [{ type: "text", text: "Alpha" }] },
    { type: "paragraph", content: [{ type: "text", text: "Beta" }] },
  ],
};

const localExtensions: Extensions = [...editorExtensions, ...createColumnsExtensions()];

const word = fc.constantFrom("alpha", "beta", "gamma", "delta", "red", "blue");
const turnId = fc.constantFrom(
  "paragraph",
  "heading1",
  "heading2",
  "bulletList",
  "orderedList",
  "blockquote",
  "codeBlock",
  "callout",
  "toggle",
);

const editArb: fc.Arbitrary<Edit> = fc.oneof(
  { weight: 5, arbitrary: word.map((text): Edit => ({ kind: "type", text })) },
  { weight: 2, arbitrary: fc.constant<Edit>({ kind: "split" }) },
  { weight: 2, arbitrary: fc.constant<Edit>({ kind: "join" }) },
  { weight: 1, arbitrary: fc.constant<Edit>({ kind: "delete" }) },
  {
    weight: 1,
    arbitrary: fc.constantFrom<1 | -1>(1, -1).map((direction): Edit => ({ kind: "move", direction })),
  },
  { weight: 1, arbitrary: fc.constant<Edit>({ kind: "duplicate" }) },
  { weight: 2, arbitrary: turnId.map((id): Edit => ({ kind: "turn", id })) },
  { weight: 1, arbitrary: fc.integer({ min: 2, max: 3 }).map((count): Edit => ({ kind: "columns", count })) },
);

const editsArb = fc.array(editArb, { minLength: 1, maxLength: 8 });

function snapshot(editor: Editor): JSONContent {
  return stripNullBlockIds(structuredClone(editor.getJSON()));
}

function checkProperty<Ts extends [unknown, ...unknown[]]>(property: IProperty<Ts>, numRuns: number) {
  const details = fc.check(property, { numRuns });
  if (!details.failed) return;
  const path = "counterexamplePath" in details ? details.counterexamplePath : null;
  const example = "counterexample" in details ? details.counterexample : null;
  const reason = "error" in details && details.error ? details.error : fc.defaultReportMessage(details);
  throw new Error(
    `Property failed. Replay with seed ${details.seed}${path ? ` and path ${path}` : ""}.\nCounterexample: ${JSON.stringify(example)}\n${reason}`,
  );
}

function placeCaret(editor: Editor) {
  const size = editor.state.doc.content.size;
  if (size < 1) return;
  const $pos = editor.state.doc.resolve(Math.max(1, Math.min(size - 1, size)));
  editor.view.dispatch(editor.state.tr.setSelection(TextSelection.near($pos)));
}

function selectFirstBlocks(editor: Editor, count: number) {
  const { doc } = editor.state;
  const n = Math.min(count, doc.childCount);
  if (n < 1) return;
  let end = 0;
  for (let index = 0; index < n; index += 1) end += doc.child(index).nodeSize;
  editor.view.dispatch(editor.state.tr.setSelection(blockSelection(doc, 0, end)));
}

function applyEdit(editor: Editor, edit: Edit, history: boolean) {
  if (history) editor.view.dispatch(closeHistory(editor.state.tr));
  switch (edit.kind) {
    case "type":
      placeCaret(editor);
      editor.commands.insertContent(edit.text);
      break;
    case "split":
      placeCaret(editor);
      editor.commands.splitBlock();
      break;
    case "join": {
      const { doc } = editor.state;
      if (doc.childCount >= 2) {
        const pos = Math.min(doc.child(0).nodeSize + 1, doc.content.size);
        editor.view.dispatch(editor.state.tr.setSelection(TextSelection.near(doc.resolve(pos))));
      } else {
        placeCaret(editor);
      }
      editor.commands.joinBackward();
      break;
    }
    case "delete":
      selectFirstBlocks(editor, 2);
      deleteSelectedBlocks(editor);
      break;
    case "move":
      selectFirstBlocks(editor, Math.min(2, editor.state.doc.childCount));
      moveSelectedBlocks(editor, edit.direction);
      break;
    case "duplicate":
      selectFirstBlocks(editor, Math.min(2, editor.state.doc.childCount));
      if (!duplicateSelectedBlocks(editor)) editor.commands.duplicateCurrentBlock();
      break;
    case "turn":
      selectFirstBlocks(editor, 1);
      turnSelectedBlocksInto(editor, edit.id);
      break;
    case "columns":
      placeCaret(editor);
      editor.commands.insertColumns(edit.count);
      break;
    default:
      throw new Error(`Unknown edit ${JSON.stringify(edit)}`);
  }
  editor.state.doc.check();
}

function drain(editor: Editor, command: "undo" | "redo") {
  for (let step = 0; step < 400; step += 1) {
    const before = JSON.stringify(snapshot(editor));
    if (!editor.commands[command]()) return;
    editor.state.doc.check();
    if (JSON.stringify(snapshot(editor)) === before) continue;
  }
  throw new Error(`${command} did not settle`);
}

function collabExtensions(document: Y.Doc): Extensions {
  return [
    ...createEditorExtensions({ history: false }),
    ...createColumnsExtensions(),
    Collaboration.configure({ document }),
  ];
}

function bind(document: Y.Doc, content?: JSONContent) {
  return new Editor({ extensions: collabExtensions(document), content });
}

function same(left: JSONContent, right: JSONContent, message: string) {
  if (JSON.stringify(left) !== JSON.stringify(right)) throw new Error(message);
}

describe("Q4 random edits", () => {
  it("keeps a valid document, restores it with undo, and round-trips JSON", () => {
    checkProperty(
      fc.property(editsArb, (edits) => {
        const editor = createEditor(startDoc, localExtensions);
        try {
          const original = snapshot(editor);
          for (const edit of edits) applyEdit(editor, edit, true);
          const finalDoc = snapshot(editor);
          drain(editor, "undo");
          same(snapshot(editor), original, "undo all did not restore the original document");
          drain(editor, "redo");
          same(snapshot(editor), finalDoc, "redo all did not restore the final document");
          const copy = createEditor(editor.getJSON(), localExtensions);
          try {
            copy.state.doc.check();
            const loaded = snapshot(copy);
            same(loaded, finalDoc, "getJSON → setContent changed the document");
            copy.commands.setContent(copy.getJSON());
            copy.state.doc.check();
            same(snapshot(copy), loaded, "a second setContent changed the document");
          } finally {
            copy.destroy();
          }
        } finally {
          editor.destroy();
        }
      }),
      30,
    );
  });

  it("replays edits from one Y.Doc onto another", () => {
    checkProperty(
      fc.property(editsArb, (edits) => {
        const left = new Y.Doc();
        const right = new Y.Doc();
        const relay = (from: Y.Doc, to: Y.Doc) => {
          from.on("update", (update: Uint8Array, origin: unknown) => {
            if (origin === "relay") return;
            Y.applyUpdate(to, update, "relay");
          });
        };
        relay(left, right);
        relay(right, left);
        const a = bind(left, startDoc);
        const b = bind(right);
        try {
          same(snapshot(a), snapshot(b), "the two documents diverged before any edits");
          edits.forEach((edit, index) => {
            applyEdit(index % 2 === 0 ? a : b, edit, false);
            a.state.doc.check();
            b.state.doc.check();
            same(snapshot(a), snapshot(b), `documents diverged after ${edit.kind}`);
          });
        } finally {
          a.destroy();
          b.destroy();
          left.destroy();
          right.destroy();
        }
      }),
      20,
    );
  });

  it("converges when two Y.Docs merge concurrent edits in either order", () => {
    checkProperty(
      fc.property(editsArb, editsArb, (leftEdits, rightEdits) => {
        const baseDoc = new Y.Doc();
        const seed = bind(baseDoc, startDoc);
        const base = Y.encodeStateAsUpdate(baseDoc);
        seed.destroy();
        baseDoc.destroy();

        const play = (edits: Edit[]) => {
          const doc = new Y.Doc();
          Y.applyUpdate(doc, base, "seed");
          const editor = bind(doc);
          try {
            for (const edit of edits) applyEdit(editor, edit, false);
            return Y.encodeStateAsUpdate(doc);
          } finally {
            editor.destroy();
            doc.destroy();
          }
        };

        const read = (first: Uint8Array, second: Uint8Array) => {
          const doc = new Y.Doc();
          Y.applyUpdate(doc, base, "seed");
          Y.applyUpdate(doc, first, "seed");
          Y.applyUpdate(doc, second, "seed");
          const editor = bind(doc);
          try {
            editor.state.doc.check();
            return snapshot(editor);
          } finally {
            editor.destroy();
            doc.destroy();
          }
        };

        const left = play(leftEdits);
        const right = play(rightEdits);
        same(
          read(left, right),
          read(right, left),
          "merging concurrent edits in opposite orders diverged",
        );
      }),
      15,
    );
  });
});
