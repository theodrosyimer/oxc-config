/**
 * The configuration files the setup writes, in the form oxfmt prints them with the preset
 * (single quotes, no semicolons), so a project's format check accepts them as written.
 */

/** The oxlint presets `@thyi/oxc-config` exports, one per kind of project. */
export type Preset = 'defaultConfig' | 'reactConfig' | 'reactWebConfig'

const quote = (text: string): string => `'${text.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`

/** oxlint.config.ts in its one shape (AGENTS.md), `turboAddon` only in a Turborepo project. */
export const createOxlintConfiguration = (preset: Preset, isTurborepo: boolean): string => {
  const extended = isTurborepo ? [preset, 'turboAddon'] : [preset]
  const imported = ['baseIgnorePatterns', 'baseSettings', ...extended]

  return [
    `import { ${imported.join(', ')} } from '@thyi/oxc-config'`,
    "import { defineConfig } from 'oxlint'",
    '',
    'export default defineConfig({',
    `  extends: [${extended.join(', ')}],`,
    '  ignorePatterns: baseIgnorePatterns,',
    '  settings: baseSettings,',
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
