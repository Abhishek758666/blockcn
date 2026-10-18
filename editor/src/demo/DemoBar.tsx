import type { Editor as EditorInstance } from "@tiptap/core";
import { Button } from "@/components/ui/button";
import {
  DEMO_ADDON_IDS,
  collaborateSearch,
  demoAddonLabel,
  readDemoParams,
  toggleAddon,
  toggleParam,
  type DemoAddonId,
} from "@/demo/params";
import { saveDemo } from "@/demo/storage";

/**
 * Demo-only controls. Strings stay here, inside `data-i18n-ignore`, because
 * they are not part of the editor that `shadcn add` copies.
 */
export function DemoBar({ editor, storageId }: { editor: EditorInstance | null; storageId: string }) {
  const params = readDemoParams(window.location.search);

  function go(search: string) {
    if (editor) saveDemo(storageId, editor.getJSON());
    const next = search ? `/?${search}` : "/";
    window.location.assign(next);
  }

  function collaborate() {
    const room = crypto.randomUUID().slice(0, 8);
    if (editor) saveDemo(room, editor.getJSON());
    go(collaborateSearch(window.location.search, room));
  }

  function copyLink() {
    const url = new URL(window.location.href);
    url.searchParams.delete("seed");
    void navigator.clipboard?.writeText(url.toString());
  }

  return (
    <div role="group" aria-label="Demo settings" className="flex w-full min-w-0 flex-wrap items-center gap-1" data-demo-bar="">
      {DEMO_ADDON_IDS.map((id) => (
        <AddonButton key={id} id={id} on={params.addons.has(id)} onToggle={() => go(toggleAddon(window.location.search, id))} />
      ))}
      <Button type="button" size="xs" variant="outline" aria-pressed={params.dir === "rtl"} className="aria-pressed:bg-primary aria-pressed:text-primary-foreground" onClick={() => go(toggleParam(window.location.search, "dir", "rtl"))}>
        RTL
      </Button>
      <Button type="button" size="xs" variant="outline" aria-pressed={params.lang === "de"} className="aria-pressed:bg-primary aria-pressed:text-primary-foreground" onClick={() => go(toggleParam(window.location.search, "lang", "de"))}>
        {params.lang === "de" ? "English" : "Deutsch"}
      </Button>
      <Button type="button" size="xs" variant="outline" aria-pressed={params.readOnly} className="aria-pressed:bg-primary aria-pressed:text-primary-foreground" onClick={() => go(toggleParam(window.location.search, "readonly", "1"))}>
        Read-only
      </Button>
      {params.room ? (
        <Button type="button" size="xs" variant="outline" onClick={copyLink}>
          Copy link
        </Button>
      ) : (
        <Button type="button" size="xs" onClick={collaborate}>
          Collaborate
        </Button>
      )}
    </div>
  );
}

function AddonButton({ id, on, onToggle }: { id: DemoAddonId; on: boolean; onToggle: () => void }) {
  return (
    <Button type="button" size="xs" variant="outline" aria-pressed={on} className="aria-pressed:bg-primary aria-pressed:text-primary-foreground" onClick={onToggle}>
      {demoAddonLabel(id)}  
    </Button>
  );
}
