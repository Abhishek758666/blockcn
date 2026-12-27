"use client";

/**
 * Demos for the features grid. Each one replays how the real blockcn editor
 * does the job: remote carets and sync status, the Ask AI word diff, the
 * slash menu and drag handle, media upload and table row menu, and the
 * File → Export menu.
 *
 * Every demo sits in the same `DemoWindow` and rests on its first frame.
 * Wrap it in `<DemoPlayback value>` to play; it starts from t = 0 each time.
 */

import { cn } from "@/lib/utils";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownToLine,
  ArrowDownWideNarrow,
  ArrowUpToLine,
  Captions,
  Check,
  ChevronDown,
  Code2,
  Copy,
  CopyPlus,
  FileDown,
  FileText,
  FileType2,
  GripVertical,
  Heading1,
  Heading2,
  Heading3,
  ImageIcon,
  Languages,
  type LucideIcon,
  Pilcrow,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  SpellCheck2,
  Square,
  Trash2,
  Upload,
  Wand2,
  X,
} from "../../../editor/src/components/editor/icons";
import { motion, useReducedMotion } from "motion/react";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

const EASE = [0.22, 1, 0.36, 1] as const;

/* ------------------------------------------------------------------------ */
/* Playback                                                                  */
/* ------------------------------------------------------------------------ */

const PlaybackContext = createContext(false);

/** Plays the demos inside it while `value` is true; paused on frame 0 otherwise. */
export const DemoPlayback = PlaybackContext.Provider;

/**
 * Milliseconds into the demo, looping every `loop` ms while playing and 0
 * while paused. With reduced motion the clock stays on `still`, a frame that
 * shows the finished result.
 */
function useDemoClock(loop: number, still: number) {
  const reduce = useReducedMotion() === true;
  const playing = useContext(PlaybackContext);
  const [t, setT] = useState(0);

  useEffect(() => {
    if (reduce || !playing) return;
    const start = performance.now();
    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      if (now - last >= 48) {
        last = now;
        setT((now - start) % loop);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      setT(0);
    };
  }, [reduce, playing, loop]);

  if (reduce) return still;
  return playing ? t : 0;
}

/** The part of `text` typed by time `t`, starting at `start`, one char per `ms`. */
function typed(text: string, t: number, start: number, ms = 80) {
  const count = Math.floor((t - start) / ms);
  return text.slice(0, Math.max(0, Math.min(text.length, count)));
}

const progress = (t: number, start: number, end: number) =>
  Math.max(0, Math.min(1, (t - start) / (end - start)));

/* ------------------------------------------------------------------------ */
/* Shared bits                                                               */
/* ------------------------------------------------------------------------ */

/** The frame every demo sits in: one size, one header, the page's card style. */
function DemoWindow({
  title,
  icon: Icon = FileText,
  actions,
  className,
  children,
}: {
  title: string;
  icon?: LucideIcon;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    // 16px taller than what shows: the card clips the bottom so it reads as
    // emerging from the card's lower edge
    <div className="relative -mb-4 flex h-[284px] w-full flex-col overflow-hidden rounded-2xl bg-background text-left text-foreground shadow-[0_6px_16px_-6px_rgba(0,0,0,0.2)] ring-1 ring-border">
      <div className="flex h-10 shrink-0 items-center justify-between gap-3 border-b px-3.5">
        <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
          <Icon className="size-3.5 shrink-0" />
          <span className="truncate">{title}</span>
        </span>
        {actions && (
          <div className="flex shrink-0 items-center gap-2">{actions}</div>
        )}
      </div>
      <div className={cn("relative min-h-0 flex-1", className)}>{children}</div>
    </div>
  );
}

