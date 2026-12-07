import { source } from '@/lib/source';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { baseOptions } from '@/lib/layout.shared';

export default function Layout({ children }: LayoutProps<'/docs'>) {
  return (
    <DocsLayout tree={source.getPageTree()} {...baseOptions()}>
      <div className="not-prose mb-6 rounded-lg border border-fd-border bg-fd-card px-4 py-3 text-sm">
        <span className="font-medium">Coming soon.</span> The editor is still in development, so it cannot be installed yet.
      </div>
      {children}
    </DocsLayout>
  );
}
