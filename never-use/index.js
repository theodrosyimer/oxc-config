/**
 * The packages the owner never uses, for Oxlint, loaded as a JS plugin under the name `never-use`
 * by the base preset, so every preset refuses them:
 * - `no-banned-imports`: Jest, Axios, Prisma, Moment.js, date-fns and `@nestjs/cqrs`, each message
 *   naming the replacement (Vitest, native fetch, Drizzle ORM, Temporal, the slice's handler).
 *
 * Written with Oxlint's `createOnce` API; `eslintCompatPlugin` adds the ESLint `create` method to
 * each rule, so the plugin also runs in ESLint.
 */
import { eslintCompatPlugin } from '@oxlint/plugins'

import noBannedImports from './rules/no-banned-imports.js'

export default eslintCompatPlugin({
  meta: { name: 'never-use' },
  rules: { 'no-banned-imports': noBannedImports },
})
