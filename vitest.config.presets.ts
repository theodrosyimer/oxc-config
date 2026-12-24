import { defineConfig } from 'vitest/config'

// The presets' and the lint rules' own tests, in JavaScript beside the files they test, outside the
// `src/` that test-config's configs read. The CI runs them through `check:own`.
export default defineConfig({
  test: {
    include: [
      '*.test.js',
      'react-native/**/*.test.js',
      'react-hooks-policy/**/*.test.js',
      'never-use/**/*.test.js',
      'zod-policy/**/*.test.js',
    ],
    environment: 'node',
  },
})
