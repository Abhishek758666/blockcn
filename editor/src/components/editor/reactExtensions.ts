import { createEditorExtensions } from "../../editor-core/schema/extensions";
import { calloutExtension, codeBlockExtension, toggleExtension } from "./blocks/coreBlocks";
import { reactSlashMenu } from "./slashReact";

/**
 * Core extensions plus the React slash menu and the React node views.
 * `createEditorExtensions()` on its own stays free of React.
 */
export const editorExtensions = createEditorExtensions({
  slashRender: reactSlashMenu,
  blockViews: {
    codeBlock: codeBlockExtension,
    callout: calloutExtension,
    toggle: toggleExtension,
  },
});
