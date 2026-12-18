/**
 * What `no-use-effect` refuses inside a `use-<name>.effect.ts` hook beyond a second Effect: the
 * hook holding state, and a function it receives called in an Effect's body, the two ways an
 * Effect writes a value computed from props or state back into state.
 */
import { RuleTester } from 'oxlint/plugins-dev'
import { describe, it } from 'vitest'

import { EFFECT_POLICY } from '../policy.js'
import rule from './no-use-effect.js'

RuleTester.describe = describe
RuleTester.it = it

const ruleTester = new RuleTester({ languageOptions: { parserOptions: { lang: 'tsx' } } })

const EFFECT_HOOK = 'src/hooks/use-full-name.effect.ts'

const holdsState = {
  message: `An effect hook holds no state: the component that calls it owns the reducer, and passes the callbacks the hook calls. Fix: move this useReducer to the calling component. ${EFFECT_POLICY}`,
}

const calledInBody = (name) => ({
  message: `\`${name}\` is a function the hook receives, called in the Effect's body: a value computed there goes back into the component's state. Fix: compute that value during render, or call ${name} only from a callback the Effect hands to the external system (a listener, an observer, a timer). ${EFFECT_POLICY}`,
})

const layoutHook = (...lines) => ['import { useLayoutEffect } from "react";', ...lines].join('\n')

const hook = (...lines) => ['import { useEffect } from "react";', ...lines].join('\n')

ruleTester.run('no-use-effect, in an effect hook', rule, {
  valid: [
    {
      code: [
        'import React from "react";',
        'export function usePanelHeight(panel, onMeasured) {',
        '  React.useLayoutEffect(() => {',
        '    onMeasured(panel.offsetHeight);',
        '  }, [panel, onMeasured]);',
        '}',
      ].join('\n'),
      filename: EFFECT_HOOK,
    },
    {
      code: layoutHook(
        'export function useTooltipHeight(tooltip, onMeasured) {',
        '  useLayoutEffect(() => {',
        '    onMeasured(tooltip.getBoundingClientRect().height);',
        '  }, [tooltip, onMeasured]);',
        '}',
      ),
      filename: EFFECT_HOOK,
    },
    {
      code: hook(
        'import { logVisit } from "./analytics";',
        'export function usePageVisit(url, numberOfItems) {',
        '  const onVisit = useEffectEvent((visitedUrl) => logVisit(visitedUrl, numberOfItems));',
        '  useEffect(() => {',
        '    onVisit(url);',
        '  }, [url]);',
        '}',
      ),
      filename: EFFECT_HOOK,
    },
    {
      code: hook(
        'export function useWindowScroll(onScroll) {',
        '  useEffect(() => {',
        '    const listener = () => onScroll(window.scrollY);',
        '    window.addEventListener("scroll", listener);',
        '    return () => window.removeEventListener("scroll", listener);',
        '  }, [onScroll]);',
        '}',
      ),
      filename: EFFECT_HOOK,
    },
    {
      code: hook(
        'export function usePageHeadings(page, onRead) {',
        '  useEffect(() => {',
        '    const read = () => onRead(page.querySelectorAll("h2"));',
        '    const frame = requestAnimationFrame(read);',
        '    const observer = new MutationObserver(read);',
        '    const loop = () => loop();',
        '    loop();',
        '    return () => { cancelAnimationFrame(frame); observer.disconnect(); };',
        '  }, [page]);',
        '}',
      ),
      filename: EFFECT_HOOK,
    },
  ],
  invalid: [
    {
      code: [
        'import { useCallback } from "react";',
        'import { useFocusEffect } from "expo-router";',
        'export function useProfileTitle(name, onTitle) {',
        '  useFocusEffect(',
        '    useCallback(() => {',
        '      onTitle("Profile of " + name);',
        '    }, [name, onTitle]),',
        '  );',
        '}',
      ].join('\n'),
      filename: EFFECT_HOOK,
      errors: [calledInBody('onTitle')],
    },
    {
      code: layoutHook(
        'export function useFullName(first, last, onFullName) {',
        '  useLayoutEffect(() => {',
        '    onFullName(first + last);',
        '  }, [first, last, onFullName]);',
        '}',
      ),
      filename: EFFECT_HOOK,
      errors: [calledInBody('onFullName')],
    },
    {
      code: hook(
        'export function useRoomConnection(roomId, onConnected) {',
        '  const notifyConnected = useEffectEvent(() => onConnected(roomId));',
        '  useEffect(() => {',
        '    notifyConnected();',
        '  }, [roomId]);',
        '}',
      ),
      filename: EFFECT_HOOK,
      errors: [calledInBody('onConnected')],
    },
    {
      code: 'import { useEffect, useReducer } from "react";',
      filename: EFFECT_HOOK,
      errors: [holdsState],
    },
    {
      code: hook(
        'export function useFullName(first, last, onFullName) {',
        '  useEffect(() => {',
        '    onFullName(first + " " + last);',
        '  }, [first, last, onFullName]);',
        '}',
      ),
      filename: EFFECT_HOOK,
      errors: [calledInBody('onFullName')],
    },
    {
      code: hook(
        'export function useFullName({ first, last, onFullName }) {',
        '  useEffect(() => {',
        '    const notify = () => onFullName(first + " " + last);',
        '    notify();',
        '  }, [first, last, onFullName]);',
        '}',
      ),
      filename: EFFECT_HOOK,
      errors: [calledInBody('onFullName')],
    },
    {
      code: hook(
        'export function useFullName([first, last], ...callbacks) {',
        '  useEffect(() => {',
        '    function notify() { callbacks(first + last); }',
        '    notify();',
        '  }, [first, last, callbacks]);',
        '}',
      ),
      filename: EFFECT_HOOK,
      errors: [calledInBody('callbacks')],
    },
    {
      code: hook(
        'export function useFullName(first, last) {',
        '  const { dispatch } = useWizardDraft();',
        '  useEffect(() => {',
        '    dispatch({ _tag: "FullNameComputed", fullName: first + last });',
        '  }, [first, last, dispatch]);',
        '}',
      ),
      filename: EFFECT_HOOK,
      errors: [calledInBody('dispatch')],
    },
  ],
})