/** Small bordered chip used in window headers. */
function Chip({
  active,
  className,
  children,
}: {
  active?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] text-muted-foreground transition-colors",
        active && "border-primary/30 bg-primary/10 text-primary",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Matches `.collaboration-carets__caret` / `__label` in the editor CSS. */
function RemoteCaret({ name, color }: { name: string; color: string }) {
  return (
    <span
      className="relative -mx-px inline-block h-[1.15em] border-l-2 align-text-bottom"
      style={{ borderColor: color }}
    >
      <span
        className="absolute -top-[1.45em] -left-[2px] rounded rounded-bl-none px-1 py-px text-[9px] leading-none font-semibold whitespace-nowrap text-white"
        style={{ background: color }}
      >
        {name}
      </span>
    </span>
  );
}

function LocalCaret() {
  const playing = useContext(PlaybackContext);
  return (
    <span
      className={cn(
        "-mx-px inline-block h-[1.1em] w-px bg-foreground align-text-bottom",
        playing && "animate-pulse",
      )}
    />
  );
}

/** Menu row in the style of the editor's dropdowns. */
function MenuRow({
  icon: Icon,
  label,
  active,
  pressed,
  danger,
  trailing,
}: {
  icon?: LucideIcon;
  label: string;
  active?: boolean;
  pressed?: boolean;
  danger?: boolean;
  trailing?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-md px-2 py-1 text-[11px] transition-all duration-150",
        active && "bg-accent text-accent-foreground",
        pressed && "scale-[0.97] bg-primary/10 text-primary",
        danger ? "text-destructive" : !active && !pressed && "text-foreground/80",
      )}
    >
      {Icon && <Icon className="size-3.5 shrink-0" />}
      <span className="flex-1 truncate">{label}</span>
      {trailing}
    </div>
  );
}

function Popover({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -4, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.18, ease: EASE }}
      className={cn(
        "absolute z-20 rounded-xl border bg-popover p-1 text-popover-foreground shadow-[0_12px_32px_-12px_rgba(0,0,0,0.3)]",
        className,
      )}
    >
      {children}
    </motion.div>
  );
}

/* ------------------------------------------------------------------------ */
/* Live collaboration                                                        */
/* ------------------------------------------------------------------------ */

const MAYA = "#8b5cf6";
const LEO = "#f43f5e";
const KAI = "#10b981";

function Avatar({ initial, color }: { initial: string; color: string }) {
  return (
    <span
      className="flex size-5 items-center justify-center rounded-full text-[9px] font-semibold text-white ring-2 ring-background"
      style={{ background: color }}
    >
      {initial}
    </span>
  );
}

export function CollabDemo() {
  const t = useDemoClock(9500, 7600);

  const mayaTyped = typed(" Friday, June 12.", t, 500, 85);
  const saving = (t > 500 && t < 2300) || (t > 6000 && t < 6900);
  const phrase = "pricing page copy";
  const leoSelected = typed(phrase, t, 2700, 55);
  const kaiJoined = t > 4400;
  const kaiChecked = t > 6000;

  return (
    <DemoWindow
      title="Q3 launch plan"
      actions={
        <>
          <Chip>
            <span
              className={cn(
                "size-1.5 rounded-full",
                saving ? "animate-pulse bg-amber-500" : "bg-emerald-500",
              )}
            />
            {saving ? "Syncing" : "Saved"}
          </Chip>
          <div className="flex -space-x-1">
            <Avatar initial="Y" color="var(--primary)" />
            <Avatar initial="M" color={MAYA} />
            <Avatar initial="L" color={LEO} />
            {kaiJoined && (
              <motion.span
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 500, damping: 24 }}
              >
                <Avatar initial="K" color={KAI} />
              </motion.span>
            )}
          </div>
        </>
      }
      className="space-y-3 px-4 pt-3 text-[12px] leading-6"
    >
      <p className="text-[15px] font-semibold tracking-tight">Beta rollout</p>
      <p>
        We ship the editor to beta on
        {mayaTyped}
        <RemoteCaret name="Maya" color={MAYA} />
      </p>
      <p>
        Leo is rewriting the{" "}
        <span className="rounded-[3px]" style={{ background: `${LEO}29` }}>
          {leoSelected}
        </span>
        <RemoteCaret name="Leo" color={LEO} />
        {phrase.slice(leoSelected.length)} first.
      </p>
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "flex size-3.5 items-center justify-center rounded-[4px] border transition-colors",
              kaiChecked && "border-primary bg-primary text-primary-foreground",
            )}
          >
            {kaiChecked && <Check className="size-2.5" strokeWidth={3} />}
          </span>
          <span
            className={cn(
              "transition-colors",
              kaiChecked && "text-muted-foreground line-through",
            )}
          >
            Record the demo video
          </span>
          {kaiJoined && <RemoteCaret name="Kai" color={KAI} />}
        </div>
        <div className="flex items-center gap-2">
          <span className="size-3.5 rounded-[4px] border" />
          <span>Send the beta invites</span>
          <LocalCaret />
        </div>
      </div>
    </DemoWindow>
  );
}

