import { mountBlockcnEditor } from "./editor-vanilla/mount";

const root = document.querySelector("#editor");
if (root instanceof HTMLElement) mountBlockcnEditor(root, { content: "<p></p>" });
