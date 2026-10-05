import { Extension } from "@tiptap/core";

export type AskAIMode = "selection" | "block";

export interface AskAIState {
  open: boolean;
  mode: AskAIMode;
  from: number;
  to: number;
}

const CLOSED_STATE: AskAIState = { open: false, mode: "block", from: 0, to: 0 };

declare module "@tiptap/core" {
  interface Storage {
    askAI: AskAIState;
  }

  interface Commands<ReturnType> {
    askAI: {
      /** Opens the Ask AI panel anchored to a selection or the cursor block. */
      openAskAI: (options: {
        mode: AskAIMode;
        from?: number;
        to?: number;
      }) => ReturnType;
      closeAskAI: () => ReturnType;
    };
  }
}

/**
 * Holds Ask AI panel visibility in editor storage so an imperative trigger
 * (slash command, toolbar button) and the reactive React panel — which reads
 * this via `useEditorState` — can agree on state without lifting it into a
 * parent component neither one otherwise needs.
 */
export const AskAI = Extension.create({
  name: "askAI",

  addStorage() {
    return { ...CLOSED_STATE };
  },

  addCommands() {
    return {
      openAskAI:
        (options) =>
        ({ editor, tr, dispatch }) => {
          const { from, to } = editor.state.selection;
          editor.storage.askAI = {
            open: true,
            mode: options.mode,
            from: options.from ?? from,
            to: options.to ?? to,
          };
          if (dispatch) dispatch(tr.setMeta("askAI", true));
          return true;
        },
      closeAskAI:
        () =>
        ({ editor, tr, dispatch }) => {
          editor.storage.askAI = { ...CLOSED_STATE };
          if (dispatch) dispatch(tr.setMeta("askAI", true));
          return true;
        },
    };
  },
});
