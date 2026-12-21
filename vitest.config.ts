import { defineConfig } from 'vitest/config'

// Every resolver selects the source condition, so the command line's `#/*` imports reach `src/`:
// Vitest runs tests through the SSR resolver, which reads its own conditions.
const SOURCE_CONDITIONS = ['@repo/source', 'node', 'import', 'default']

export default defineConfig({
  resolve: { conditions: SOURCE_CONDITIONS },
  ssr: { resolve: { conditions: SOURCE_CONDITIONS } },
  test: {
    include: [
      '*.test.js',
      'react-native/**/*.test.js',
      'react-hooks-policy/**/*.test.js',
      'never-use/**/*.test.js',
      'src/**/*.test.ts',
    ],
    environment: 'node',
  },
})
