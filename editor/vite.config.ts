import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { visualizer } from 'rollup-plugin-visualizer'

// https://vite.dev/config/
// `pnpm analyze` (ANALYZE=1) writes a bundle treemap to dist/stats.html.
const analyze = process.env.ANALYZE === '1'

export default defineConfig({
  // The playground reads the same PostHog variables as the Next apps.
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  plugins: [
    react(),
    tailwindcss(),
    analyze && visualizer({ filename: 'dist/stats.html', gzipSize: true, template: 'treemap' }),
    analyze && visualizer({ filename: 'dist/stats.json', gzipSize: true, template: 'raw-data' }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
    // `./primitives` is primitives.radix.tsx: this repo's components/ui is Radix.
    // The Base UI build swaps in the `.base` files (scripts/build-registry.mjs).
    extensions: ['.radix.tsx', '.radix.ts', '.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json'],
    // Several React versions live in the pnpm store; force one copy so
    // pre-bundled deps (e.g. Excalidraw) don't inline their own.
    // Mermaid (pulled in by Excalidraw) dynamically imports katex 0.16.47
    // while the math add-on imports katex 0.19.0. Dedupe both onto the
    // app's copy so the production build emits one KaTeX chunk.
    dedupe: ['react', 'react-dom', 'katex'],
  },
  define: {
    "process.env.IS_PREACT": JSON.stringify("false"),
  },
  server: {
    proxy: {
      // Ask AI posts to /api/ai by default. In dev that goes to the example
      // server (`pnpm dev` in ../server). Set VITE_AI_URL to call another
      // backend directly instead.
      '/api': 'http://localhost:8001',
      // Same path production rewrites in vercel.json. Longer prefixes are listed
      // first because Vite uses the first matching prefix.
      '/ingest/static': {
        target: 'https://us-assets.i.posthog.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/ingest/, ''),
      },
      '/ingest/array': {
        target: 'https://us-assets.i.posthog.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/ingest/, ''),
      },
      '/ingest': {
        target: 'https://us.i.posthog.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/ingest/, ''),
      },
    },
  },
})
