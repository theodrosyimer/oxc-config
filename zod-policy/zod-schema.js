/**
 * How a Zod schema is written in a file: which call makes an object loose, the keys its shape
 * names, the whole schema it belongs to, and the value a schema parses.
 */
import { getKeyName } from './key-name.js'
import { getImportedModule } from './variables.js'

/** The method a call names, `parse` in `schema.parse(json)`; none for any other call. */
const getMethodName = (node) =>
  node?.type === 'CallExpression' &&
  node.callee.type === 'MemberExpression' &&
  !node.callee.computed
    ? node.callee.property.name
    : undefined

/** The method called on what a node holds, `parse(json)` on `schema`; none for any other use. */
const getMethodCall = (node) =>
  node.parent.type === 'MemberExpression' &&
  node.parent.object === node &&
  node.parent.parent.callee === node.parent
    ? node.parent.parent
    : undefined

/** The function of Zod a call names, `object` in `z.object(…)`, whatever the file calls `z`. */
const getZodFunctionName = (sourceCode, node) => {
  const name = getMethodName(node)

  return name !== undefined &&
    node.callee.object.type === 'Identifier' &&
    getImportedModule(sourceCode, node.callee.object) === 'zod'
    ? name
    : undefined
}

/** The methods that make a plain object keep the keys its schema does not name. */
const LOOSENING_METHODS = new Set(['loose', 'passthrough'])

/**
 * The call a loose object's shape is given to, for the call that makes the object loose:
 * `z.looseObject(…)` itself, the `z.object(…)` that `.loose()` follows; none for any other call.
 */
export const getLooseObject = (sourceCode, node) => {
  const method = getMethodName(node)

  if (LOOSENING_METHODS.has(method))
    return getZodFunctionName(sourceCode, node.callee.object) === 'object'
      ? node.callee.object
      : undefined

  return method === 'looseObject' && getZodFunctionName(sourceCode, node) !== undefined
    ? node
    : undefined
}

/** The keys the shape given to a call names; none when the call does not write each of them. */
export const getDeclaredKeys = (node) => {
  const [shape] = node.arguments

  if (shape?.type !== 'ObjectExpression') return undefined

  const names = shape.properties.map((property) =>
    property.type === 'Property' ? getKeyName(property.key, property.computed) : undefined,
  )

  return names.includes(undefined) ? undefined : new Set(names)
}

/** The methods that change neither the keys an object keeps nor the keys its schema names. */
const NEUTRAL_METHODS = new Set([
  'catch',
  'default',
  'describe',
  'meta',
  'nullable',
  'nullish',
  'optional',
  'readonly',
])

/** The functions of Zod whose value holds, under each key of their shape, what its schema parsed. */
const OBJECT_FUNCTIONS = new Set(['looseObject', 'object', 'strictObject'])

/**
 * The whole schema an object's belongs to, past its neutral methods and the objects it is a key of,
 * and the keys that lead to it: `z.object({ engines: z.looseObject(…).optional() })`, `engines`.
 */
export const getWholeSchema = (sourceCode, node, path = []) => {
  const call = getMethodCall(node)

  if (NEUTRAL_METHODS.has(getMethodName(call))) return getWholeSchema(sourceCode, call, path)

  const { key, computed, parent: shape } = node.parent
  const name = node.parent.type === 'Property' ? getKeyName(key, computed) : undefined

  return name !== undefined &&
    OBJECT_FUNCTIONS.has(getZodFunctionName(sourceCode, shape.parent)) &&
    shape.parent.arguments[0] === shape
    ? getWholeSchema(sourceCode, shape.parent, [name, ...path])
    : { schema: node, path }
}

/** The keys that lead from what each method answers to the value it parsed. */
const PATH_BY_PARSE_METHOD = new Map([
  ['parse', []],
  ['parseAsync', []],
  ['safeParse', ['data']],
  ['safeParseAsync', ['data']],
])

/** The value a schema parses where a node uses it, and the keys that lead to it; none elsewhere. */
export const getParsedValue = (node) => {
  const call = getMethodCall(node)
  const method = getMethodName(call)
  const path = PATH_BY_PARSE_METHOD.get(method)

  if (path === undefined) return undefined

  if (!method.endsWith('Async')) return { value: call, path }

  return call.parent.type === 'AwaitExpression' ? { value: call.parent, path } : undefined
}
