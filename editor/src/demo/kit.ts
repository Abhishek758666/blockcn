import { createBlockcnEditor } from "@/components/editor/preset";
import { demoAddons } from "@/demo/addons";
import type { DemoAddonId } from "@/demo/params";

/** Extensions and chrome for the add-ons selected in the URL. Collaboration passes `history: false`. */
export function buildDemoKit(
  enabled: ReadonlySet<DemoAddonId>,
  options?: { history?: boolean; room?: string; token?: string },
) {
  return createBlockcnEditor({
    ...(options?.history === false ? { history: false } : {}),
    addons: demoAddons(enabled, options?.room ? { room: options.room, token: options.token } : undefined),
  });
}
