import { describe, expect, it } from "vitest";
import { collaborateSearch, DEMO_ADDON_IDS, readAddons, readDemoParams, toggleAddon, toggleParam } from "./params";

describe("demo URL params", () => {
  it("treats a missing addons param as every add-on", () => {
    expect([...readAddons("")]).toEqual([...DEMO_ADDON_IDS]);
    expect(readAddons("?addons=").size).toBe(0);
    expect(readAddons("?addons=math,nope").has("math")).toBe(true);
  });

  it("drops the addons param once every add-on is on again", () => {
    const off = toggleAddon("", "math");
    expect(new URLSearchParams(off).get("addons")).not.toContain("math");
    expect(toggleAddon(`?${off}`, "math")).toBe("");
  });

  it("toggles rtl, locale, and read-only without dropping the room", () => {
    expect(toggleParam("?room=abc", "dir", "rtl")).toBe("room=abc&dir=rtl");
    expect(toggleParam("?dir=rtl", "dir", "rtl")).toBe("");
    expect(readDemoParams("?lang=de&readonly=1").readOnly).toBe(true);
    expect(readDemoParams("?lang=de").lang).toBe("de");
  });

  it("opens a shareable room and asks that tab to seed it once", () => {
    expect(collaborateSearch("?lang=de", "room-1")).toBe("lang=de&room=room-1&seed=1");
  });
});
