/**
 * Reports a loose Zod object, `z.looseObject(…)`, or a `z.object(…)` followed by `.loose()` or
 * `.passthrough()`, when its file uses none of the keys its schema does not name.
 */
import { defineRule } from '@oxlint/plugins'

import { isReadByKeysAlone } from '../parsed-value.js'
import { getReads, isConstant, isExported } from '../variables.js'
import { getDeclaredKeys, getLooseObject, getParsedValue, getWholeSchema } from '../zod-schema.js'

/** The message for an object only its file can use, `method` being the one that loosens it, if any. */
const getPrivateMessage = (name, method) =>
  method === undefined
    ? `z.looseObject keeps the keys ${name} does not name, and nothing here uses them. Fix: z.object, which accepts them and drops them.`
    : `.${method}() keeps the keys ${name} does not name, and nothing here uses them. Fix: take .${method}() away; z.object accepts them and drops them.`

/** The message for an object other files may use: what they do with it is theirs to say. */
const getExportedMessage = (name) =>
  `${name} is exported loose, and nothing in this file uses the keys it does not name. Fix: export z.object; a file that rewrites the whole object calls .loose() on it.`

/** The message for an object under a key of an exported schema, which `.loose()` does not reach. */
const getNestedExportedMessage = (name) =>
  `${name} is loose inside an exported schema, and nothing in this file uses the keys it does not name. Fix: z.object; a file that uses those keys declares its own schema.`

/** Writes `z.object` for `z.looseObject`, or takes away the method that loosens a `z.object(…)`. */
const makePlain = (fixer, node, object) =>
  node === object
    ? fixer.replaceText(node.callee.property, 'object')
    : fixer.removeRange([object.range[1], node.range[1]])

export default defineRule({
  meta: {
    type: 'problem',
    docs: { description: 'Disallow a loose Zod object whose unknown keys its file never uses' },
    fixable: 'code',
    schema: [],
  },
  createOnce: (context) => ({
    // Oxlint skips the file on `false`: few files name a loose object, and visiting every call of
    // the others took 0.4 s more on 828 files (2.25 s to 2.64 s, oxlint 1.97.0, 2026-12-24)
    before: () => /loose|passthrough/.test(context.sourceCode.text),
    CallExpression(node) {
      const { sourceCode } = context
      const object = getLooseObject(sourceCode, node)

      if (object === undefined) return

      const keys = getDeclaredKeys(object)

      if (keys === undefined) return

      const { schema, path } = getWholeSchema(sourceCode, node)
      const isNamed = isConstant(schema.parent) && schema.parent.id.type === 'Identifier'
      const id = isNamed ? schema.parent.id : undefined
      const uses = id === undefined ? [schema] : getReads(sourceCode, id)
      const isShared = id !== undefined && isExported(sourceCode, id)

      // Neither exported nor used, a schema shows nothing of what its value is for
      if (uses.length === 0 && !isShared) return

      const isNeeded = uses.some((use) => {
        const parsed = getParsedValue(use)

        return (
          parsed === undefined ||
          !isReadByKeysAlone(sourceCode, parsed.value, { path: [...parsed.path, ...path], keys })
        )
      })

      if (isNeeded) return

      const name = id === undefined ? 'this schema' : [id.name, ...path].join('.')

      const getSharedMessage = path.length === 0 ? getExportedMessage : getNestedExportedMessage

      context.report({
        node: node === object ? node.callee : node.callee.property,
        message: isShared
          ? getSharedMessage(name)
          : getPrivateMessage(name, node === object ? undefined : node.callee.property.name),
        // Another file may use the keys of an exported object, or rewrite the whole of it: made
        // plain, it would lose them without a word
        fix: isShared ? null : (fixer) => makePlain(fixer, node, object),
      })
    },
  }),
})
