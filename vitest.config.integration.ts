import { createIntegrationProject } from '@thyi/test-config'

export default createIntegrationProject({
  name: 'oxc-config-integration',
  root: import.meta.dirname,
  include: ['src/**/*.integration.test.ts'],
})
