import {
  ArrowBigUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Command,
  CornerDownLeft,
  Delete,
  Option,
  Space,
  type LucideIcon,
} from "lucide-react";
import { formatShortcut, shortcutKeys, type ShortcutBinding } from "../../editor-core/commands/shortcuts";

/** Same platform check as `formatShortcut`, so the icons match the accessible name. */
function usesCommandKey(): boolean {
  if (typeof navigator === "undefined") return false;
  const platform = navigator.platform || "";
  const agent = navigator.userAgent || "";
  return /Mac|iPhone|iPad|iPod/.test(platform) || /Mac/.test(agent);
}

const KEY_ICONS: Record<string, LucideIcon> = {
  Shift: ArrowBigUp,
  Alt: Option,
  Meta: Command,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Enter: CornerDownLeft,
  Backspace: Delete,
  Delete,
  Space,
};

function KeyIcon({ name }: { name: string }) {
  if (name === "Ctrl" || (name === "Mod" && !usesCommandKey())) {
    return (
      <span className="text-[11px] font-medium leading-none" aria-hidden="true">
        Ctrl
      </span>
    );
  }
  const Icon = name === "Mod" ? Command : KEY_ICONS[name];
  if (Icon) return <Icon className="size-3.5" aria-hidden="true" />;
  const text = name.length === 1 ? name.toUpperCase() : name;
  return (
    <span className="text-[11px] font-medium leading-none" aria-hidden="true">
      {text}
    </span>
  );
}

/** Shortcut shown as key icons. The readable chord stays on `aria-label`. */
export function ShortcutKeys({ binding }: { binding: ShortcutBinding | null | undefined }) {
  const chords = shortcutKeys(binding ?? false);
  if (chords.length === 0) return null;
  return (
    <span
      className="ms-auto inline-flex shrink-0 items-center gap-1 ps-4 text-muted-foreground"
      aria-label={formatShortcut(binding)}
      data-i18n-ignore=""
      translate="no"
    >
      {chords.map((chord, chordIndex) => (
        <span key={`${chord}-${chordIndex}`} className="inline-flex items-center gap-0.5">
          {chordIndex > 0 ? (
            <span className="px-0.5 text-[10px] leading-none" aria-hidden="true">
              /
            </span>
          ) : null}
          {chord.split("-").map((part, index) => (
            <KeyIcon key={`${part}-${index}`} name={part} />
          ))}
        </span>
      ))}
    </span>
  );
}
