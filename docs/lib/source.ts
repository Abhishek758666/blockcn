import { createElement, type ComponentType, type ReactNode, type SVGProps } from 'react';
import { llms, loader } from 'fumadocs-core/source';
import { registryUrl } from '../../scripts/registry-host.mjs';
import { docsRoute } from './shared';
import { defineDocs } from 'fumadocs-mdx/macro';
import { metaSchema, pageSchema } from 'fumadocs-core/source/schema';
import * as icons from '../../editor/src/components/editor/icons';

const docs = defineDocs({
  dir: 'content/docs',
  docs: {
    schema: pageSchema,
    postprocess: {
      includeProcessedMarkdown: true,
    },
  },
  meta: {
    schema: metaSchema,
  },
});

type IconComponent = ComponentType<SVGProps<SVGSVGElement> & { size?: number | string }>;

/** Same page-tree shape as fumadocs' lucide plugin, resolved from the inlined icon module. */
function iconPlugin() {
  const lookup = icons as unknown as Record<string, IconComponent | undefined>;
  function resolveIcon(name: string | undefined): ReactNode {
    if (!name) return;
    const Icon = lookup[name];
    if (!Icon) {
      console.warn(`[icons] Unknown icon: ${name}`);
      return;
    }
    // The sidebar renders this beside the title inside one link, so the element needs a key.
    return createElement(Icon, { key: name });
  }
  function replaceIcon<T extends { icon?: ReactNode }>(node: T): T {
    if (node.icon === undefined || typeof node.icon === 'string') node.icon = resolveIcon(node.icon);
    return node;
  }
  return {
    name: 'blockcn:icon',
    transformPageTree: {
      file: replaceIcon,
      folder: replaceIcon,
      separator: replaceIcon,
    },
  };
}

// See https://fumadocs.dev/docs/headless/source-api for more info
export const source = loader({
  baseUrl: docsRoute,
  source: docs.toFumadocsSource(),
  plugins: [iconPlugin()],
});

// Interactive MDX controls are absent from the Markdown and copy-page views.
function starterMarkdown() {
  return `For a Base UI project, run \`npx shadcn@latest add ${registryUrl()}/base/editor.json\`. Replace /base/ with /radix/ or /aria/ for those libraries.

\`\`\`tsx
import { BlockEditor } from "@/components/block-editor";

export default function Page() {
  return <BlockEditor />;
}
\`\`\`

Run \`npm run dev\` and type / in the editor. Edit src/components/block-editor-body.tsx to configure extensions.`;
}

export const docsLlms = llms(source, {
  renderPage: async (page) => `# ${page.data.title} (${page.url})

${page.url === docsRoute ? starterMarkdown() : ''}

${await page.data.getText('processed')}`,
});
