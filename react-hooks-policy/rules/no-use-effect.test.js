import { RuleTester } from 'oxlint/plugins-dev'
import { describe, it } from 'vitest'

import { EFFECT_POLICY } from '../policy.js'
import rule from './no-use-effect.js'

RuleTester.describe = describe
RuleTester.it = it

const ruleTester = new RuleTester({ languageOptions: { parserOptions: { lang: 'tsx' } } })

const outside = (name) => ({
  message: `\`${name}\` runs an Effect, and an Effect is allowed only in a use-<name>.effect.ts hook, for a legitimate case. ${EFFECT_POLICY}`,
})

const wrapper = (name) => ({
  message: `\`${name}\` wraps an Effect: a lifecycle wrapper hides it from the dependency lint. Write useEffect directly in a use-<name>.effect.ts hook, for a legitimate case. ${EFFECT_POLICY}`,
})

const second = {
  message:
    'A use-<name>.effect.ts hook holds one Effect, since each Effect is one synchronization process. Fix: move this Effect into a hook file of its own.',
}

const insertion = {
  message: `\`useInsertionEffect\` is for CSS-in-JS library authors, never application code. ${EFFECT_POLICY}`,
}

ruleTester.run('no-use-effect', rule, {
  valid: [
    {
      code: 'import { useEffect, useLayoutEffect } from "react";',
      filename: 'src/hooks/use-online-status.effect.ts',
    },
    {
      code: 'import { useEffect } from "react";',
      filename: 'src/hooks/use-back-handler.effect.native.ts',
    },
    {
      code: 'import React from "react";\nReact.useEffect(() => {}, []);',
      filename: 'src/hooks/use-online-status.effect.ts',
    },
    {
      code: 'import { useFocusEffect } from "@react-navigation/native";',
      filename: 'src/hooks/use-profile-updates.effect.ts',
    },
    {
      code: [
        'import React, { useEffect } from "react";',
        'useEffect(() => subscribe(), []);',
        'store.useEffect();',
        'React[name]();',
      ].join('\n'),
      filename: 'src/hooks/use-online-status.effect.ts',
    },
    'import { useDebouncedCallback } from "use-debounce";\nimport { useEffectEvent } from "react";',
  ],
  invalid: [
    {
      code: 'import { useEffect } from "react";',
      filename: 'screen.tsx',
      errors: [outside('useEffect')],
    },
    {
      code: 'import { useLayoutEffect } from "react";',
      filename: 'tooltip.tsx',
      errors: [outside('useLayoutEffect')],
    },
    {
      code: 'import { useEffect } from "react";',
      filename: 'src/hooks/online-status.effect.ts',
      errors: [outside('useEffect')],
    },
    {
      code: 'import { useInsertionEffect } from "react";',
      filename: 'src/hooks/use-theme-styles.effect.ts',
      errors: [insertion],
    },
    {
      code: 'import * as Hooks from "react";\nHooks.useEffect(() => {}, []);',
      filename: 'screen.tsx',
      errors: [outside('useEffect')],
    },
    {
      code: 'export { useEffect as useSync } from "react";',
      filename: 'src/hooks/use-online-status.effect.ts',
      errors: [outside('useEffect')],
    },
    {
      code: 'import { useFocusEffect } from "expo-router";',
      filename: 'profile.screen.tsx',
      errors: [outside('useFocusEffect')],
    },
    {
      code: 'import { useMount, useUpdateEffect, useUnmount, useEffectOnce } from "react-use";\nimport { useIsomorphicLayoutEffect } from "usehooks-ts";',
      filename: 'src/hooks/use-online-status.effect.ts',
      errors: [
        wrapper('useMount'),
        wrapper('useUpdateEffect'),
        wrapper('useUnmount'),
        wrapper('useEffectOnce'),
        wrapper('useIsomorphicLayoutEffect'),
      ],
    },
    {
      code: [
        'import { useEffect as useSync, useLayoutEffect } from "react";',
        'export const useWindowScroll = (onScroll) => {',
        '  useSync(() => subscribe(onScroll), [onScroll]);',
        '  useLayoutEffect(() => measure(), []);',
        '};',
      ].join('\n'),
      filename: 'src/hooks/use-window-scroll.effect.ts',
      errors: [second],
    },
    {
      code: [
        'import React from "react";',
        'import { useFocusEffect } from "expo-router";',
        'React.useEffect(() => subscribe(), []);',
        'useFocusEffect(onFocus);',
      ].join('\n'),
      filename: 'src/hooks/use-profile-updates.effect.ts',
      errors: [second],
    },
    {
      code: 'import React from "react";\nconst { useEffect, useInsertionEffect, useRef } = React;',
      filename: 'screen.tsx',
      errors: [outside('useEffect'), insertion],
    },
  ],
})
