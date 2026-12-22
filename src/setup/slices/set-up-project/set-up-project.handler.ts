/**
 * Sets a single-package project up, once, from its root, so it formats with oxfmt and lints with
 * oxlint configured from `@thyi/oxc-config`, and leaves it nothing to do by hand: writes the
 * configurations, moves it off Prettier and its own ESLint, adds the scripts and the exact
 * development dependencies, turns CI's `lint` and `format` into their checks, writes the editor's
 * settings and the git hooks, then installs, lints and formats it.
 */
import type { Executable } from '#/core/executable'
import {
  EDITOR_EXTENSIONS_PATH,
  EDITOR_SETTINGS_PATH,
  GITIGNORE_PATH,
  LINT_STAGED_CONFIGURATION_PATH,
  OXFMT_CONFIGURATION_PATH,
  OXLINT_CONFIGURATION_PATH,
  PACKAGE_JSON_PATH,
  TURBO_PATH,
  WORKSPACE_PATH,
} from '#/setup/contracts/project-layout'
import {
  LINT_STAGED_CONFIGURATION,
  type Preset,
  createOxlintConfiguration,
} from '#/setup/domain/configuration-files'
import {
  addOxcRecommendation,
  addOxcSettings,
  reincludeEditorSettings,
} from '#/setup/domain/editor-settings'
import { findFormatScriptRenames } from '#/setup/domain/format-script-names'
import type { GitHooksOutcome } from '#/setup/domain/git-hooks'
import { refuseLoss } from '#/setup/domain/lost-content'
import {
  type SetupVersions,
  choosePreset,
  parsePackageJson,
  updatePackageJson,
} from '#/setup/domain/package-json'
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
import { isWorkspace } from '#/setup/domain/workspace'
import {
  NoPackageJsonError,
  type SetUpProjectError,
  WorkspaceNotSetUpYetError,
} from '#/setup/slices/set-up-project/set-up-project.errors'

export type SetUpProjectInput = {
  versions: SetupVersions
  /** `--lint-staged` (true) or `--no-lint-staged` (false); none keeps what the project chose. */
  lintStaged?: boolean | undefined
  /** `--git-hooks` (true) or `--no-git-hooks` (false); none keeps what the project chose. */
  gitHooks?: boolean | undefined
  /** The paths the owner lets the setup replace or remove, each as a refusal named it. */
  allowed?: ReadonlyArray<string> | undefined
}

export type SetUpProjectAnswer =
  | {
      _tag: 'SetUp'
      preset: Preset
      written: Array<string>
      removed: Array<string>
      lintStaged: LintStagedOutcome
      gitHooks: GitHooksOutcome
      runs: Array<Run>
    }
  | { _tag: 'Refused'; error: SetUpProjectError }

export class SetUpProjectHandler implements Executable<SetUpProjectInput, SetUpProjectAnswer> {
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
  }: SetUpProjectInput): SetUpProjectAnswer {
    const packageJsonText = this.project.readText(PACKAGE_JSON_PATH)

    if (packageJsonText === undefined) return { _tag: 'Refused', error: new NoPackageJsonError() }

    if (isWorkspace(this.project.readText(WORKSPACE_PATH)))
      return { _tag: 'Refused', error: new WorkspaceNotSetUpYetError() }

    const projectPackageJson = parsePackageJson(packageJsonText)
    const packageJson = projectPackageJson.fields
    const preset = choosePreset(packageJson)
    const lintStaged = lintStagedChoice ?? packageJson['oxc-config']?.lintStaged !== false
    const hadLintStaged = this.project.readText(LINT_STAGED_CONFIGURATION_PATH) !== undefined
    const ownLintStaged = findOwnLintStaged(this.project, packageJson)
    const writesLintStaged = lintStaged && ownLintStaged === undefined

    const removing = listOldConfigurations(this.project)
    const removesEslint = isLintedByEslint(removing)
    const formatScriptRenames = findFormatScriptRenames(packageJson.scripts)
    const gitHooksOptedIn = gitHooksChoice ?? packageJson['oxc-config']?.gitHooks !== false
    const gitHooks = planGitHookFiles(this.project, this.repository, packageJson, {
      optedIn: gitHooksOptedIn,
      renames: formatScriptRenames,
    })

    const files = new Map<string, string>([
      [
        OXLINT_CONFIGURATION_PATH,
        createOxlintConfiguration(
          preset,
          this.project.readText(TURBO_PATH) !== undefined,
          readCustomConditions(this.project),
          this.project.readText(OXLINT_CONFIGURATION_PATH),
        ),
      ],
      [OXFMT_CONFIGURATION_PATH, planOxfmtConfiguration(this.project, packageJson)],
      ...(writesLintStaged
        ? [[LINT_STAGED_CONFIGURATION_PATH, LINT_STAGED_CONFIGURATION] as const]
        : []),
      [
        PACKAGE_JSON_PATH,
        updatePackageJson(projectPackageJson, versions, {
          removesEslint,
          lintStaged: writesLintStaged,
          optOuts: { lintStaged: !lintStaged, gitHooks: !gitHooksOptedIn },
          gitHooks: gitHooks.plan.packageChanges,
        }),
      ],
      [EDITOR_SETTINGS_PATH, addOxcSettings(this.project.readText(EDITOR_SETTINGS_PATH))],
      [EDITOR_EXTENSIONS_PATH, addOxcRecommendation(this.project.readText(EDITOR_EXTENSIONS_PATH))],
      [GITIGNORE_PATH, reincludeEditorSettings(this.project.readText(GITIGNORE_PATH))],
      ...planWorkflows(this.project, formatScriptRenames),
      ...gitHooks.files,
      ...planTsconfig(this.project),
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
      preset,
      written,
      removed,
      lintStaged: getLintStagedOutcome(lintStaged, ownLintStaged, hadLintStaged),
      gitHooks: gitHooks.plan.outcome,
      runs: runSetupScripts(this.packageManager),
    }
  }
}
