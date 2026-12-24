/**
 * How the value a schema parsed is used, followed from the call that parsed it to each use.
 *
 * What is looked for is the loose object inside that value: `path` holds the keys that lead from
 * the value to it, none when the value is the object itself, and `keys` the ones its schema names.
 * A use this file does not follow counts as one that may need the unknown keys.
 */
import { getKeyName } from './key-name.js'
import { getReads, isConstant, isExported } from './variables.js'

/** Whether reading a key reaches no unknown key of the loose object; `follow` goes on inside it. */
const isKnownKeyRead = (name, { path: [next, ...rest], keys }, follow) => {
  if (name === undefined) return false

  if (next === undefined) return keys.has(name)

  return name !== next || follow({ path: rest, keys })
}

/** Whether every use of what a declaration names, whole or destructured, reads known keys alone. */
const isBindingReadByKeysAlone = (sourceCode, binding, object) => {
  if (binding.type === 'AssignmentPattern')
    return isBindingReadByKeysAlone(sourceCode, binding.left, object)

  if (binding.type === 'ObjectPattern')
    return binding.properties.every(
      (property) =>
        property.type === 'Property' &&
        isKnownKeyRead(getKeyName(property.key, property.computed), object, (inner) =>
          isBindingReadByKeysAlone(sourceCode, property.value, inner),
        ),
    )

  return (
    !isExported(sourceCode, binding) &&
    getReads(sourceCode, binding).every((read) => isReadByKeysAlone(sourceCode, read, object))
  )
}

/** Whether every use of the value a node holds reads, by its name, a key the schema names. */
export function isReadByKeysAlone(sourceCode, node, object) {
  const { parent } = node

  if (parent.type === 'MemberExpression')
    return isKnownKeyRead(getKeyName(parent.property, parent.computed), object, (inner) =>
      isReadByKeysAlone(sourceCode, parent, inner),
    )

  if (
    parent.type === 'ChainExpression' ||
    (parent.type === 'LogicalExpression' && parent.operator === '??')
  )
    return isReadByKeysAlone(sourceCode, parent, object)

  return isConstant(parent) && isBindingReadByKeysAlone(sourceCode, parent.id, object)
}
