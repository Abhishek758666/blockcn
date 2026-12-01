globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
import { act, cleanup, render, screen } from "@testing-library/react";
import { createRef, useLayoutEffect } from "react";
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

it("Enter chooses the newly filtered slash item before a highlight effect could run", () => {
  const chosen: string[] = [];
  const ref = createRef<SlashMenuHandle>();
  const aside: SlashItem = { ...note, id: "aside", label: "Aside", description: "Another note" };

  function Frame({ items }: { items: SlashItem[] }) {
    useLayoutEffect(() => {
      ref.current?.onKeyDown(new KeyboardEvent("keydown", { key: "Enter" }));
    }, [items]);
    return (
      <SlashMenu
        ref={ref}
        categories={[{ id: "notes", title: "Notes", items }]}
        items={items}
        command={(item) => chosen.push(item.id)}
      />
    );
  }

  const { rerender } = render(<Frame items={[note, aside]} />);
  expect(chosen.at(-1)).toBe("note");
  const marked = chosen.length;
  rerender(<Frame items={[aside]} />);
  expect(chosen.slice(marked)).toContain("aside");
});

it("keeps the keyboard highlight when the same rows arrive again", () => {
  const chosen: string[] = [];
  const ref = createRef<SlashMenuHandle>();
  const aside: SlashItem = { ...note, id: "aside", label: "Aside", description: "Another note" };
  const menu = (items: SlashItem[]) => (
    <SlashMenu
      ref={ref}
      categories={[{ id: "notes", title: "Notes", items }]}
      items={items}
      command={(item) => chosen.push(item.id)}
    />
  );

  const { rerender } = render(menu([note, aside]));
  act(() => {
    ref.current?.onKeyDown(new KeyboardEvent("keydown", { key: "ArrowDown" }));
  });
  rerender(menu([note, aside]));
  act(() => {
    ref.current?.onKeyDown(new KeyboardEvent("keydown", { key: "Enter" }));
  });
  expect(chosen).toEqual(["aside"]);
});
