/**
 * Sets a pnpm + Turborepo monorepo up, once, from its root, so every workspace holding code lints
 * with oxlint and the whole repository formats with oxfmt, configured from `@thyi/oxc-config`
 * through the monorepo's own `packages/config` (owner, 2026-12-11), and leaves it nothing to do by
 * hand: the configurations in `packages/config`, one per workspace and the root's, the scripts and
 * tools from the catalog, turbo's lint tasks, the root off Prettier and its own ESLint, CI's runs
 * turned into checks, the editor's settings, the git hooks at its root; then installs, lints and
 * formats it.
 */
import type { Executable } from '#/core/executable'
import {
  CONFIG_PACKAGE_PATH,
  EDITOR_EXTENSIONS_PATH,
  EDITOR_SETTINGS_PATH,
  GITIGNORE_PATH,
  LINT_STAGED_CONFIGURATION_PATH,
  OXFMT_CONFIGURATION_PATH,
  OXLINT_CONFIGURATION_PATH,
  PACKAGE_JSON_PATH,
  TURBO_PATH,
  WORKSPACE_FOLDERS,
  WORKSPACE_PATH,
} from '#/setup/contracts/project-layout'
import { LINT_STAGED_CONFIGURATION, type Preset } from '#/setup/domain/configuration-files'
import {
  addOxcRecommendation,
  addOxcSettings,
  reincludeEditorSettings,
} from '#/setup/domain/editor-settings'
import { findFormatScriptRenames } from '#/setup/domain/format-script-names'
import type { GitHooksOutcome } from '#/setup/domain/git-hooks'
import { type DestructiveSetupError, refuseLoss } from '#/setup/domain/lost-content'
import { type SetupVersions, choosePreset, parsePackageJson } from '#/setup/domain/package-json'
import type { PackageManagerPort } from '#/setup/domain/package-manager.port'
import {
  type LintStagedOutcome,
  type Run,
  findOwnLintStaged,
  getLintStagedOutcome,
  isLintedByEslint,
  listOldConfigurations,
  planGitHookFiles,
  planOxfmtConfiguration,
  planWorkflows,
  runSetupScripts,
  writeChanged,
} from '#/setup/domain/project-files'
import type { ProjectPort } from '#/setup/domain/project.port'
import type { RepositoryPort } from '#/setup/domain/repository.port'
import { readCustomConditions } from '#/setup/domain/source-conditions'
import { planTsconfig } from '#/setup/domain/tsconfig-include'
import {
  type WorkspacePackage,
  listWorkspacePackages,
  readCatalog,
  readPackagePatterns,
} from '#/setup/domain/workspace'
import {
  createConfigPackageFiles,
  createRootOxlintConfiguration,
  createWorkspaceOxlintConfiguration,
  updateConfigPackageJson,
} from '#/setup/slices/set-up-monorepo/config-package'
import {
  updateRootPackageJson,
  updateWorkspacePackageJson,
} from '#/setup/slices/set-up-monorepo/monorepo-package-json'
import { addLintTasks, addToCatalog } from '#/setup/slices/set-up-monorepo/workspace-files'

export type SetUpMonorepoInput = {
  versions: SetupVersions
  /** `--lint-staged` (true) or `--no-lint-staged` (false); none keeps what the project chose. */
  lintStaged?: boolean | undefined
  /** `--git-hooks` (true) or `--no-git-hooks` (false); none keeps what the project chose. */
  gitHooks?: boolean | undefined
  /** The paths the owner lets the setup replace or remove, each as a refusal named it. */
  allowed?: ReadonlyArray<string> | undefined
}

/** The preset each workspace holding code lints with, `packages/config` among them. */
export type WorkspacePreset = { path: string; preset: Preset }

export type SetUpMonorepoAnswer =
  | {
      _tag: 'SetUp'
      presets: Array<WorkspacePreset>
      written: Array<string>
      removed: Array<string>
      lintStaged: LintStagedOutcome
      gitHooks: GitHooksOutcome
      runs: Array<Run>
    }
  | { _tag: 'Refused'; error: DestructiveSetupError }

const SCOPE = /^(@[^/]+)\//

export class SetUpMonorepoHandler implements Executable<SetUpMonorepoInput, SetUpMonorepoAnswer> {
  private readonly project: ProjectPort
  private readonly packageManager: PackageManagerPort
  private readonly repository: RepositoryPort

  constructor(
    project: ProjectPort,
    packageManager: PackageManagerPort,
    repository: RepositoryPort,
  ) {
    this.project = project
    this.packageManager = packageManager
    this.repository = repository
  }

