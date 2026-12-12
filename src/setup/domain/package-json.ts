/**
 * The project's package.json at the boundary, and what the setup changes in it: Prettier and the
 * project's own ESLint out, oxfmt, oxlint and lint-staged in at the setup's exact versions, the
 * four scripts (a format script under another name gone, its callers moved), TypeScript 6 as the
 * library the presets' import rules need. Every other field is kept as it is, in the project's
 * order.
 */
import { z } from 'zod'

import { COMMAND_LINE } from '#/setup/contracts/command-line'
import type { Preset } from '#/setup/domain/configuration-files'
import { findFormatScriptRenames, withoutRenamedScripts } from '#/setup/domain/format-script-names'

const dependenciesSchema = z.record(z.string(), z.string()).optional()

export const packageJsonSchema = z.looseObject({
  name: z.string().optional(),
  scripts: z.record(z.string(), z.string()).optional(),
  dependencies: dependenciesSchema,
  devDependencies: dependenciesSchema,
  peerDependencies: dependenciesSchema,
  /** The setup's own record: `lintStaged: false` when the project opted out of lint-staged. */
  'oxc-config': z.looseObject({ lintStaged: z.boolean().optional() }).optional(),
  /** A lint-staged configuration of the project's own, in package.json (edec's). */
  'lint-staged': z.unknown().optional(),
})

export type PackageJson = z.infer<typeof packageJsonSchema>

/** package.json as written, every field in its own order: a Zod object puts its known keys first. */
const rawPackageJsonSchema = z.record(z.string(), z.unknown())

export type ProjectPackageJson = { fields: PackageJson; raw: Record<string, unknown> }

export const parsePackageJson = (text: string): ProjectPackageJson => {
  const json: unknown = JSON.parse(text)

  return { fields: packageJsonSchema.parse(json), raw: rawPackageJsonSchema.parse(json) }
}

/** The versions the setup writes: the ones `@thyi/oxc-config` is validated with, and its own. */
export type SetupVersions = {
  oxfmt: string
  oxlint: string
  oxlintTsgolint: string
  lintStaged: string
  oxcConfig: string
  /** The TypeScript the presets' import rules parse with (their peer range, `>=6.0.3 <6.1.0`). */
  typescript: string
}

/**
 * Whether the project's code runs on a package: its dependencies or peerDependencies say so. A
 * devDependency alone is for its tests or tools (eslint-config's React, for its rules-page
 * fixtures).
 */
const hasDependency =
  ({ dependencies, peerDependencies }: PackageJson) =>
  (name: string): boolean =>
    dependencies?.[name] !== undefined || peerDependencies?.[name] !== undefined

/**
 * Whether Prettier read `.prettierignore`: a script passing `--ignore-path` without naming it
 * replaced it (webcapt's `prettier --write . --ignore-path .gitignore`), so it held nothing Prettier
 * applied.
 */
export const isPrettierIgnoreRead = ({ scripts }: PackageJson): boolean => {
  const replacing = Object.values(scripts ?? {}).filter(
    (command) => command.includes('prettier') && command.includes('--ignore-path'),
  )

  return replacing.length === 0 || replacing.some((command) => command.includes('.prettierignore'))
}

/** The preset a project's dependencies call for. */
export const choosePreset = (packageJson: PackageJson): Preset => {
  const has = hasDependency(packageJson)

  if (has('react-native') || has('expo')) return 'reactConfig'

  if (has('react')) return 'reactWebConfig'

  return 'defaultConfig'
}

export const PRETTIER_PACKAGE = /^(prettier|prettier-plugin-.+|@prettier\/.+)$/
export const ESLINT_PACKAGE =
  /^(eslint|eslint-config-.+|eslint-plugin-.+|@eslint\/.+|@thyi\/eslint-config|typescript-eslint|@typescript-eslint\/.+)$/

export const withoutPackages = (
  dependencies: Record<string, string> | undefined,
  pattern: RegExp,
): Record<string, string> =>
  Object.fromEntries(Object.entries(dependencies ?? {}).filter(([name]) => !pattern.test(name)))

export const sortByKey = (record: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(record).sort(([left], [right]) => (left < right ? -1 : 1)))

const VERSION = /(\d+)\.(\d+)\.(\d+)/

/** A version as one number that orders as the version does; 0 for none, as a missing tool. */
const getVersionRank = (version: string | undefined): number => {
  const [, major = '0', minor = '0', patch = '0'] = VERSION.exec(version ?? '') ?? []

  return (Number(major) * 1_000_000 + Number(minor)) * 1_000_000 + Number(patch)
}

