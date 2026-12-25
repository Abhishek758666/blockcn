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

## Start here

- [Blockcn skill](${siteUrl}/skills/blockcn/SKILL.md) for installation, add-on setup and updates.
- [Coding agent guide](${siteUrl}/docs/agents.md) for a project-specific prompt.
- [Full documentation](${siteUrl}/llms-full.txt) for offline reference.

Use the editor registry item for a ready-to-render starter. The all item supplies the editor shell and every React add-on. Register the requested features in the editor body and preserve existing customizations.

${guides}
`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