  execute({
    versions,
    lintStaged: lintStagedChoice,
    gitHooks: gitHooksChoice,
    allowed,
  }: SetUpMonorepoInput): SetUpMonorepoAnswer {
    const workspaceText = this.project.readText(WORKSPACE_PATH) ?? ''
    const rootPackageJson = parsePackageJson(this.project.readText(PACKAGE_JSON_PATH) ?? '{}')
    const root = rootPackageJson.fields
    const packages = listWorkspacePackages(this.project, readPackagePatterns(workspaceText))
    const catalog = readCatalog(workspaceText)
    const scope = this.getScope(root.name, packages)
    const turboText = this.project.readText(TURBO_PATH)
    const configPackageJson = `${CONFIG_PACKAGE_PATH}/package.json`

    const presets = [
      { path: CONFIG_PACKAGE_PATH, preset: 'defaultConfig' as const },
      ...packages
        .filter(({ folder }) => folder !== CONFIG_PACKAGE_PATH && this.holdsCode(folder))
        .map(({ folder, packageJsonText }) => ({
          path: folder,
          preset: choosePreset(parsePackageJson(packageJsonText).fields),
          packageJsonText,
        })),
    ].sort((left, right) => (left.path < right.path ? -1 : 1))
    const workspaces = presets.flatMap((workspace) =>
      'packageJsonText' in workspace ? [workspace] : [],
    )

    const lintStaged = lintStagedChoice ?? root['oxc-config']?.lintStaged !== false
    const hadLintStaged = this.project.readText(LINT_STAGED_CONFIGURATION_PATH) !== undefined
    const ownLintStaged = findOwnLintStaged(this.project, root)
    const writesLintStaged = lintStaged && ownLintStaged === undefined
    const removing = listOldConfigurations(this.project)
    const formatScriptRenames = findFormatScriptRenames(root.scripts)
    const gitHooksOptedIn = gitHooksChoice ?? root['oxc-config']?.gitHooks !== false
    const gitHooks = planGitHookFiles(this.project, this.repository, root, {
      optedIn: gitHooksOptedIn,
      renames: formatScriptRenames,
    })

    const files = new Map<string, string>([
      ...createConfigPackageFiles(
        scope,
        turboText !== undefined,
        this.project.readText(`${CONFIG_PACKAGE_PATH}/tsconfig.json`) !== undefined,
        readCustomConditions(this.project, this.getPackageFolders(packages)),
        (path) => this.project.readText(path),
      ),
      [configPackageJson, updateConfigPackageJson(this.project.readText(configPackageJson), scope)],
      ...workspaces.flatMap(({ path, preset, packageJsonText }): Array<[string, string]> => [
        [`${path}/${OXLINT_CONFIGURATION_PATH}`, createWorkspaceOxlintConfiguration(scope, preset)],
        [
          `${path}/${PACKAGE_JSON_PATH}`,
          updateWorkspacePackageJson(parsePackageJson(packageJsonText), scope, catalog),
        ],
        ...planTsconfig(this.project, path),
      ]),
      [
        OXLINT_CONFIGURATION_PATH,
        createRootOxlintConfiguration(scope, this.project.readText(OXLINT_CONFIGURATION_PATH)),
      ],
      [
        OXFMT_CONFIGURATION_PATH,
        planOxfmtConfiguration(this.project, root, {
          importLine: `import config from '${scope}/config/oxfmt'`,
          spread: 'config',
        }),
      ],
      ...(writesLintStaged
        ? [[LINT_STAGED_CONFIGURATION_PATH, LINT_STAGED_CONFIGURATION] as const]
        : []),
      [
        PACKAGE_JSON_PATH,
        updateRootPackageJson(rootPackageJson, scope, {
          removesEslint: isLintedByEslint(removing),
          lintStaged: writesLintStaged,
          optOuts: { lintStaged: !lintStaged, gitHooks: !gitHooksOptedIn },
          gitHooks: gitHooks.plan.packageChanges,
        }),
      ],
      [WORKSPACE_PATH, addToCatalog(workspaceText, versions)],
      ...(turboText === undefined ? [] : [[TURBO_PATH, addLintTasks(turboText)] as const]),
      [EDITOR_SETTINGS_PATH, addOxcSettings(this.project.readText(EDITOR_SETTINGS_PATH))],
      [EDITOR_EXTENSIONS_PATH, addOxcRecommendation(this.project.readText(EDITOR_EXTENSIONS_PATH))],
      [GITIGNORE_PATH, reincludeEditorSettings(this.project.readText(GITIGNORE_PATH))],
      ...planWorkflows(this.project, formatScriptRenames),
      ...gitHooks.files,
      ...planTsconfig(this.project, '.', WORKSPACE_FOLDERS),
    ])

    const loss = refuseLoss(
      this.project,
      { files, removing },
      { lintStaged: lintStagedChoice, gitHooks: gitHooksChoice, allowed },
    )

    if (loss !== undefined) return { _tag: 'Refused', error: loss }

    const written = writeChanged(this.project, files)

    const removed = [...removing, ...gitHooks.plan.removed]

    for (const path of removed) this.project.removePath(path)

    return {
      _tag: 'SetUp',
      presets: presets.map(({ path, preset }) => ({ path, preset })),
      written,
      removed,
      lintStaged: getLintStagedOutcome(lintStaged, ownLintStaged, hadLintStaged),
      gitHooks: gitHooks.plan.outcome,
      runs: runSetupScripts(this.packageManager),
    }
  }

  /**
   * The workspace scope (`@acme`): the one the workspaces' names already carry, else the root's
   * name made one.
   */
  getScope(rootName: string | undefined, packages: Array<WorkspacePackage>): string {
    const carried = packages
      .map(({ packageJsonText }) => SCOPE.exec(parsePackageJson(packageJsonText).fields.name ?? ''))
      .find((match) => match !== null)?.[1]

    return carried ?? `@${rootName ?? 'repo'}`
  }

  /** The workspaces' folders by package name, a workspace with no name left out. */
  getPackageFolders(packages: Array<WorkspacePackage>): Map<string, string> {
    return new Map(
      packages.flatMap(({ folder, packageJsonText }): Array<[string, string]> => {
        const { name } = parsePackageJson(packageJsonText).fields

        return name === undefined ? [] : [[name, folder]]
      }),
    )
  }

  /** Whether a workspace holds code to lint: a `src` folder, or a tsconfig.json. */
  holdsCode(folder: string): boolean {
    return (
      this.project.listFolders(folder).includes('src') ||
      this.project.readText(`${folder}/tsconfig.json`) !== undefined
    )
  }
}
