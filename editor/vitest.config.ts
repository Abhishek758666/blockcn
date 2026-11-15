import path from 'node:path'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

const reactThrow = path.resolve(import.meta.dirname, './src/editor-core/reactThrow.ts')

/** React imported by editor-core or editor-vanilla fails the load. Add-ons may still import it. */
function rejectReactInCore(): Plugin {
  const forbidden = new Set(['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime', '@tiptap/react', 'lucide-react'])
  return {
    name: 'reject-react-in-core',
    enforce: 'pre',
    resolveId(id, importer) {
      if (!importer || !forbidden.has(id)) return null
      const fromCore = importer.includes(`${path.sep}src${path.sep}editor-core${path.sep}`)
        || importer.includes(`${path.sep}src${path.sep}editor-vanilla${path.sep}`)
      return fromCore ? reactThrow : null
    },
  }
}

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
        plugins: [rejectReactInCore()],
        test: {
          name: 'core',
          environment: 'jsdom',
          include: ['src/editor-core/**/*.test.ts', 'src/editor-vanilla/**/*.test.ts'],
          exclude: ['src/editor-core/keystrokeBench.test.ts'],
          pool: 'forks',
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
