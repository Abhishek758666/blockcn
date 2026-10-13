globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
import { cleanup, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, expect, it } from "vitest";
import { Pilcrow } from "lucide-react";
import { SlashMenu, type SlashMenuHandle } from "@/components/editor/SlashMenu";
import type { SlashItem } from "@/editor-core/slash/items";

afterEach(() => cleanup());

const note: SlashItem = {
  id: "note",
  type: "note",
  label: "Note",
  description: "A short aside",
  keywords: ["note"],
  icon: Pilcrow,
  category: "notes",
  command: () => {},
};

it("renders a custom slash row and empty state", () => {
  const ref = createRef<SlashMenuHandle>();
  const { rerender } = render(
    <SlashMenu
      ref={ref}
      categories={[{ id: "notes", title: "Notes", items: [note] }]}
      items={[note]}
      command={() => {}}
      renderItem={(item) => <span>Custom {item.label}</span>}
    />,
  );
  expect(screen.getByText("Custom Note")).toBeTruthy();

  rerender(
    <SlashMenu
      ref={ref}
      categories={[{ id: "notes", title: "Notes", items: [] }]}
      items={[]}
      command={() => {}}
      emptyState={<span>No notes</span>}
    />,
  );
  expect(screen.getByText("No notes")).toBeTruthy();
});
