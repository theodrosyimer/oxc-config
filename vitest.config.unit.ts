import { createNodeProject } from '@thyi/test-config'

export default createNodeProject({
  name: 'oxc-config-unit',
  root: import.meta.dirname,
  include: ['src/**/*.test.ts'],
  exclude: ['src/**/*.archunit.test.ts', 'src/**/*.integration.test.ts', 'src/**/*.e2e.test.ts'],
})
