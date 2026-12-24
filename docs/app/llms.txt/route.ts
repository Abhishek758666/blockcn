import { siteUrl } from '@/lib/shared';
import { docsLlms } from '@/lib/source';

export const revalidate = false;

export async function GET() {
  // Keep the sidebar order and make each Markdown link usable from either host.
  const guides = (await docsLlms.index())
    .replace(/^# .+\n/, '')
    .replace(/^- \*\*(.+)\*\*$/gm, '## $1\n')
    .replace(/\]\((\/docs(?:\/[\w/-]+)?)\)/g, (_, path) => `](${siteUrl}${path}.md)`)
    .trim();

  return new Response(`# Blockcn

> Blockcn is a React block editor built on Tiptap. Install it through the shadcn registry to copy the source into your project.

Use the guides below for individual tasks or read the [full documentation](${siteUrl}/llms-full.txt). When updating an existing editor, preserve local changes to the copied files.

${guides}
`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
