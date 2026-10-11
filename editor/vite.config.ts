import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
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
