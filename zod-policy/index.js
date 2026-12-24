/**
 * How the owner's projects write Zod schemas, for Oxlint, loaded as a JS plugin under the name
 * `zod-policy` by the base preset, so every preset enforces it:
 * - `loose-object`: a loose object is refused in a file that uses none of the keys it keeps.
 *
 * Written with Oxlint's `createOnce` API; `eslintCompatPlugin` adds the ESLint `create` method to
 * each rule, so the plugin also runs in ESLint.
 */
import { eslintCompatPlugin } from '@oxlint/plugins'

import looseObject from './rules/loose-object.js'

export default eslintCompatPlugin({
  meta: { name: 'zod-policy' },
  rules: { 'loose-object': looseObject },
})
