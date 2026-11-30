import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { BookOpen, Rocket } from 'lucide-react';
import { appName, gitConfig } from './shared';

function Logo() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
      <rect x="2" y="2" width="9" height="9" rx="2.5" fill="currentColor" className="text-fd-primary" />
      <rect x="13" y="2" width="9" height="9" rx="2.5" fill="currentColor" className="text-fd-primary" opacity="0.55" />
      <rect x="2" y="13" width="20" height="9" rx="2.5" fill="currentColor" className="text-fd-primary" opacity="0.3" />
    </svg>
  );
}

export function baseOptions(): BaseLayoutProps {
  return {
    nav: {
      title: (
        <>
          <Logo />
          <span className="font-semibold tracking-tight">{appName}</span>
        </>
      ),
      // Docs live on their own host; the logo should open the docs index, not a marketing home.
      url: '/docs',
    },
    githubUrl: `https://github.com/${gitConfig.user}/${gitConfig.repo}`,
  };
}
