"use client";

import Text from "../ui/text";
import { Check } from "lucide-react";
import { motion } from "motion/react";

const rows = [
  {
    typical: "npm install, lives in node_modules",
    blockcn: "shadcn add, lives in src/",
  },
  {
    typical: "Wait for a PR or a release to change behavior",
    blockcn: "Open the block file and edit it directly",
  },
  {
    typical: "Theming via a JS prop or config object",
    blockcn: "Theming via the CSS variables your shadcn theme already has",
  },
  {
    typical: "Paid tiers for AI and collaboration",
    blockcn: "Bring your own AI backend and self-host collaboration",
  },
  {
    typical: "Breaking changes on every major version",
    blockcn: "No version to upgrade — it's your code now",
  },
];

export function OwnTheCodeSection() {
  return (
    <div id="own-the-code" className="border-x border-b px-6 scroll-mt-24">
      <div className="border-x relative px-4 py-12">

      <div
              className="w-10 h-full absolute top-0 left-0 scroll-mt-24 border-r bg-[repeating-linear-gradient(45deg,transparent,transparent_6px,var(--border)_6px,var(--border)_7px)]"

        />
          <div
              className="w-10 h-full absolute top-0 right-0 scroll-mt-24 border-l bg-[repeating-linear-gradient(45deg,transparent,transparent_6px,var(--border)_6px,var(--border)_7px)]"

        />
        
        <motion.div
          className="text-center mb-12"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <Text variant="heading2" className="mx-auto">
            Not an SDK. Code you own.
          </Text>
          <Text variant="base">
            Most editor SDKs hand you a black box and a prop table. blockcn
            hands you the actual Tiptap schema, the drag-and-drop logic, and the
            shadcn chrome — in your repo, under your version control, from the
            first install.
          </Text>
        </motion.div>

        <motion.div
          className="overflow-hidden rounded-xl border"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="grid grid-cols-2 border-b bg-muted/40 text-sm font-medium">
            <div className="px-5 py-3 text-muted-foreground">
              Typical editor SDK
            </div>
            <div className="px-5 py-3 text-primary">blockcn</div>
          </div>
          {rows.map((row, index) => (
            <div
              key={row.typical}
              className={
                index !== 0 ? "grid grid-cols-2 border-t" : "grid grid-cols-2"
              }
            >
              <div className="px-5 py-4 text-sm text-muted-foreground">
                {row.typical}
              </div>
              <div className="flex items-start gap-2 border-l px-5 py-4 text-sm">
                <Check
                  className="mt-0.5 size-3.5 shrink-0 text-primary"
                  strokeWidth={2.5}
                />
                <span>{row.blockcn}</span>
              </div>
            </div>
          ))}
        </motion.div>
      </div>
    </div>
  );
}