/* ------------------------------------------------------------------------ */
/* Ask AI                                                                    */
/* ------------------------------------------------------------------------ */

type Token = { same: string } | { del: string; ins: string };

const AI_TOKENS: Token[] = [
  { same: "Our new editor " },
  { del: "are", ins: "is" },
  { same: " fast, and it " },
  { del: "let", ins: "lets" },
  { same: " teams " },
  { del: "writes", ins: "write" },
  { same: " together in real time." },
];

const AI_ITEMS: { icon: LucideIcon; label: string; color: string }[] = [
  { icon: Wand2, label: "Improve writing", color: "#8b5cf6" },
  { icon: SpellCheck2, label: "Fix spelling & grammar", color: "#437cfc" },
  { icon: ArrowDownWideNarrow, label: "Make shorter", color: "#f59e0b" },
  { icon: Languages, label: "Translate", color: "#10b981" },
];

export function AskAIDemo() {
  const t = useDemoClock(10000, 4200);

  const phase =
    t < 1600 ? "menu" : t < 3300 ? "writing" : t < 5300 ? "review" : "done";
  const activeItem = t < 600 ? 0 : 1;
  const itemPressed = t > 1250 && phase === "menu";
  const acceptPressed = t > 4900 && phase === "review";

  let change = 0;

  return (
    <DemoWindow
      title="Launch notes"
      actions={
        <Chip active={phase !== "done"}>
          <Sparkles className="size-3 text-[#8b5cf6]" /> Ask AI
        </Chip>
      }
      className="px-4 pt-3"
    >
      <p className="text-[12px] leading-[1.7]">
        <span
          className={cn(
            "box-decoration-clone transition-colors duration-700",
            phase === "done"
              ? t < 6300
                ? "bg-emerald-500/15"
                : "bg-transparent"
              : "bg-primary/15",
          )}
        >
          {AI_TOKENS.map((token, index) => {
            if ("same" in token) return <span key={index}>{token.same}</span>;
            const shown = t >= 1900 + change++ * 450;
            if (phase === "done") return <span key={index}>{token.ins}</span>;
            if (phase === "menu" || !shown)
              return <span key={index}>{token.del}</span>;
            return (
              <motion.span
                key={index}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                <del className="rounded-[3px] bg-rose-500/10 px-px text-rose-600 decoration-rose-500/70 dark:text-rose-400">
                  {token.del}
                </del>
                <ins className="rounded-[3px] bg-emerald-500/15 px-px text-emerald-700 no-underline dark:text-emerald-400">
                  {token.ins}
                </ins>
              </motion.span>
            );
          })}
        </span>
        {phase === "done" && <LocalCaret />}
      </p>

      <div className="mt-3 space-y-2">
        <div className="h-1.5 w-11/12 rounded-full bg-muted" />
        <div className="h-1.5 w-2/3 rounded-full bg-muted" />
        <div className="h-1.5 w-4/5 rounded-full bg-muted" />
        <div className="h-1.5 w-1/2 rounded-full bg-muted" />
      </div>

      {/* Ask AI panel under the selection: menu → streaming → review bar */}
      {phase !== "done" && (
        <motion.div
          key={phase === "menu" ? "menu" : "bar"}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: EASE }}
          className="absolute top-[4.5rem] left-4 z-10 w-56 rounded-xl border bg-popover p-1 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.3)]"
        >
          {phase === "menu" && (
            <>
              <div className="mb-1 flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] text-muted-foreground">
                <Sparkles className="size-3.5 text-[#8b5cf6]" />
                Ask AI to edit or generate…
              </div>
              {AI_ITEMS.map((item, index) => (
                <div
                  key={item.label}
                  className={cn(
                    "flex items-center gap-2 rounded-md px-2 py-1 text-[11px] transition-all duration-150",
                    index === activeItem && !itemPressed && "bg-accent text-accent-foreground",
                    index === activeItem && itemPressed && "scale-[0.97] bg-primary/10 text-primary",
                    !(index === activeItem) && "text-foreground/80",
                  )}
                >
                  <item.icon className="size-3.5 shrink-0" style={{ color: item.color }} />
                  <span className="flex-1 truncate">{item.label}</span>
                </div>
              ))}
            </>
          )}

          {phase === "writing" && (
            <div className="px-1.5 py-1">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-primary">
                <Sparkles className="size-3.5 animate-pulse text-[#8b5cf6]" />
                AI is writing…
                <span className="ml-auto flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-normal text-muted-foreground">
                  <Square className="size-2 fill-current" /> Stop
                </span>
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-muted">
                <motion.div
                  className="h-full w-1/3 rounded-full bg-primary/60"
                  animate={{ x: ["-100%", "300%"] }}
                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                />
              </div>
            </div>
          )}

          {phase === "review" && (
            <div className="flex gap-1">
              <span
                className={cn(
                  "flex flex-1 items-center justify-center gap-1 rounded-md bg-primary py-1 text-[10.5px] font-medium text-primary-foreground transition-transform",
                  acceptPressed && "scale-95 ring-2 ring-primary/40",
                )}
              >
                <Check className="size-3" /> Accept
              </span>
              <span className="flex items-center justify-center gap-1 rounded-md border px-1.5 py-1 text-[10.5px] text-muted-foreground">
                <RotateCcw className="size-3" /> Retry
              </span>
              <span className="flex items-center justify-center rounded-md border px-1.5 py-1 text-muted-foreground">
                <X className="size-3" />
              </span>
            </div>
          )}
        </motion.div>
      )}

      {phase === "done" && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute right-3 bottom-3 z-10 flex items-center gap-1.5 rounded-lg border bg-popover px-2.5 py-1.5 text-[10.5px] text-muted-foreground shadow-sm"
        >
          <Check className="size-3 text-emerald-500" />
          Applied as one undo step
        </motion.div>
      )}
    </DemoWindow>
  );
}

