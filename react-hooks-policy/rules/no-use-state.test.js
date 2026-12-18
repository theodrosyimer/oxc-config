import { RuleTester } from 'oxlint/plugins-dev'
import { describe, it } from 'vitest'

import { USE_STATE_MESSAGE } from '../policy.js'
import rule from './no-use-state.js'

RuleTester.describe = describe
RuleTester.it = it

const ruleTester = new RuleTester({ languageOptions: { parserOptions: { lang: 'tsx' } } })

const error = { message: USE_STATE_MESSAGE }

ruleTester.run('no-use-state', rule, {
  valid: [
    'import { useReducer, useRef } from "react";',
    'import { useState } from "./use-state";',
    'const value = store.useState();',
  ],
  invalid: [
    { code: 'import { useState } from "react";', errors: [error] },
    { code: 'import { useState as useLocalState } from "react";', errors: [error] },
    { code: 'import React from "react";\nconst [count] = React.useState(0);', errors: [error] },
    {
      code: 'import * as Hooks from "react";\nconst [count] = Hooks.useState(0);',
      errors: [error],
    },
    { code: 'export { useState as useLocalState } from "react";', errors: [error] },
    { code: 'import React from "react";\nconst { useState, useRef } = React;', errors: [error] },
  ],
})
