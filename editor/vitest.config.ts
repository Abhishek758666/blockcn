import path from 'node:path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  test: {
    setupFiles: ['src/test/setup.ts'],
    // vmThreads isolates each file in a VM, which cannot require() the ESM
    // @exodus/bytes build jsdom pulls in. Node itself can. Integration tests
    // construct JSDOM, so they run in forks; the unit suite stays on vmThreads.
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          environment: 'jsdom',
          include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
          pool: 'vmThreads',
          // Axe on the demo and the edit property test take about 3s alone and
          // sit just over the 5s default when the suite runs in parallel.
          testTimeout: 15_000,
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          environment: 'node',
          include: ['integration/**/*.test.ts'],
          pool: 'forks',
        },
      },
    ],
  },
})