/* ------------------------------------------------------------------------ */
/* Slash commands + drag handle                                              */
/* ------------------------------------------------------------------------ */

const SLASH_ALL = [
  { icon: Pilcrow, label: "Paragraph", desc: "Plain text", key: "", color: "#64748b" },
  { icon: Heading1, label: "Heading 1", desc: "Big section heading", key: "#", color: "#437cfc" },
  { icon: Heading2, label: "Heading 2", desc: "Medium section heading", key: "##", color: "#8b5cf6" },
  { icon: Heading3, label: "Heading 3", desc: "Small section heading", key: "###", color: "#10b981" },
];

export function SlashDemo() {
  const t = useDemoClock(9000, 6000);

  const query = typed("/hea", t, 300, 220);
  const menuOpen = t >= 300 && t < 1800;
  const items =
    query.length > 1 ? SLASH_ALL.slice(1, 4) : SLASH_ALL.slice(0, 3);
  const activeLabel = query.length > 1 ? "Heading 1" : "Paragraph";
  const pressed = t > 1450;
  const isHeading = t >= 1800;
  const title = typed("Roadmap", t, 2000, 90);
  const showHandle = t > 3100 && t < 5200;
  const lifted = t > 3700 && t < 5000;
  const moved = t > 4000;

  const blockA = (
    <BlockRow key="a">
      <span className="text-muted-foreground">Kickoff notes from Monday</span>
    </BlockRow>
  );
  const blockC = (
    <BlockRow key="c">
      <span className="flex items-center gap-2">
        <span className="size-1 rounded-full bg-foreground" />
        Ship the beta
      </span>
    </BlockRow>
  );
  const blockD = (
    <BlockRow key="d">
      <span className="flex items-center gap-2">
        <span className="size-1 rounded-full bg-foreground" />
        Write the release notes
      </span>
    </BlockRow>
  );
  const blockB = (
    <BlockRow key="b" handle={showHandle} lifted={lifted}>
      {isHeading ? (
        <span className="text-[15px] leading-7 font-semibold tracking-tight">
          {title ? (
            <>
              {title}
              {!showHandle && t < 3100 && <LocalCaret />}
            </>
          ) : (
            <span className="text-muted-foreground/60">
              <LocalCaret />
              Heading
            </span>
          )}
        </span>
      ) : query ? (
        <span>
          <span className="rounded-[3px] bg-muted px-0.5">{query}</span>
          <LocalCaret />
        </span>
      ) : (
        <span className="text-muted-foreground/60">
          <LocalCaret />
          Type &quot;/&quot; for commands…
        </span>
      )}
    </BlockRow>
  );

  return (
    <DemoWindow title="Product plan" className="py-3 pr-4 text-[12px]">
      {moved ? [blockA, blockC, blockB, blockD] : [blockA, blockB, blockC, blockD]}

      {menuOpen && (
        <Popover className="top-[5.5rem] left-9 w-56">
          {items.map((item) => {
            const active = item.label === activeLabel;
            return (
              <div
                key={item.label}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-2 py-1 transition-all",
                  active &&
                    (pressed ? "scale-[0.98] bg-primary/10" : "bg-accent"),
                )}
              >
                <span
                  className="flex size-7 shrink-0 items-center justify-center rounded-md border bg-background"
                  style={{ color: item.color, background: `${item.color}14` }}
                >
                  <item.icon className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-medium">
                    {item.label}
                  </span>
                  <span className="block truncate text-[10px] text-muted-foreground">
                    {item.desc}
                  </span>
                </span>
                {item.key && (
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {item.key}
                  </span>
                )}
              </div>
            );
          })}
        </Popover>
      )}
    </DemoWindow>
  );
}

