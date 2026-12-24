/**
 * The project's package.json at the boundary, and what the setup changes in it: Prettier and the
 * project's own ESLint out, oxfmt, oxlint and lint-staged in at the setup's exact versions, the
 * four scripts (a format script under another name gone, its callers moved), TypeScript 6 as the
 * library the presets' import rules need, and with the git hooks `prepare` and commitlint, husky
 * out. Every other field is kept as it is, in the project's order.
 */
import { z } from 'zod'

import { COMMAND_LINE } from '#/setup/contracts/command-line'
import type { Preset } from '#/setup/domain/configuration-files'
import { findFormatScriptRenames, withoutRenamedScripts } from '#/setup/domain/format-script-names'
import type { GitHooksPackageChanges } from '#/setup/domain/git-hooks'

const dependenciesSchema = z.record(z.string(), z.string()).optional()

export const packageJsonSchema = z.looseObject({
  name: z.string().optional(),
  scripts: z.record(z.string(), z.string()).optional(),
  dependencies: dependenciesSchema,
  devDependencies: dependenciesSchema,
  peerDependencies: dependenciesSchema,
  /** The setup's own record: `false` for what the project opted out of. */
  'oxc-config': z
    .looseObject({ lintStaged: z.boolean().optional(), gitHooks: z.boolean().optional() })
    .optional(),
  /** Another tool's git hooks, in package.json: the setup writes none then. */
  'simple-git-hooks': z.unknown().optional(),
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
  /** The commitlint the commit-msg hook runs. */
  commitlintCli: string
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

const getMajor = (version: string | undefined): number =>
  Number(/(\d+)\./.exec(version ?? '')?.[1] ?? '0')

/**
 * TypeScript 7 as `ts7`, its `tsc` called by path; TypeScript 6 as the library, left where the
 * project has it: its devDependencies, or its dependencies when its shipped code loads it.
 */
const planTypeScript = (
  dependencies: PackageJson['dependencies'],
  devDependencies: Record<string, string>,
  scripts: Record<string, string>,
  versions: SetupVersions,
): { devDependencies: Record<string, string>; scripts: Record<string, string> } => {
  const current = devDependencies['typescript']
  const major = getMajor(current)

  if (major === 6 || getMajor(dependencies?.['typescript']) === 6)
    return { devDependencies, scripts }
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

/** What the project opted out of: each one recorded in package.json, so a later run keeps it. */
export type OptOuts = { lintStaged: boolean; gitHooks: boolean }

export type PackageJsonChanges = {
  /** Whether the project's own ESLint goes: it had an ESLint configuration. */
  removesEslint: boolean
  /** Whether the setup writes lint-staged's configuration and adds lint-staged. */
  lintStaged: boolean
  optOuts: OptOuts
  gitHooks: GitHooksPackageChanges
}

const OWN_KEY = 'oxc-config'

/**
 * The setup's own record: each opt-out as `false`, the record's other keys kept; none when the
 * project opted out of nothing and the record held nothing else.
 */
export const getOwnRecord = (
  current: PackageJson['oxc-config'],
  optOuts: OptOuts,
): Record<string, Record<string, unknown>> => {
  const { lintStaged: _lintStaged, gitHooks: _gitHooks, ...rest } = current ?? {}
  const record = {
    ...rest,
    ...(optOuts.lintStaged && { lintStaged: false }),
    ...(optOuts.gitHooks && { gitHooks: false }),
  }

  return Object.keys(record).length === 0 ? {} : { [OWN_KEY]: record }
}

/**
 * The development dependencies without the git hook manager the setup moves a project off (husky),
 * when the setup writes the hooks.
 */
export const withoutHookManager = (
  devDependencies: Record<string, string>,
  gitHooks: GitHooksPackageChanges,
): Record<string, string> =>
  gitHooks === undefined
    ? devDependencies
    : Object.fromEntries(Object.entries(devDependencies).filter(([name]) => name !== 'husky'))

export const updatePackageJson = (
  { fields, raw }: ProjectPackageJson,
  versions: SetupVersions,
  { removesEslint, lintStaged, optOuts, gitHooks }: PackageJsonChanges,
): string => {
  // The keys that go: the setup's own record (written again below when it stays), Prettier's
  // configuration, and ESLint's when the project's own ESLint goes.
  const leaving = new Set([OWN_KEY, 'prettier', ...(removesEslint ? ['eslintConfig'] : [])])
  const kept = Object.fromEntries(Object.entries(raw).filter(([key]) => !leaving.has(key)))
  const record = getOwnRecord(fields[OWN_KEY], optOuts)
  const devDependencies = withoutHookManager(
    withoutPackages(
      removesEslint
        ? withoutPackages(fields.devDependencies, ESLINT_PACKAGE)
        : fields.devDependencies,
      PRETTIER_PACKAGE,
    ),
    gitHooks,
  )
  // A tool the product depends on at run time (glossary formats with oxfmt) stays where it is.
  const tools = Object.entries({
    '@thyi/oxc-config': versions.oxcConfig,
    ...(lintStaged && { 'lint-staged': versions.lintStaged }),
    ...(gitHooks !== undefined && { '@commitlint/cli': versions.commitlintCli }),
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
    fields.dependencies,
    { ...devDependencies, ...Object.fromEntries(tools) },
    {
      ...withoutRenamedScripts(fields.scripts ?? {}, findFormatScriptRenames(fields.scripts)),
      ...Object.fromEntries(
        Object.entries(COMMAND_LINE.packageScripts).map(([name, { command }]) => [name, command]),
      ),
      ...(gitHooks !== undefined && { prepare: gitHooks.prepare }),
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
