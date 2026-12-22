/**
 * What both slices do at a project's root the same way: find a lint-staged configuration of the
 * project's own, plan oxfmt.config.ts from what the project carried, turn CI's runs into checks,
 * plan the git hooks, list the Prettier and ESLint files that go, and run the package manager once
 * the files are written.
 */
import { z } from 'zod'

import {
  CHANGELOG_PATH,
  ESLINT_CONFIGURATION_PATHS,
  GIT_HOOKS_FOLDER_PATHS,
  HOOKS_FOLDER_PATH,
  LINT_STAGED_CONFIGURATION_PATH,
  OTHER_LINT_STAGED_CONFIGURATION_PATHS,
  OXFMT_CONFIGURATION_PATH,
  PRETTIER_CONFIGURATION_PATHS,
  WORKFLOWS_FOLDER_PATH,
} from '#/setup/contracts/project-layout'
import {
  type IgnoreLine,
  LINT_STAGED_CONFIGURATION,
  OXFMT_PRESET,
  type OxfmtBase,
  createOxfmtConfiguration,
  readPrettierIgnore,
} from '#/setup/domain/configuration-files'
import {
  type FormatScriptRenames,
  renameFormatScriptCalls,
} from '#/setup/domain/format-script-names'
import { type GitHooksPlan, planGitHooks } from '#/setup/domain/git-hooks'
import { type PackageJson, isPrettierIgnoreRead } from '#/setup/domain/package-json'
import type { PackageManagerPort, RunOutcome } from '#/setup/domain/package-manager.port'
import type { ProjectPort } from '#/setup/domain/project.port'
import type { RepositoryPort } from '#/setup/domain/repository.port'
import { useChecks } from '#/setup/domain/workflows'

/** One run of the package manager after the files are written. */
export type Run = { name: 'install' | 'format' | 'lint'; outcome: RunOutcome }

/** lint-staged in the project: written by this run, there already, or opted out. */
export type LintStagedOutcome =
  | { _tag: 'Written' }
  | { _tag: 'InPlace' }
  | { _tag: 'OptedOut' }
  | { _tag: 'Own'; place: string }

/** What became of lint-staged: opted out, the project's own kept, already there, or written. */
export const getLintStagedOutcome = (
  lintStaged: boolean,
  ownLintStaged: string | undefined,
  hadLintStaged: boolean,
): LintStagedOutcome => {
  if (!lintStaged) return { _tag: 'OptedOut' }

  if (ownLintStaged !== undefined) return { _tag: 'Own', place: ownLintStaged }

  return hadLintStaged ? { _tag: 'InPlace' } : { _tag: 'Written' }
}

const oxfmtrcSchema = z.looseObject({ ignorePatterns: z.array(z.string()).optional() })

/**
 * Where the project's own lint-staged configuration is, none when it has none or has the one
 * the setup writes: claude-code's runs its own gates, and is the project's to keep.
 */
export const findOwnLintStaged = (
  project: ProjectPort,
  packageJson: PackageJson,
): string | undefined => {
  const written = project.readText(LINT_STAGED_CONFIGURATION_PATH)

  if (written !== undefined && written !== LINT_STAGED_CONFIGURATION)
    return LINT_STAGED_CONFIGURATION_PATH
  const other = OTHER_LINT_STAGED_CONFIGURATION_PATHS.find(
    (path) => project.readText(path) !== undefined,
  )

  if (other !== undefined) return other

  return packageJson['lint-staged'] === undefined ? undefined : "package.json's lint-staged"
}

// A project's own ignore list replaces its base's, so fitness's copy, which the base ignores, would
// be formatted: the list spreads the base's first
const spreadBaseIgnorePatterns = (text: string, base: OxfmtBase): string => {
  const spread = `...(${base.spread}.ignorePatterns ?? []),`

  return text.includes(spread)
    ? text
    : text.replace('ignorePatterns: [', `ignorePatterns: [${spread} `)
}

/** An oxfmt configuration the project holds, kept with its base's ignore patterns; none when it holds none. */
export const keepOxfmtConfiguration = (
  current: string | undefined,
  base: OxfmtBase,
): string | undefined =>
  current === undefined ? undefined : spreadBaseIgnorePatterns(current, base)

/**
 * oxfmt.config.ts: kept when the project has it, so its own ignore list stays, the base's patterns
 * spread into that list when it drops them; else its base with
 * the ignore list carried over from `.prettierignore` (when Prettier read it) and `.oxfmtrc.json`,
 * and CHANGELOG.md in a project released by release-it.
 */
