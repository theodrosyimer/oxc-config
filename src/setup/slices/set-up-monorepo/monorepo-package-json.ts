/**
 * The package.json files of a monorepo the setup changes: each workspace holding code gains the
 * lint scripts and the tools it lints with, from the catalog and `packages/config`; the root gains
 * the format scripts (a format script under another name gone, its callers moved), the lint
 * scripts that run every workspace through turbo, the tools, `prepare` and commitlint with the
 * git hooks and the setup's opt-out record, loses Prettier, its own ESLint and husky. Every other
 * field is kept, in the file's order.
 */
import { COMMAND_LINE } from '#/setup/contracts/command-line'
import { findFormatScriptRenames, withoutRenamedScripts } from '#/setup/domain/format-script-names'
import type { GitHooksPackageChanges } from '#/setup/domain/git-hooks'
import {
  ESLINT_PACKAGE,
  type OptOuts,
  PRETTIER_PACKAGE,
  type ProjectPackageJson,
  getOwnRecord,
  sortByKey,
  withoutHookManager,
  withoutPackages,
} from '#/setup/domain/package-json'
import { dependsOnTypeScript6 } from '#/setup/domain/typescript-version'
import { WORKSPACE_SCRIPTS } from '#/setup/slices/set-up-monorepo/config-package'

/** A tool the package already declares keeps its version; a missing one comes from the catalog. */
const addTools = (
  current: Record<string, string> | undefined,
  tools: Record<string, string>,
): Record<string, string> => sortByKey({ ...tools, ...current })

/**
 * A workspace holding code: its lint scripts, `packages/config` and the tools it lints with, no
 * second TypeScript when its dependencies hold TypeScript 6.
 */
export const updateWorkspacePackageJson = (
  { fields, raw }: ProjectPackageJson,
  scope: string,
  catalog: Record<string, string>,
): string =>
  `${JSON.stringify(
    {
      ...raw,
      scripts: { ...fields.scripts, ...WORKSPACE_SCRIPTS },
      devDependencies: addTools(fields.devDependencies, {
        [`${scope}/config`]: 'workspace:*',
        oxlint: 'catalog:',
        'oxlint-tsgolint': 'catalog:',
        ...(!dependsOnTypeScript6(fields.dependencies, catalog) && { typescript: 'catalog:' }),
      }),
    },
    null,
    2,
  )}\n`

export type RootPackageJsonChanges = {
  /** Whether the root's own ESLint goes: it had an ESLint configuration. */
  removesEslint: boolean
  /** Whether lint-staged is the root's to run. */
  lintStaged: boolean
  optOuts: OptOuts
  gitHooks: GitHooksPackageChanges
}

/** The monorepo's root package.json. */
export const updateRootPackageJson = (
  { fields, raw }: ProjectPackageJson,
  scope: string,
  { removesEslint, lintStaged, optOuts, gitHooks }: RootPackageJsonChanges,
): string => {
  // The setup's own record goes, written again below when it stays, as in a single package.
  const leaving = new Set(['oxc-config', 'prettier', ...(removesEslint ? ['eslintConfig'] : [])])
  const kept = Object.fromEntries(Object.entries(raw).filter(([key]) => !leaving.has(key)))
  const devDependencies = withoutHookManager(
    withoutPackages(
      removesEslint
        ? withoutPackages(fields.devDependencies, ESLINT_PACKAGE)
        : fields.devDependencies,
      PRETTIER_PACKAGE,
    ),
    gitHooks,
  )

  return `${JSON.stringify(
    {
      ...kept,
      ...getOwnRecord(fields['oxc-config'], optOuts),
      scripts: {
        ...withoutRenamedScripts(fields.scripts ?? {}, findFormatScriptRenames(fields.scripts)),
        format: COMMAND_LINE.packageScripts.format.command,
        'format:check': COMMAND_LINE.packageScripts['format:check'].command,
        lint: COMMAND_LINE.monorepoScripts.lint.command,
        'lint:check': COMMAND_LINE.monorepoScripts['lint:check'].command,
        ...(gitHooks !== undefined && { prepare: gitHooks.prepare }),
      },
      devDependencies: addTools(devDependencies, {
        [`${scope}/config`]: 'workspace:*',
        // What the root's lint-staged and commitlint configurations import: Node looks for it at the
        // root, never in packages/config
        ...((lintStaged || gitHooks !== undefined) && { '@thyi/oxc-config': 'catalog:' }),
        ...(lintStaged && { 'lint-staged': 'catalog:' }),
        ...(gitHooks !== undefined && { '@commitlint/cli': 'catalog:' }),
        oxfmt: 'catalog:',
        oxlint: 'catalog:',
        'oxlint-tsgolint': 'catalog:',
        typescript: 'catalog:',
      }),
    },
    null,
    2,
  )}\n`
}
