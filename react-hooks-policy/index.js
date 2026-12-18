/**
 * The React hooks policy for Oxlint, loaded as a JS plugin under the name `react-hooks-policy` by
 * both React presets:
 * - `no-use-state`: `useState` is replaced by `useReducer`, or the tool the state calls for;
 * - `no-use-effect`: an Effect only synchronizes with an external system, from a
 *   `use-<name>.effect.ts` hook holding one Effect.
 * Each message lists every replacement and every legitimate case, from `policy.js`, which is the
 * page `docs/rules/react-hooks-policy.md` cell for cell.
 *
 * Written with Oxlint's `createOnce` API; `eslintCompatPlugin` adds the ESLint `create` method to
 * each rule, so the plugin also runs in ESLint.
 */
import { eslintCompatPlugin } from '@oxlint/plugins'

import noUseEffect from './rules/no-use-effect.js'
import noUseState from './rules/no-use-state.js'

export default eslintCompatPlugin({
  meta: { name: 'react-hooks-policy' },
  rules: { 'no-use-effect': noUseEffect, 'no-use-state': noUseState },
})
