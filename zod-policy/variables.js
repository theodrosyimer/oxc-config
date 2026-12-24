/** What a name stands for, and where its file uses it, read from the scopes Oxlint built. */

/** The variable an identifier names, looked for from its own scope outwards; none for a global. */
const findVariable = (sourceCode, identifier) => {
  for (let scope = sourceCode.getScope(identifier); scope !== null; scope = scope.upper) {
    const variable = scope.set.get(identifier.name)

    if (variable !== undefined) return variable
  }

  return undefined
}

/** The module an identifier is imported from; none for one its file declares, or a global. */
export const getImportedModule = (sourceCode, identifier) => {
  const definition = findVariable(sourceCode, identifier)?.defs[0]

  return definition?.type === 'ImportBinding' ? definition.parent.source.value : undefined
}

/** Whether a declarator gives its value to a `const`, which nothing replaces later. */
export const isConstant = (node) =>
  node.type === 'VariableDeclarator' && node.parent.kind === 'const'

/** Every place that reads the variable an identifier declares, its exports and types included. */
const getReferences = (sourceCode, identifier) =>
  findVariable(sourceCode, identifier)
    .references.filter((reference) => reference.isRead())
    .map((reference) => reference.identifier)

const EXPORTS = new Set(['ExportSpecifier', 'ExportDefaultDeclaration'])

/** Whether the variable an identifier declares is exported, by its declaration or by its name. */
export const isExported = (sourceCode, identifier) =>
  sourceCode
    .getAncestors(identifier)
    .findLast((ancestor) => ancestor.type === 'VariableDeclaration').parent.type ===
    'ExportNamedDeclaration' ||
  getReferences(sourceCode, identifier).some((read) => EXPORTS.has(read.parent.type))

/** Every place whose code reads the variable an identifier declares: neither an export nor a type. */
export const getReads = (sourceCode, identifier) =>
  getReferences(sourceCode, identifier).filter(
    (read) => !EXPORTS.has(read.parent.type) && read.parent.type !== 'TSTypeQuery',
  )
