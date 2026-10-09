import { Marquee } from "@/components/ui/marquee";

// The libraries blockcn's editor is actually built on.
const stack = [
  "Tiptap",
  "ProseMirror",
  "shadcn/ui",
  "Radix UI",
  "Tailwind CSS",
  "React",
  "TypeScript",
  "Yjs",
  "Hocuspocus",
  "Excalidraw",
];

export function LogoCarousel() {
  return (
    <section className="border-x border-b px-6">
      <div className="container mx-auto border-x px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center">
          <p className="font-medium uppercase mb-8">
            Built on tools you already trust
          </p>

          <div className="relative overflow-hidden">
            <div className="absolute left-0 top-0 bottom-0 w-20 bg-linear-to-r from-background to-transparent z-10 pointer-events-none" />
            <div className="absolute right-0 top-0 bottom-0 w-20 bg-linear-to-l from-background to-transparent z-10 pointer-events-none" />

            <Marquee pauseOnHover className="[--duration:30s] [--gap:3rem]">
              {stack.map((name) => (
                <span
                  key={name}
                  className="flex h-16 items-center text-lg font-semibold whitespace-nowrap text-foreground opacity-60 transition-opacity duration-300 hover:opacity-100"
                >
                  {name}
                </span>
              ))}
            </Marquee>
          </div>
        </div>
      </div>
    </section>
  );
}
