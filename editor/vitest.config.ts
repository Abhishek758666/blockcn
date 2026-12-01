import path from 'node:path'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

const reactThrow = path.resolve(import.meta.dirname, './src/editor-core/reactThrow.ts')
const editorEntry = path.resolve(import.meta.dirname, './src/index.ts')

/** Bare imports in the add-on template resolve from the editor, where the packages are installed. */
function resolveTemplateDeps(): Plugin {
  const fromTemplate = `${path.sep}templates${path.sep}addon${path.sep}`
  return {
    name: 'resolve-template-deps',
    enforce: 'pre',
    async resolveId(id, importer) {
      if (!importer || !importer.includes(fromTemplate)) return null
      if (id.startsWith('.') || id.startsWith('\0') || id.startsWith('@/')) return null
      const resolved = await this.resolve(id, editorEntry, { skipSelf: true })
      return resolved ?? null
    },
  }
}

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
  plugins: [resolveTemplateDeps()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
    // `./primitives` is primitives.radix.tsx: this repo's components/ui is Radix.
    // The Base UI build swaps in the `.base` files (scripts/build-registry.mjs).
    extensions: ['.radix.tsx', '.radix.ts', '.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json'],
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
          include: ['src/**/*.test.ts', 'src/**/*.test.tsx', '../templates/addon/**/*.test.ts', '../templates/addon/**/*.test.tsx'],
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