export const planOxfmtConfiguration = (
  project: ProjectPort,
  packageJson: PackageJson,
  base: OxfmtBase = OXFMT_PRESET,
): string => {
  const kept = keepOxfmtConfiguration(project.readText(OXFMT_CONFIGURATION_PATH), base)

  if (kept !== undefined) return kept
  const prettierIgnore = isPrettierIgnoreRead(packageJson)
    ? project.readText('.prettierignore')
    : undefined
  const oxfmtrc = project.readText('.oxfmtrc.json')
  const fromOxfmtrc = (
    oxfmtrc === undefined ? [] : (oxfmtrcSchema.parse(JSON.parse(oxfmtrc)).ignorePatterns ?? [])
  ).map((pattern): IgnoreLine => ({ _tag: 'Entry', pattern }))
  const fromPrettierIgnore = prettierIgnore === undefined ? [] : readPrettierIgnore(prettierIgnore)
  // Before the first release too: the changelog that release writes would fail the next check.
  const releasedByReleaseIt = packageJson.devDependencies?.['release-it'] !== undefined
  const fromRelease: Array<IgnoreLine> = releasedByReleaseIt
    ? [{ _tag: 'Entry', pattern: CHANGELOG_PATH }]
    : []
  const carried = [...fromPrettierIgnore, ...fromOxfmtrc, ...fromRelease].filter(
    (line, index, lines) =>
      line._tag !== 'Entry' ||
      lines.findIndex((other) => other._tag === 'Entry' && other.pattern === line.pattern) ===
        index,
  )

  return createOxfmtConfiguration(carried, base)
}

/**
 * Each CI workflow with its calls of a renamed format script moved to the setup's name, then its
 * `lint` and `format` runs turned into their checks.
 */
export const planWorkflows = (
  project: ProjectPort,
  renames: FormatScriptRenames = new Map(),
): Array<[string, string]> =>
  project
    .listFiles(WORKFLOWS_FOLDER_PATH)
    .filter((name) => name.endsWith('.yml') || name.endsWith('.yaml'))
    .flatMap((name): Array<[string, string]> => {
      const path = `${WORKFLOWS_FOLDER_PATH}/${name}`
      const text = project.readText(path)

      return text === undefined ? [] : [[path, useChecks(renameFormatScriptCalls(text, renames))]]
    })

/**
 * Each git hook, in git's hooks folder or husky's, with its calls of a renamed format script moved
 * to the setup's name; husky's own `_` folder holds no file of the project's.
 */
export const planGitHookCalls = (
  project: ProjectPort,
  renames: FormatScriptRenames,
): Array<[string, string]> =>
  GIT_HOOKS_FOLDER_PATHS.flatMap((folder) =>
    project.listFiles(folder).flatMap((name): Array<[string, string]> => {
      const path = `${folder}/${name}`
      const text = project.readText(path)

      return text === undefined ? [] : [[path, renameFormatScriptCalls(text, renames)]]
    }),
  )

/**
 * The git hooks' plan and every hook file the setup writes: the project's own hooks with their
 * format-script calls moved, then the hooks it writes (husky's moved ones moved likewise), none
 * in a folder that goes.
 */
export const planGitHookFiles = (
  project: ProjectPort,
  repository: RepositoryPort,
  packageJson: PackageJson,
  { optedIn, renames }: { optedIn: boolean; renames: FormatScriptRenames },
): { plan: GitHooksPlan; files: Array<[string, string]> } => {
  const plan = planGitHooks(project, repository, packageJson, optedIn)
  const calls = planGitHookCalls(project, renames).filter(
    ([path]) => !plan.removed.some((folder) => path.startsWith(`${folder}/`)),
  )

  return {
    plan,
    files: [
      ...calls,
      ...plan.files.map(([path, text]): [string, string] => [
        path,
        renameFormatScriptCalls(text, renames),
      ]),
    ],
  }
}

/** The Prettier and ESLint configuration files the project holds, which go. */
export const listOldConfigurations = (project: ProjectPort): Array<string> =>
  [...PRETTIER_CONFIGURATION_PATHS, ...ESLINT_CONFIGURATION_PATHS].filter(
    (path) => project.readText(path) !== undefined,
  )

/**
 * Whether the project lints itself with ESLint: only an ESLint configuration says so; an ignore
 * file or a tsconfig for ESLint alone does not (eslint-config's legacy .eslintignore, its eslint
 * run by rules:check).
 */
export const isLintedByEslint = (removing: Array<string>): boolean =>
  removing.some((path) => path.startsWith('eslint.config.') || path.startsWith('.eslintrc'))

/**
 * Installs what package.json now names, then lints and formats, so the fixes oxlint writes are
 * formatted; stops at a failed install.
 */
export const runSetupScripts = (packageManager: PackageManagerPort): Array<Run> => {
  const install = packageManager.install()

  if (install._tag === 'Failed') return [{ name: 'install', outcome: install }]

  return [
    { name: 'install', outcome: install },
    { name: 'lint', outcome: packageManager.runScript('lint') },
    { name: 'format', outcome: packageManager.runScript('format') },
  ]
}

/**
 * Writes each file whose text differs from the project's, a git hook executable; the paths it
 * wrote.
 */
export const writeChanged = (project: ProjectPort, files: Map<string, string>): Array<string> =>
  [...files].flatMap(([path, text]) => {
    if (project.readText(path) === text) return []
    project.writeText(path, text, { executable: path.startsWith(`${HOOKS_FOLDER_PATH}/`) })

    return [path]
  })
