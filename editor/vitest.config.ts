import path from 'node:path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  test: {
    environment: 'jsdom',
    // integration/: multi-client collaboration tests against the real example server (../server).
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'integration/**/*.test.ts'],
    setupFiles: ['src/test/setup.ts'],
    // One jsdom per worker, still isolated per file (each file gets its own VM context).
    pool: 'vmThreads',
  },
})
