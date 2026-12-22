/**
 * The configuration files the setup writes, in the form oxfmt prints them with the preset
 * (single quotes, no semicolons), so a project's format check accepts them as written.
 */
import { isDeepStrictEqual } from 'node:util'

import { baseSettings, createBaseSettings } from '@thyi/oxc-config'
import { oxfmtConfig } from '@thyi/oxc-config/oxfmt'

import { WORKSPACE_FOLDERS } from '#/setup/contracts/project-layout'
import { readSetupShape } from '#/setup/domain/oxlint-configuration-shape'

/** The oxlint presets `@thyi/oxc-config` exports, one per kind of project. */
export type Preset = 'defaultConfig' | 'reactConfig' | 'reactWebConfig'

// The width oxfmt prints the setup's files at, from the preset itself (oxfmt's default, 100, when it
// sets none)
const PRINT_WIDTH = oxfmtConfig.printWidth ?? 100

/** An import of names, on one line when it fits the print width, else one name per line. */
const printImport = (names: ReadonlyArray<string>, from: string): string => {
  const line = `import { ${names.join(', ')} } from '${from}'`

  if (line.length <= PRINT_WIDTH) return line

  return ['import {', ...names.map((name) => `  ${name},`), `} from '${from}'`].join('\n')
}

const quote = (text: string): string => `'${text.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`

/**
 * The settings line: `baseSettings` for the project with no conditions of its own, or whose one
 * is the owner's `@repo/source`, which `baseSettings` holds; else `createBaseSettings` with the
 * conditions its tsconfig names.
 */
const getSettings = (
  customConditions: ReadonlyArray<string>,
): { imported: string; expression: string } => {
  if (
    customConditions.length === 0 ||
    isDeepStrictEqual(createBaseSettings({ customConditions }), baseSettings)
  )
    return { imported: 'baseSettings', expression: 'baseSettings' }

  const option = `customConditions: [${customConditions.map(quote).join(', ')}]`
  const expression = `createBaseSettings({ ${option} })`

  // The line `  settings: <expression>,` past the print width breaks after the call's `{`
  return {
    imported: 'createBaseSettings',
    expression:
      `  settings: ${expression},`.length <= PRINT_WIDTH
        ? expression
        : `createBaseSettings({\n    ${option},\n  })`,
  }
}

/**
 * The ignore list a configuration in the setup's shape holds with entries of its own, which spreads
 * the base given; none when it adds nothing.
 */
export const readOwnIgnorePatterns = (
  current: string | undefined,
  spread: string,
): string | undefined => {
  if (current === undefined) return undefined
  const own = readSetupShape(current, WORKSPACE_FOLDERS)?.ownIgnorePatterns

  return own?.includes(spread) === true ? own : undefined
}

/**
 * oxlint.config.ts in its one shape (AGENTS.md), `turboAddon` only in a Turborepo project, its
 * import resolver given the conditions the project's tsconfig names, the project's own ignore list
 * carried from the configuration it holds.
 */
export const createOxlintConfiguration = (
  preset: Preset,
  isTurborepo: boolean,
  customConditions: ReadonlyArray<string> = [],
  current?: string,
): string => {
  const own = readOwnIgnorePatterns(current, '...baseIgnorePatterns')
  const extended = isTurborepo ? [preset, 'turboAddon'] : [preset]
  const settings = getSettings(customConditions)
  const imported = ['baseIgnorePatterns', settings.imported, ...extended]

  return [
    printImport(imported, '@thyi/oxc-config'),
    "import { defineConfig } from 'oxlint'",
    '',
    'export default defineConfig({',
    `  extends: [${extended.join(', ')}],`,
    `  ignorePatterns: ${own ?? 'baseIgnorePatterns'},`,
    `  settings: ${settings.expression},`,
    '})',
    '',
  ].join('\n')
}

/**
 * One line of an ignore list carried over from `.prettierignore` or `.oxfmtrc.json`: an entry, a
 * comment kept as written, or a blank line kept where it was.
 */
export type IgnoreLine =
  | { _tag: 'Entry'; pattern: string }
  | { _tag: 'Comment'; text: string }
  | { _tag: 'Blank' }

const printIgnoreLine = (line: IgnoreLine): string => {
  if (line._tag === 'Blank') return ''

  if (line._tag === 'Comment') return `    // ${line.text}`

  return `    ${quote(line.pattern)},`
}

/** Where an oxfmt.config.ts takes its options: the preset, or a monorepo's own package. */
export type OxfmtBase = { importLine: string; spread: string }

export const OXFMT_PRESET: OxfmtBase = {
  importLine: "import { oxfmtConfig } from '@thyi/oxc-config/oxfmt'",
  spread: 'oxfmtConfig',
}

/** oxfmt.config.ts: its base options, and the project's ignore list when it has one. */
export const createOxfmtConfiguration = (
  ignoreLines: Array<IgnoreLine>,
  base: OxfmtBase = OXFMT_PRESET,
): string => {
  // A list of its own replaces the base's: the base's patterns (fitness's copy) come first
  const ignorePatterns = ignoreLines.some((line) => line._tag === 'Entry')
    ? [
        '  ignorePatterns: [',
        `    ...(${base.spread}.ignorePatterns ?? []),`,
        ...ignoreLines.map(printIgnoreLine),
        '  ],',
      ]
    : []

  return [
    base.importLine,
    "import { defineConfig } from 'oxfmt'",
    '',
    'export default defineConfig({',
    `  ...${base.spread},`,
    ...ignorePatterns,
    '})',
    '',
  ].join('\n')
}

/** A `.prettierignore`'s lines, its leading and trailing blank lines left out. */
export const readPrettierIgnore = (text: string): Array<IgnoreLine> => {
  const lines = text.split('\n').map((line): IgnoreLine => {
    const trimmed = line.trim()

    if (trimmed.length === 0) return { _tag: 'Blank' }

    if (trimmed.startsWith('#')) return { _tag: 'Comment', text: trimmed.replace(/^#\s?/, '') }

    return { _tag: 'Entry', pattern: trimmed }
  })
  const first = lines.findIndex((line) => line._tag !== 'Blank')
  const last = lines.findLastIndex((line) => line._tag !== 'Blank')

  return first < 0 ? [] : lines.slice(first, last + 1)
}

export const LINT_STAGED_CONFIGURATION = "export { default } from '@thyi/oxc-config/lint-staged'\n"
