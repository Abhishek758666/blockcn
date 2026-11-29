import { afterEach, expect, it } from "vitest";
import { snapshotEditorDocument } from "./snapshotEditor";

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.className = "";
});

it("exports the painted editor, without editing chrome, and keeps its styles", async () => {
  document.documentElement.className = "dark";
  const style = document.createElement("style");
  style.textContent = ".blockcn-editor h1{font-size:32px;color:rgb(1, 2, 3)}";
  document.head.append(style);

  const editor = document.createElement("div");
  editor.className = "blockcn-editor ProseMirror";
  editor.innerHTML = `
    <h1>Getting started</h1>
    <button class="column-resize" type="button">resize</button>
    <div class="columns" data-columns="2"><p>Left</p><p>Right</p></div>
    <canvas></canvas>
  `;
  const canvas = editor.querySelector("canvas") as HTMLCanvasElement;
  canvas.toDataURL = () => "data:image/png;base64,abc";
  document.body.append(editor);

  const html = await snapshotEditorDocument(editor, { title: "Getting started", dir: "ltr", lang: "en" });
  const body = html.slice(html.indexOf("<body"));
  expect(html).toContain('class="dark"');
  expect(html).toContain("font-size: 32px");
  expect(body).toContain("Getting started");
  expect(body).toContain('class="columns"');
  expect(body).toContain('data-columns="2"');
  expect(body).not.toContain("column-resize");
  expect(body).toContain('src="data:image/png;base64,abc"');
  expect(body).not.toContain("<canvas");

  document.head.removeChild(style);
});

it("leaves out the empty-line placeholder", async () => {
  const style = document.createElement("style");
  style.textContent = '.blockcn-editor .is-empty::before{content:attr(data-placeholder)}';
  document.head.append(style);
  const editor = document.createElement("div");
  editor.className = "blockcn-editor ProseMirror";
  editor.innerHTML = `<p>Text</p><p class="is-empty is-editor-empty" data-placeholder="Type / for commands"><br></p>`;
  document.body.append(editor);

  const html = await snapshotEditorDocument(editor, { title: "Doc", dir: "ltr" });
  const body = html.slice(html.indexOf("<body"));
  expect(body).toContain("Text");
  expect(body).not.toContain("data-placeholder");
  expect(body).not.toContain("is-empty");
  expect(body).not.toContain("Type / for commands");

  document.head.removeChild(style);
});
