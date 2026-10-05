const STACK = ["Tiptap", "ProseMirror", "shadcn/ui", "Base UI", "Tailwind CSS", "Excalidraw"];

export function TechStrip() {
  const row = [...STACK, ...STACK];

  return (
    <section className="border-t border-border py-12">
      <p className="mb-6 text-center font-mono text-xs uppercase tracking-widest text-muted-foreground">
        Built on tools you already trust
      </p>
      <div className="relative overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
        <div className="animate-marquee flex w-max items-center gap-12 hover:[animation-play-state:paused]">
          {row.map((name, i) => (
            <span
              key={`${name}-${i}`}
              className="font-heading shrink-0 text-xl italic text-muted-foreground/70"
            >
              {name}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