/**
 * Whether the version a project already has is past the setup's: Renovate moves a project's tools
 * on, and the setup never moves one back. A range compares by the version it names.
 */
const isPast = (current: string | undefined, version: string): boolean =>
  getVersionRank(current) > getVersionRank(version)

const BARE_TSC = /(^|&&\s*|;\s*|\|\|\s*)tsc(?=\s|$)/g
const TS7_TSC = 'node node_modules/ts7/bin/tsc'

/** TypeScript 7 as `ts7`, its `tsc` called by path; TypeScript 6 as the library. */
const planTypeScript = (
  devDependencies: Record<string, string>,
  scripts: Record<string, string>,
  versions: SetupVersions,
): { devDependencies: Record<string, string>; scripts: Record<string, string> } => {
  const current = devDependencies['typescript']
  const major = Number(/(\d+)\./.exec(current ?? '')?.[1] ?? '0')

  if (major === 6) return { devDependencies, scripts }
  const movesToTs7 = major >= 7 && current !== undefined && devDependencies['ts7'] === undefined

  return {
    devDependencies: {
      ...devDependencies,
      ...(movesToTs7 && { ts7: `npm:typescript@${current.replace(/^[\^~]/, '')}` }),
      typescript: versions.typescript,
    },
    scripts: movesToTs7
      ? Object.fromEntries(
          Object.entries(scripts).map(([name, command]) => [
            name,
            command.replace(BARE_TSC, `$1${TS7_TSC}`),
          ]),
        )
      : scripts,
  }
}

export type PackageJsonChanges = {
  /** Whether the project's own ESLint goes: it had an ESLint configuration. */
  removesEslint: boolean
  /** Whether lint-staged is the project's: true writes it, false records the opt-out. */
  lintStaged: boolean
  /** Whether the opt-out record changes: set, removed, or left as it is. */
  optOutRecord: 'set' | 'remove' | 'keep'
}

const OWN_KEY = 'oxc-config'

export const updatePackageJson = (
  { fields, raw }: ProjectPackageJson,
  versions: SetupVersions,
  { removesEslint, lintStaged, optOutRecord }: PackageJsonChanges,
): string => {
  // The keys that go: the setup's own record (written again below when it stays), Prettier's
  // configuration, and ESLint's when the project's own ESLint goes.
  const leaving = new Set([OWN_KEY, 'prettier', ...(removesEslint ? ['eslintConfig'] : [])])
  const kept = Object.fromEntries(Object.entries(raw).filter(([key]) => !leaving.has(key)))
  const record =
    optOutRecord === 'set'
      ? { [OWN_KEY]: { lintStaged: false } }
      : optOutRecord === 'keep' && fields[OWN_KEY] !== undefined
        ? { [OWN_KEY]: fields[OWN_KEY] }
        : {}
  const devDependencies = withoutPackages(
    removesEslint
      ? withoutPackages(fields.devDependencies, ESLINT_PACKAGE)
      : fields.devDependencies,
    PRETTIER_PACKAGE,
  )
  // A tool the product depends on at run time (glossary formats with oxfmt) stays where it is.
  const tools = Object.entries({
    '@thyi/oxc-config': versions.oxcConfig,
    ...(lintStaged && { 'lint-staged': versions.lintStaged }),
    oxfmt: versions.oxfmt,
    oxlint: versions.oxlint,
    'oxlint-tsgolint': versions.oxlintTsgolint,
  }).filter(
    // Neither a tool the product depends on, nor the presets in their own repository, which
    // imports them by its own name, nor a tool the project already has past the setup's version.
    ([name, version]) =>
      fields.dependencies?.[name] === undefined &&
      name !== fields.name &&
      !isPast(devDependencies[name], version),
  )
  const typescript = planTypeScript(
    { ...devDependencies, ...Object.fromEntries(tools) },
    {
      ...withoutRenamedScripts(fields.scripts ?? {}, findFormatScriptRenames(fields.scripts)),
      ...Object.fromEntries(
        Object.entries(COMMAND_LINE.packageScripts).map(([name, { command }]) => [name, command]),
      ),
    },
    versions,
  )
  const updated = {
    ...kept,
    ...record,
    scripts: typescript.scripts,
    devDependencies: sortByKey(typescript.devDependencies),
  }

  return `${JSON.stringify(updated, null, 2)}\n`
}
