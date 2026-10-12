import path from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { visualizer } from 'rollup-plugin-visualizer'

// https://vite.dev/config/
// `pnpm analyze` (ANALYZE=1) writes a bundle treemap to dist/stats.html.
const analyze = process.env.ANALYZE === '1'

/**
 * The math node views import KaTeX (~90 kB gzipped) up front. Give them a
 * stand-in that shows plain LaTeX and loads KaTeX on the first math node.
 * Registry installs without this plugin keep the static import, which works too.
 */
function lazyKatexForMath(): Plugin {
  const shim = path.resolve(import.meta.dirname, './src/lib/lazyKatex.ts')
  return {
    name: 'blockcn-lazy-katex',
    enforce: 'pre',
    resolveId(source, importer) {
      if (source === 'katex' && importer?.includes('@tiptap/extension-mathematics')) return shim
      return null
    },
  }
}
export default defineConfig({
  plugins: [
    lazyKatexForMath(),
    react(),
    tailwindcss(),
    analyze && visualizer({ filename: 'dist/stats.html', gzipSize: true, template: 'treemap' }),
    analyze && visualizer({ filename: 'dist/stats.json', gzipSize: true, template: 'raw-data' }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
    // Several React versions live in the pnpm store; force one copy so
    // pre-bundled deps (e.g. Excalidraw) don't inline their own.
    dedupe: ['react', 'react-dom'],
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
    },
  },
})
