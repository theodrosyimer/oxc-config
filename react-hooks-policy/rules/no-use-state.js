/**
 * Reports `useState` from `react`, with what replaces it in the message itself.
 * Source: the React hooks policy (`../policy.js`, `docs/rules/react-hooks-policy.md`).
 */
import { defineRule } from '@oxlint/plugins'

import { USE_STATE_MESSAGE } from '../policy.js'

const nameOf = (node) => (node.type === 'Identifier' ? node.name : node.value)

export default defineRule({
  meta: {
    type: 'problem',
    docs: { description: 'Disallow useState: useReducer, or the tool the state calls for' },
    schema: [],
  },
  createOnce(context) {
    /** The local names `react`'s module object goes by: `React`, and its default or namespace import. */
    const reactNames = new Set()

    return {
      before() {
        reactNames.clear()
        reactNames.add('React')
      },
      ImportDeclaration(node) {
        if (node.source.value !== 'react') return

        for (const specifier of node.specifiers) {
          if (specifier.type !== 'ImportSpecifier') {
            reactNames.add(specifier.local.name)
            continue
          }

          if (nameOf(specifier.imported) !== 'useState') continue

          context.report({ node: specifier, message: USE_STATE_MESSAGE })
        }
      },
      ExportNamedDeclaration(node) {
        if (node.source?.value !== 'react') return

        for (const specifier of node.specifiers) {
          if (nameOf(specifier.local) !== 'useState') continue

          context.report({ node: specifier, message: USE_STATE_MESSAGE })
        }
      },
      VariableDeclarator(node) {
        if (node.id.type !== 'ObjectPattern') return

        if (node.init?.type !== 'Identifier' || !reactNames.has(node.init.name)) return

        for (const property of node.id.properties) {
          if (property.type !== 'Property' || property.computed) continue

          if (nameOf(property.key) !== 'useState') continue

          context.report({ node: property, message: USE_STATE_MESSAGE })
        }
      },
      MemberExpression(node) {
        if (node.computed || node.property.name !== 'useState') return

        if (!reactNames.has(node.object.name)) return

        context.report({ node, message: USE_STATE_MESSAGE })
      },
    }
  },
})
