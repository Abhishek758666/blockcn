/** Gzip sizes of JS chunks named `katex-*.js` in a Vite build log. */
export function katexJsGzipSizes(viteLog) {
  const sizes = [];
  const pattern = /katex-[A-Za-z0-9_-]+\.js\s+[\d,.]+\s+kB\s+│\s+gzip:\s+([\d.]+)\s+kB/g;
  for (const match of viteLog.matchAll(pattern)) sizes.push(Number(match[1]));
  return sizes;
}
