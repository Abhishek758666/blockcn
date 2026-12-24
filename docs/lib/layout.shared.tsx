import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { appName, gitConfig } from './shared';

function Logo() {
  return (
    <svg viewBox="0 0 256 256" className="size-6" aria-hidden="true">
      <path fill="currentColor" className="text-fd-primary" fillRule="evenodd" d="M28 16H148a64 64 0 0 1 49 105A66 66 0 0 1 154 240H28L82 186H154a14 14 0 0 0 0-28H28V16ZM82 70V104H140a17 17 0 0 0 0-34Z" />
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
