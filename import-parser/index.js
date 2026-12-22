/**
 * The parser eslint-plugin-import-x reads a project's modules with: oxc's own, in place of
 * `@typescript-eslint/parser`, which loads TypeScript's whole compiler at every run of oxlint
 * (docs/performance/optimizations/parse-imports-with-oxc.md).
 */
import { parseSync, visitorKeys } from 'oxc-parser'

/**
 * @param {string} text
 * @param {{ filePath: string }} options
 */
export const parseForESLint = (text, { filePath }) => {
  const { program, comments, errors } = parseSync(filePath, text, {
    astType: 'ts',
    range: true,
    sourceType: 'module',
  })
  const [error] = errors

  // import-x prints a file it cannot read, by this message
  if (error !== undefined) throw new SyntaxError(error.message)

  return { ast: { ...program, comments, tokens: [] }, visitorKeys }
}
