import { describe, expect, it } from "vitest";
import { mergeMessages } from "@/editor-core/i18n/messages";
import {
  CORE_SLASH_CATEGORIES,
  filterSlashItems,
  localizeSlashCategories,
  type SlashItem,
} from "@/editor-core/slash/items";
import { rememberSlashItem, readSlashRecents, withSlashRecents } from "@/editor-core/slash/slashRecent";
import { Pilcrow } from "lucide-react";

const ids = (items: { id: string }[]) => items.map((item) => item.id);

function item(id: string, overrides: Partial<SlashItem> = {}): SlashItem {
  return {
    id,
    type: null,
    label: id,
    description: "",
    keywords: [],
    icon: Pilcrow,
    category: "basic",
    command: () => {},
    ...overrides,
  };
}

describe("slash ranking", () => {
  it("ranks the closest core item first", () => {
    const top = (query: string) => filterSlashItems(CORE_SLASH_CATEGORIES, query)[0]?.id;
    expect(top("h2")).toBe("heading2");
    expect(top("todo")).toBe("taskList");
    expect(top("div")).toBe("horizontalRule");
    expect(top("num")).toBe("orderedList");
  });

  it("puts the exact item first and skips a subsequence when something contains the query", () => {
    expect(filterSlashItems(CORE_SLASH_CATEGORIES, "callout")[0]?.id).toBe("callout");
    const categories = [
      {
        id: "basic",
        title: "Basic",
        order: 0,
        items: [item("bulletList", { description: "Create a simple bullet list" })],
      },
      {
        id: "advanced",
        title: "Advanced",
        order: 1,
        items: [item("table", { label: "Table", keywords: ["table"], category: "advanced" })],
      },
    ];
    expect(ids(filterSlashItems(categories, "table"))).toEqual(["table"]);
  });

  it("matches an alias without showing it", () => {
    const categories = [
      {
        id: "basic",
        title: "Basic",
        order: 0,
        items: [item("separator", { label: "Separator", aliases: ["rule"] })],
      },
    ];
    expect(ids(filterSlashItems(categories, "rule"))).toEqual(["separator"]);
    expect(ids(filterSlashItems(categories, "separator"))).toEqual(["separator"]);
  });

  it("matches a translated keyword", () => {
    const messages = mergeMessages({
      slash: { items: { heading2: { keywords: ["uberschrift"] } } },
    });
    const localized = localizeSlashCategories(CORE_SLASH_CATEGORIES, messages);
    expect(ids(filterSlashItems(localized, "uberschrift"))[0]).toBe("heading2");
  });
});

describe("slash recents", () => {
  it("remembers the newest id first and lifts it out of its category", () => {
    localStorage.clear();
    rememberSlashItem("heading1");
    rememberSlashItem("callout");
    expect(readSlashRecents()).toEqual(["callout", "heading1"]);

    const lifted = withSlashRecents(CORE_SLASH_CATEGORIES, readSlashRecents(), "Recently used");
    expect(lifted[0]?.id).toBe("recent");
    expect(ids(lifted[0]?.items ?? [])).toEqual(["callout", "heading1"]);
    const later = lifted.slice(1).flatMap((category) => category.items.map((entry) => entry.id));
    expect(later.filter((id) => id === "callout" || id === "heading1")).toEqual([]);
  });

  it("ignores a storage write that throws", () => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = () => {
      throw new Error("blocked");
    };
    expect(() => rememberSlashItem("heading1")).not.toThrow();
    Storage.prototype.setItem = original;
  });
});
