/**
 * The package.json files of a monorepo the setup changes: each workspace holding code gains the
 * lint scripts and the tools it lints with, from the catalog and `packages/config`; the root gains
 * the format scripts (a format script under another name gone, its callers moved), the lint
 * scripts that run every workspace through turbo, and the tools, loses Prettier and its own
 * ESLint. Every other field is kept, in the file's order.
 */
import { COMMAND_LINE } from '#/setup/contracts/command-line'
import { findFormatScriptRenames, withoutRenamedScripts } from '#/setup/domain/format-script-names'
import {
  ESLINT_PACKAGE,
  PRETTIER_PACKAGE,
  type ProjectPackageJson,
  sortByKey,
  withoutPackages,
} from '#/setup/domain/package-json'
import { WORKSPACE_SCRIPTS } from '#/setup/slices/set-up-monorepo/config-package'

/** A tool the package already declares keeps its version; a missing one comes from the catalog. */
const addTools = (
  current: Record<string, string> | undefined,
  tools: Record<string, string>,
): Record<string, string> => sortByKey({ ...tools, ...current })

/** A workspace holding code: its lint scripts, `packages/config` and the tools it lints with. */
export const updateWorkspacePackageJson = (
  { fields, raw }: ProjectPackageJson,
  scope: string,
): string =>
  `${JSON.stringify(
    {
      ...raw,
      scripts: { ...fields.scripts, ...WORKSPACE_SCRIPTS },
      devDependencies: addTools(fields.devDependencies, {
        [`${scope}/config`]: 'workspace:*',
        oxlint: 'catalog:',
        'oxlint-tsgolint': 'catalog:',
        typescript: 'catalog:',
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
}

/** The monorepo's root package.json. */
export const updateRootPackageJson = (
  { fields, raw }: ProjectPackageJson,
  scope: string,
  { removesEslint, lintStaged }: RootPackageJsonChanges,
): string => {
  const leaving = new Set(['prettier', ...(removesEslint ? ['eslintConfig'] : [])])
  const kept = Object.fromEntries(Object.entries(raw).filter(([key]) => !leaving.has(key)))
  const devDependencies = withoutPackages(
    removesEslint
      ? withoutPackages(fields.devDependencies, ESLINT_PACKAGE)
      : fields.devDependencies,
    PRETTIER_PACKAGE,
  )

  return `${JSON.stringify(
    {
      ...kept,
      scripts: {
        ...withoutRenamedScripts(fields.scripts ?? {}, findFormatScriptRenames(fields.scripts)),
        format: COMMAND_LINE.packageScripts.format.command,
        'format:check': COMMAND_LINE.packageScripts['format:check'].command,
        lint: COMMAND_LINE.monorepoScripts.lint.command,
        'lint:check': COMMAND_LINE.monorepoScripts['lint:check'].command,
      },
      devDependencies: addTools(devDependencies, {
        [`${scope}/config`]: 'workspace:*',
        ...(lintStaged && { 'lint-staged': 'catalog:' }),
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
