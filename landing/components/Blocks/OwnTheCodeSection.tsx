"use client";

import Text from "../ui/text";
import { Check } from "../../../editor/src/components/editor/icons";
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
    <section id="own-the-code" className="relative scroll-mt-24 border-x border-b px-6 py-16">
        
        <motion.div
          className="mb-12 text-center"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <Text variant="heading2" className="mx-auto">
            Own the Tiptap editor source in your repo
          </Text>
          <Text variant="base">
            Blockcn copies the Tiptap schema, drag-and-drop logic, and shadcn
            chrome into your repo, under your version control, from the first
            install.
          </Text>
        </motion.div>

        <motion.div
          className="overflow-hidden border-t"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="grid grid-cols-2 border-b bg-muted/40 text-sm font-medium">
            <div className="px-5 py-3 text-muted-foreground">
              Typical editor SDK
            </div>
            <div className="px-5 py-3 text-primary">Blockcn</div>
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
    </section>
  );
}
