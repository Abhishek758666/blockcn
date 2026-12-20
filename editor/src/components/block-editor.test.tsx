import { cleanup, render, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it } from "vitest";
import { BlockEditor } from "./block-editor";

afterEach(cleanup);

it("defers the starter on the server and mounts an editable document in the browser", async () => {
  expect(renderToString(<BlockEditor />)).toBe("");
  const { container } = render(<BlockEditor />);
  await waitFor(() => {
    expect(container.querySelector('.ProseMirror[contenteditable="true"]')).toBeTruthy();
  }, { timeout: 5000 });
});
