/**
 * Reports an Effect outside a `use-<name>.effect.ts` hook; in one, a second Effect, a `useReducer`,
 * and a function the hook receives called in an Effect's body (`effect-body.js`); and the Effect
 * hooks never used, with every replacement and every legitimate case in the message itself.
 * Source: the React hooks policy (`../policy.js`, `docs/rules/react-hooks-policy.md`).
 */
import { basename } from 'node:path'

import { defineRule } from '@oxlint/plugins'

import { EFFECT_POLICY } from '../policy.js'
import { findReceivedCalls } from './effect-body.js'

/** The hooks of `react` that run an Effect in a component. */
const REACT_EFFECTS = new Set(['useEffect', 'useLayoutEffect'])

/** The one file kind an Effect may live in: `use-<name>.effect.ts`, with a platform suffix or none. */
const EFFECT_HOOK_FILE = /^use-[a-z0-9-]+\.effect(\.(native|web|ios|android))?\.ts$/

const nameOf = (node) => (node.type === 'Identifier' ? node.name : node.value)

/**
 * A lifecycle wrapper: any imported hook named `use…Effect` but `useFocusEffect`, and the wrappers
 * named after a lifecycle. React: "Custom 'lifecycle' Hooks like `useMount` don't fit well into
 * the React paradigm".
 */
const LIFECYCLE_WRAPPER = /^(use\w*Effect|useMount|useUnmount|useEffectOnce)$/

const wrapperMessage = (name) =>
  `\`${name}\` wraps an Effect: a lifecycle wrapper hides it from the dependency lint. Write useEffect directly in a use-<name>.effect.ts hook, for a legitimate case. ${EFFECT_POLICY}`

const SECOND_EFFECT_MESSAGE =
  'A use-<name>.effect.ts hook holds one Effect, since each Effect is one synchronization process. Fix: move this Effect into a hook file of its own.'

const HOLDS_STATE_MESSAGE = `An effect hook holds no state: the component that calls it owns the reducer, and passes the callbacks the hook calls. Fix: move this useReducer to the calling component. ${EFFECT_POLICY}`

const calledInBodyMessage = (name) =>
  `\`${name}\` is a function the hook receives, called in the Effect's body: a value computed there goes back into the component's state. Fix: compute that value during render, or call ${name} only from a callback the Effect hands to the external system (a listener, an observer, a timer). ${EFFECT_POLICY}`

const INSERTION_MESSAGE = `\`useInsertionEffect\` is for CSS-in-JS library authors, never application code. ${EFFECT_POLICY}`

const outsideMessage = (name) =>
  `\`${name}\` runs an Effect, and an Effect is allowed only in a use-<name>.effect.ts hook, for a legitimate case. ${EFFECT_POLICY}`

export default defineRule({
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow Effects outside use-<name>.effect.ts hooks, and the Effect hooks never used',
    },
    schema: [],
  },
  createOnce(context) {
    let isEffectHook = false
    /** The local names `react`'s module object goes by: `React`, and its default or namespace import. */
    const reactNames = new Set()
    /** The local names this file calls an Effect hook by, and how many Effects it has run. */
    const effectNames = new Set()
    /** Those of them that name `useLayoutEffect`. */
    const layoutEffectNames = new Set()
    let effectCount = 0
    /** The functions around the node being visited, the innermost last: an Effect's hook is the last. */
    const functions = []

    const enterFunction = (node) => {
      functions.push(node)
    }

    const exitFunction = () => {
      functions.pop()
    }

    /** Reports one of `react`'s hooks, `name`, used at `node`, when this file may not use it. */
    const checkReactHook = (node, name) => {
      if (name === 'useInsertionEffect') {
        context.report({ node, message: INSERTION_MESSAGE })

        return
      }

      if (name === 'useReducer' && isEffectHook) {
        context.report({ node, message: HOLDS_STATE_MESSAGE })

        return
      }

      if (!REACT_EFFECTS.has(name) || isEffectHook) return

      context.report({ node, message: outsideMessage(name) })
    }

    /**
     * Reports the Effect hooks a library exports: Expo Router's `useFocusEffect` outside an effect
     * hook, a lifecycle wrapper anywhere.
     */
    const checkLibraryHooks = (node) => {
      for (const specifier of node.specifiers) {
        if (specifier.type !== 'ImportSpecifier') continue

        const name = nameOf(specifier.imported)

        if (name === 'useFocusEffect') {
          effectNames.add(specifier.local.name)

          if (!isEffectHook) context.report({ node: specifier, message: outsideMessage(name) })

          continue
        }

        if (!LIFECYCLE_WRAPPER.test(name)) continue

        context.report({ node: specifier, message: wrapperMessage(name) })
      }
    }

    /** Whether a call's callee is an Effect hook: by its local name, or read from `react`'s module object. */
    const isEffectCall = (callee) => {
      if (callee.type === 'Identifier') return effectNames.has(callee.name)

      if (callee.type !== 'MemberExpression' || callee.computed) return false

      return reactNames.has(callee.object.name) && REACT_EFFECTS.has(callee.property.name)
    }

    return {
      before() {
        isEffectHook = EFFECT_HOOK_FILE.test(basename(context.filename))
        reactNames.clear()
        reactNames.add('React')
        effectNames.clear()
        layoutEffectNames.clear()
        effectCount = 0
        functions.length = 0
      },
      FunctionDeclaration: enterFunction,
      'FunctionDeclaration:exit': exitFunction,
      FunctionExpression: enterFunction,
      'FunctionExpression:exit': exitFunction,
      ArrowFunctionExpression: enterFunction,
      'ArrowFunctionExpression:exit': exitFunction,
      ImportDeclaration(node) {
        if (node.source.value !== 'react') {
          checkLibraryHooks(node)

          return
        }

        for (const specifier of node.specifiers) {
          if (specifier.type !== 'ImportSpecifier') {
            reactNames.add(specifier.local.name)
            continue
          }

          const name = nameOf(specifier.imported)

          if (REACT_EFFECTS.has(name)) effectNames.add(specifier.local.name)

          if (name === 'useLayoutEffect') layoutEffectNames.add(specifier.local.name)

          checkReactHook(specifier, name)
        }
      },
      CallExpression(node) {
        if (!isEffectHook || !isEffectCall(node.callee)) return

        effectCount += 1

        const isLayoutEffect =
          layoutEffectNames.has(node.callee.name) ||
          node.callee.property?.name === 'useLayoutEffect'

        for (const call of findReceivedCalls(functions.at(-1), node, isLayoutEffect))
          context.report({ node: call.node, message: calledInBodyMessage(call.name) })

        if (effectCount === 1) return

        context.report({ node, message: SECOND_EFFECT_MESSAGE })
      },
      ExportNamedDeclaration(node) {
        if (node.source?.value !== 'react') return

        for (const specifier of node.specifiers) {
          const name = nameOf(specifier.local)

          // A re-export hands the Effect to files that may not use it, the effect hook's own included.
          if (!REACT_EFFECTS.has(name)) continue

          context.report({ node: specifier, message: outsideMessage(name) })
        }
      },
      VariableDeclarator(node) {
        if (node.id.type !== 'ObjectPattern' || !reactNames.has(node.init?.name)) return

        for (const property of node.id.properties) {
          if (property.type !== 'Property' || property.computed) continue

          checkReactHook(property, nameOf(property.key))
        }
      },
      MemberExpression(node) {
        if (node.computed || !reactNames.has(node.object.name)) return

        checkReactHook(node, node.property.name)
      },
    }
  },
})
