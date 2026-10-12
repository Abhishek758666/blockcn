import { StackLogo } from "@/components/Blocks/stack-logos";
import Text from "../ui/text";

// The libraries blockcn's editor is actually built on.
const stack = [
  "Tiptap",
  "ProseMirror",
  "shadcn/ui",
  "React",
  "Yjs",
  "Hocuspocus",
];

export function LogoSection() {
  return (
    <section className="border-x border-b px-6">
      <div className="border border-b-0">
        <Text variant="base" className="px-6 py-10 text-center">
          Built on tools you already trust
        </Text>
        <div className="grid grid-cols-2 gap-px border-t bg-border sm:grid-cols-3">
          {stack.map((name) => (
            <div
              key={name}
              className="flex min-h-28 items-center justify-center gap-2.5 bg-background px-4 text-foreground"
            >
              <StackLogo name={name} />
              <span className="text-center text-2xl font-semibold tracking-tight whitespace-nowrap">
                {name}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
