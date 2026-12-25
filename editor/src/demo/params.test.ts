import { describe, expect, it } from "vitest";
import { addonsFromKey, collaborateSearch, DEMO_ADDON_IDS, demoAddonKey, keepsDemoSession, readAddons, readDemoParams, readForcedTheme, setLang, toggleAddon, toggleParam } from "./params";

describe("demo URL params", () => {
  it("locks the playground theme only for light or dark", () => {
    expect(readForcedTheme("?theme=dark")).toBe("dark");
    expect(readForcedTheme("?addons=&theme=light")).toBe("light");
    expect(readForcedTheme("?theme=system")).toBeUndefined();
    expect(readForcedTheme("")).toBeUndefined();
  });

  it("treats a missing addons param as every add-on", () => {
    expect([...readAddons("")]).toEqual([...DEMO_ADDON_IDS]);
    expect(readAddons("?addons=").size).toBe(0);
    expect(readAddons("?addons=math,nope").has("math")).toBe(true);
  });

  it("keeps the same add-on key when only dir or lang changes", () => {
    expect(demoAddonKey(readAddons(""))).toBe(demoAddonKey(readAddons("?dir=rtl")));
    expect(demoAddonKey(readAddons("?lang=de"))).toBe(DEMO_ADDON_IDS.join(","));
    expect(demoAddonKey(readAddons("?addons=math"))).toBe("math");
    expect([...addonsFromKey("math,columns")]).toEqual(["math", "columns"]);
    expect(addonsFromKey("").size).toBe(0);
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
    expect(readDemoParams("?lang=nope").lang).toBeUndefined();
    expect(setLang("?room=abc", "es")).toBe("room=abc&lang=es");
    expect(setLang("?lang=es", "en")).toBe("");
  });

  it("keeps the collaboration session when an add-on toggles and drops it when the room changes", () => {
    expect(keepsDemoSession("?room=abc", toggleAddon("?room=abc", "math"))).toBe(true);
    expect(keepsDemoSession("?room=abc", toggleParam("?room=abc", "dir", "rtl"))).toBe(true);
    expect(keepsDemoSession("", toggleAddon("", "math"))).toBe(true);
    expect(keepsDemoSession("?room=abc", "lang=de")).toBe(false);
    expect(keepsDemoSession("", collaborateSearch("", "room-1"))).toBe(false);
  });

  it("opens a shareable room and asks that tab to seed it once", () => {
    expect(collaborateSearch("?lang=de", "room-1")).toBe("lang=de&room=room-1&seed=1");
  });
});
