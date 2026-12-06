import { createMDX } from 'fumadocs-mdx/next';

const withMDX = createMDX();

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  // PostHog ingest paths end in a slash (/ingest/e/). Without this, Next answers
  // them with a 308 before the proxy forwards them.
  skipTrailingSlashRedirect: true,
};

export default withMDX(config);
