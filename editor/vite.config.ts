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
  },
  define: {
    "process.env.IS_PREACT": JSON.stringify("false"),
  },
  server: {
    proxy: {
      // Ask AI (ai-menu registry item) hits this relative path by default.
      // Run `pnpm dev` in ../landing alongside this dev server to exercise
      // it end-to-end locally; point AskAIPanel's `endpoint` prop elsewhere
      // for any other backend.
      '/api': 'http://localhost:3000',
    },
  },
})