function BlockRow({
  children,
  handle,
  lifted,
}: {
  children: ReactNode;
  handle?: boolean;
  lifted?: boolean;
}) {
  return (
    <motion.div
      layout
      transition={{ duration: 0.6, ease: EASE }}
      className={cn(
        "relative flex min-h-9 items-center rounded-lg transition-[background-color,box-shadow,scale] duration-200",
        lifted &&
          "z-10 scale-[1.02] bg-background shadow-lg ring-1 ring-primary/30",
      )}
    >
      <span
        className={cn(
          "flex w-9 shrink-0 items-center justify-end gap-px pr-1 text-muted-foreground transition-opacity",
          handle ? "opacity-100" : "opacity-0",
        )}
      >
        <Plus className="size-3" />
        <span
          className={cn("rounded-sm p-px", lifted && "bg-accent text-foreground")}
        >
          <GripVertical className="size-3.5" />
        </span>
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------------ */
/* Media and tables                                                          */
/* ------------------------------------------------------------------------ */

export function MediaDemo() {
  const t = useDemoClock(9500, 7500);
  const playing = useContext(PlaybackContext);

  const empty = t < 800;
  const uploading = t >= 800 && t < 2200;
  const selected = t >= 2200 && t < 4000;
  const width = 100 - 22 * progress(t, 2700, 3500);
  const rowHandle = t > 4300 && t < 5900;
  const rowMenu = t > 4800 && t < 5800;
  const insertPressed = t > 5400;
  const inserted = t >= 5800;
  const newCell = typed("Ship beta", t, 6100, 90);

  return (
    <DemoWindow title="Project brief" className="flex flex-col gap-2.5 p-3">
      {/* Image block */}
      <div className="relative flex h-[76px] shrink-0 justify-center">
        {empty || uploading ? (
          <div className="flex w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed bg-muted/40 text-[11px] text-muted-foreground">
            {empty ? (
              <>
                <span className="flex items-center gap-1.5 font-medium text-foreground">
                  <ImageIcon className="size-3.5" /> Add an image
                </span>
                <span className="flex gap-2 text-[10px]">
                  <span className="flex items-center gap-1 rounded-md border bg-background px-1.5 py-0.5">
                    <Upload className="size-2.5" /> Upload
                  </span>
                  <span className="rounded-md px-1.5 py-0.5">Embed link</span>
                </span>
                {playing && (
                  <motion.span
                    initial={{ x: 70, y: -30, opacity: 0, rotate: 8 }}
                    animate={{ x: 0, y: 0, opacity: [0, 1, 1, 0], rotate: 0 }}
                    transition={{ duration: 0.8, ease: EASE }}
                    className="absolute flex items-center gap-1 rounded-md border bg-background px-1.5 py-0.5 font-mono text-[10px] text-foreground shadow-md"
                  >
                    <ImageIcon className="size-3 text-primary" /> cover.png
                  </motion.span>
                )}
              </>
            ) : (
              <>
                <span>Uploading cover.png…</span>
                <span className="h-1 w-2/3 overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full bg-primary transition-[width] duration-75"
                    style={{ width: `${progress(t, 800, 2100) * 100}%` }}
                  />
                </span>
              </>
            )}
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className={cn(
              "relative h-full rounded-lg",
              selected &&
                "ring-2 ring-primary ring-offset-2 ring-offset-background",
            )}
            style={{ width: `${width}%` }}
          >
            <div className="absolute inset-0 overflow-hidden rounded-lg border bg-[#cfe6ff] dark:bg-[#1b3354]">
              <svg
                viewBox="0 0 160 76"
                preserveAspectRatio="xMidYMid slice"
                className="absolute inset-0 h-full w-full"
                aria-hidden
              >
                <rect width="160" height="76" className="fill-[#cfe6ff] dark:fill-[#1b3354]" />
                <circle cx="128" cy="18" r="8" fill="#f0b429" />
                <path
                  d="M0 76 L0 42 L28 22 L52 40 L78 16 L112 44 L136 28 L160 40 L160 76 Z"
                  fill="#7dcea0"
                />
                <path
                  d="M0 76 L0 54 L36 34 L64 52 L96 30 L128 54 L160 42 L160 76 Z"
                  fill="#2f9d62"
                />
              </svg>
            </div>
            {selected && (
              <>
                <span className="absolute top-1/2 -left-1 h-6 w-1.5 -translate-y-1/2 rounded-full border bg-background shadow" />
                <span className="absolute top-1/2 -right-1 h-6 w-1.5 -translate-y-1/2 rounded-full border border-primary bg-background shadow" />
                <Popover className="top-1.5 left-1/2 flex -translate-x-1/2 items-center gap-0.5 p-0.5">
                  {[AlignLeft, AlignCenter, AlignRight].map((Icon, index) => (
                    <span
                      key={index}
                      className={cn(
                        "rounded-md p-1 text-muted-foreground",
                        index === 1 && t > 2700 && "bg-accent text-foreground",
                      )}
                    >
                      <Icon className="size-3" />
                    </span>
                  ))}
                  <span className="mx-0.5 h-3.5 w-px bg-border" />
                  <span className="rounded-md p-1 text-muted-foreground">
                    <Captions className="size-3" />
                  </span>
                  <span className="rounded-md p-1 text-muted-foreground">
                    <RefreshCw className="size-3" />
                  </span>
                </Popover>
                <span className="absolute right-2 bottom-1.5 rounded bg-foreground px-1 py-px font-mono text-[9px] text-background">
                  {Math.round(width)}%
                </span>
              </>
            )}
          </motion.div>
        )}
      </div>

      {/* Table block with the row handle menu */}
      <div className="relative shrink-0 pl-3">
        <div className="rounded-lg border text-[11px]">
          <TableRow cells={["Task", "Status"]} header />
          <TableRow cells={["Upload cover", "Done"]} tones={["", "text-emerald-600 dark:text-emerald-400"]} />
          <TableRow
            cells={["Write copy", "Draft"]}
            tones={["", "text-amber-600 dark:text-amber-400"]}
            highlight={rowHandle}
            handle={rowHandle}
            handleActive={rowMenu}
          />
          {inserted && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              transition={{ duration: 0.3, ease: EASE }}
              className="overflow-hidden rounded-b-[7px]"
            >
              <div className="grid grid-cols-2 border-t bg-primary/5">
                <span className="border-r px-2.5 py-1 ring-2 ring-primary ring-inset">
                  {newCell}
                  <LocalCaret />
                </span>
                <span className="px-2.5 py-1" />
              </div>
            </motion.div>
          )}
        </div>

        {rowMenu && (
          <Popover className="bottom-1 left-7 w-36">
            <MenuRow icon={ArrowUpToLine} label="Insert above" />
            <MenuRow
              icon={ArrowDownToLine}
              label="Insert below"
              active={t > 5100 && !insertPressed}
              pressed={insertPressed}
            />
            <MenuRow icon={CopyPlus} label="Duplicate" />
            <div className="my-0.5 h-px bg-border" />
            <MenuRow icon={Trash2} label="Delete row" danger />
          </Popover>
        )}
      </div>
    </DemoWindow>
  );
}

function TableRow({
  cells,
  header,
  highlight,
  handle,
  handleActive,
  tones,
}: {
  cells: string[];
  header?: boolean;
  highlight?: boolean;
  handle?: boolean;
  handleActive?: boolean;
  tones?: string[];
}) {
  return (
    <div
      className={cn(
        "relative grid grid-cols-2 transition-colors",
        !header && "border-t",
        header && "rounded-t-[7px] bg-muted font-medium",
        highlight && "bg-primary/5",
      )}
    >
      {cells.map((cell, index) => (
        <span
          key={cell}
          className={cn(
            "px-2.5 py-1",
            index === 0 && "border-r",
            !header && !tones?.[index] && "text-muted-foreground",
            tones?.[index],
          )}
        >
          {cell}
        </span>
      ))}
      {handle && (
        <motion.span
          initial={{ opacity: 0, x: 4 }}
          animate={{ opacity: 1, x: 0 }}
          className={cn(
            "absolute top-1/2 -left-3 flex h-5 -translate-y-1/2 items-center rounded-sm border bg-background text-muted-foreground shadow-sm",
            handleActive && "border-primary text-primary",
          )}
        >
          <GripVertical className="size-3" />
        </motion.span>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* HTML and Markdown export                                                  */
/* ------------------------------------------------------------------------ */

const EXPORTS = {
  md: {
    file: "launch-notes.md",
    lines: [
      { text: "# Launch notes", block: 0 },
      { text: "", block: -1 },
      { text: "- Ship the **beta**", block: 1 },
      { text: "", block: -1 },
      { text: "Thanks, team.", block: 2 },
    ],
  },
  html: {
    file: "launch-notes.html",
    lines: [
      { text: "<h1>Launch notes</h1>", block: 0 },
      { text: "<ul>", block: 1 },
      { text: "  <li>Ship the <strong>beta</strong></li>", block: 1 },
      { text: "</ul>", block: 1 },
      { text: "<p>Thanks, team.</p>", block: 2 },
    ],
  },
};

/** Paints Markdown markers and HTML tags in the primary colour. */
function highlight(line: string) {
  return line
    .split(/(<[^>]+>|\*\*|^#+ |^- )/)
    .filter(Boolean)
    .map((part, index) =>
      /^(<[^>]+>|\*\*|#+ |- )$/.test(part) ? (
        <span
          key={index}
          className={part.startsWith("<") ? "text-sky-600 dark:text-sky-400" : "text-violet-600 dark:text-violet-400"}
        >
          {part}
        </span>
      ) : (
        <span key={index}>{part}</span>
      ),
    );
}

export function ExportDemo() {
  const t = useDemoClock(10000, 7000);

  // Two passes: File → Export → Markdown, then File → Export → HTML.
  const second = t >= 4200;
  const local = t - (second ? 4200 : 0);
  const format = second ? "html" : "md";
  const menuOpen = local >= 300 && local < 1300;
  const menuActive = local > 700;
  const menuPressed = local > 1050;
  const out = EXPORTS[format];
  const shownLines =
    local < 1400
      ? second
        ? out.lines.length
        : 0
      : Math.floor((local - 1400) / 300) + 1;
  const visible = second && local < 1400 ? EXPORTS.md : out;
  const visibleCount =
    second && local < 1400
      ? EXPORTS.md.lines.length
      : Math.min(out.lines.length, shownLines);
  const writing = local >= 1400 && shownLines <= out.lines.length;
  const activeBlock = writing
    ? out.lines[Math.max(0, shownLines - 1)]?.block
    : -1;
  const copied = t > 7600 && t < 9200;

  const doc = [
    <span key="h" className="text-[13px] font-semibold tracking-tight">
      Launch notes
    </span>,
    <span key="b" className="flex items-center gap-2">
      <span className="size-1 rounded-full bg-foreground" />
      <span>
        Ship the <strong className="font-semibold">beta</strong>
      </span>
    </span>,
    <span key="p">Thanks, team.</span>,
  ];

  return (
    <DemoWindow
      title="Launch notes"
      actions={
        <Chip active={menuOpen}>
          File <ChevronDown className="size-2.5" />
        </Chip>
      }
      className="flex flex-col gap-2 p-3 text-[11.5px]"
    >
      {/* Document */}
      <div className="shrink-0 space-y-0.5">
        {doc.map((block, index) => (
          <div
            key={index}
            className={cn(
              "rounded-md px-1.5 py-0.5 transition-colors duration-200",
              activeBlock === index && "bg-primary/10 ring-1 ring-primary/30",
            )}
          >
            {block}
          </div>
        ))}
      </div>

      {menuOpen && (
        <Popover className="top-1 right-3 w-40">
          <MenuRow icon={Upload} label="Import…" />
          <div className="my-0.5 h-px bg-border" />
          <div className="px-2 pt-0.5 pb-0.5 text-[10px] font-medium text-muted-foreground">
            Export
          </div>
          {[
            { id: "html", icon: Code2, label: "HTML" },
            { id: "md", icon: FileText, label: "Markdown (.md)" },
            { id: "docx", icon: FileType2, label: "Word (.docx)" },
            { id: "pdf", icon: FileDown, label: "PDF" },
          ].map((item) => (
            <MenuRow
              key={item.id}
              icon={item.icon}
              label={item.label}
              active={menuActive && !menuPressed && item.id === format}
              pressed={menuPressed && item.id === format}
            />
          ))}
        </Popover>
      )}

      {/* Output */}
      <div className="min-h-0 flex-1 overflow-hidden rounded-lg border bg-muted/40">
        <div className="flex items-center justify-between border-b px-2.5 py-1 text-[10px] text-muted-foreground">
          <span className="flex items-center gap-1.5 font-mono">
            {visible === EXPORTS.html ? (
              <Code2 className="size-3" />
            ) : (
              <FileText className="size-3" />
            )}
            {visibleCount > 0 ? visible.file : "output"}
          </span>
          <span className="flex items-center gap-1">
            {copied ? (
              <>
                <Check className="size-3 text-emerald-500" /> Copied
              </>
            ) : (
              <>
                <Copy className="size-3" /> Copy
              </>
            )}
          </span>
        </div>
        <div className="px-2.5 py-1.5 font-mono text-[10px] leading-[1.5] whitespace-pre text-foreground/80">
          {visibleCount === 0 ? (
            <span className="text-muted-foreground/70">
              File → Export to see the output
            </span>
          ) : (
            visible.lines.slice(0, visibleCount).map((line, index) => (
              <motion.div
                key={`${visible.file}-${index}`}
                initial={{ opacity: 0, x: -4 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden text-ellipsis"
              >
                {line.text ? highlight(line.text) : " "}
              </motion.div>
            ))
          )}
        </div>
      </div>
    </DemoWindow>
  );
}
