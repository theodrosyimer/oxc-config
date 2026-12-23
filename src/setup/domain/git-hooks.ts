/**
 * The project's git hooks, in git's own hooks folder (owner, 2026-12-11: they move here from
 * release-it-config's setup, since every project runs this one): lint-staged before a commit,
 * commitlint with the commitlint preset on its message. A project on husky (no longer maintained)
 * moves off it, its hooks kept as written; another tool's hooks are left alone; a hook
 * release-it-config's setup wrote is this setup's own, replaced by the one it writes.
 */
import {
  COMMITLINT_CONFIGURATION_PATH,
  COMMIT_MESSAGE_HOOK_PATH,
  HOOKS_FOLDER_PATH,
  HUSKY_FOLDER_PATH,
  OTHER_COMMITLINT_CONFIGURATION_PATHS,
  OTHER_HOOK_MANAGER_PATHS,
  PRE_COMMIT_HOOK_PATH,
} from '#/setup/contracts/project-layout'
import type { PackageJson } from '#/setup/domain/package-json'
import type { ProjectPort } from '#/setup/domain/project.port'
import type { RepositoryPort } from '#/setup/domain/repository.port'

const createPreCommitHook = (lintStagedCommand: string): string =>
  [
    '# lint-staged formats and lints the staged files, as lint-staged.config.mjs says; a project',
    '# that opted out of lint-staged commits without it.',
    "# Written by oxc-config setup; the project's own to change.",
    `if [ -x node_modules/.bin/lint-staged ]; then ${lintStagedCommand}; fi`,
    '',
  ].join('\n')

/**
 * It exits when lint-staged fails: a hook's status is its last command's, so a line the project
 * adds below would else let the commit through.
 */
export const PRE_COMMIT_HOOK = createPreCommitHook('pnpm exec lint-staged || exit 1')

/** The hook this setup wrote up to 5.0.2, which a line below it made ignore a failing lint-staged. */
const PRE_COMMIT_HOOK_IGNORING_FAILURE = createPreCommitHook('pnpm exec lint-staged')

export const COMMIT_MESSAGE_HOOK = [
  "# commitlint refuses a message @thyi/oxc-config's commitlint preset refuses: only the commit",
  "# types the release knows, and the owner's header and body rules.",
  "# Written by oxc-config setup; the project's own to change.",
  'pnpm exec commitlint --edit "$1"',
  '',
].join('\n')

export const COMMITLINT_CONFIGURATION = "export { default } from '@thyi/oxc-config/commitlint'\n"

/** The folder husky 9 points git's `core.hooksPath` at: a project whose hooks are husky's. */
const HUSKY_HOOKS_PATH = '.husky/_'

/** The line every hook release-it-config's setup wrote carries, in each of its versions. */
const RELEASE_IT_CONFIG_MARK = "# Written by release-it-config setup; the project's own to change."

/**
 * Each file release-it-config's setup wrote, as it wrote it, in each of its versions (its
 * `git-hooks.ts` at `38ce6f4`, `a390e94`, `682125f` and `a421131`): its first pre-commit hook, the
 * later one, its commit-msg hook and its commitlint configuration.
 */
const RELEASE_IT_CONFIG_FILES = new Set([
  [
    "# lint-staged formats and lints the staged files with the project's lint-staged.config.js,",
    '# which `oxc-config setup` writes; a project without one commits without it.',
    RELEASE_IT_CONFIG_MARK,
    'if [ -f lint-staged.config.js ]; then pnpm exec lint-staged; fi',
    '',
  ].join('\n'),
  [
    '# lint-staged formats and lints the staged files, as its configuration says (oxc-config setup',
    '# installs it with its configuration); a project without lint-staged commits without it.',
    RELEASE_IT_CONFIG_MARK,
    'if [ -x node_modules/.bin/lint-staged ]; then pnpm exec lint-staged; fi',
    '',
  ].join('\n'),
  [
    '# commitlint refuses a message the shared commitlint configuration refuses: only the commit',
    "# types the release knows, and the owner's header and body rules.",
    RELEASE_IT_CONFIG_MARK,
    'pnpm exec commitlint --edit "$1"',
    '',
  ].join('\n'),
  "export default { extends: ['./node_modules/@thyi/release-it-config/commitlint.config.js'] }\n",
])

/**
 * Whether release-it-config's setup wrote the text as it stands: this setup's own since the hooks
 * moved here. A file the project changed afterwards, its mark line still in it, is the project's
 * (contract's pre-commit hook, its contract checks added after release-it-config's lines).
 */
const isWrittenByReleaseItConfig = (text: string): boolean => RELEASE_IT_CONFIG_FILES.has(text)

/** What points git at the hooks folder: one command, run by `prepare` at every install. */
const ENABLE_HOOKS = `git config core.hooksPath ${HOOKS_FOLDER_PATH}`

/** `prepare` pointing git at the hooks folder, after what the project's own `prepare` does. */
export const getPrepareScript = (current: string | undefined): string => {
  const kept = (current ?? '')
    .split('&&')
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && part !== 'husky')

  return kept.includes(ENABLE_HOOKS) ? kept.join(' && ') : [...kept, ENABLE_HOOKS].join(' && ')
}

/** The project's git hooks: another tool's, kept; written; already in place; or opted out. */
export type GitHooksOutcome =
  | { _tag: 'Kept'; place: string }
  | { _tag: 'Written'; written: Array<string>; removed: Array<string> }
  | { _tag: 'InPlace' }
  | { _tag: 'OptedOut' }

/** What the hooks need in package.json; none when the setup writes no hook. */
export type GitHooksPackageChanges = { prepare: string } | undefined

export type GitHooksPlan = {
  outcome: GitHooksOutcome
  files: Array<[string, string]>
  removed: Array<string>
  packageChanges: GitHooksPackageChanges
}

/** Another tool that manages the project's git hooks, by where it shows, or none. */
const findOtherHookManager = (
  project: ProjectPort,
  hooksPath: string | undefined,
  packageJson: PackageJson,
): string | undefined => {
  if (hooksPath !== undefined && hooksPath !== HUSKY_HOOKS_PATH && hooksPath !== HOOKS_FOLDER_PATH)
    return `git's core.hooksPath (${hooksPath})`
  const file = OTHER_HOOK_MANAGER_PATHS.find((path) => project.readText(path) !== undefined)

  if (file !== undefined) return file

  return packageJson['simple-git-hooks'] === undefined
    ? undefined
    : "package.json's simple-git-hooks"
}

/** Whether the project holds a commitlint configuration of its own, which is kept. */
const hasOwnCommitlintConfiguration = (project: ProjectPort): boolean => {
  const current = project.readText(COMMITLINT_CONFIGURATION_PATH)

  return (
    (current !== undefined &&
      current !== COMMITLINT_CONFIGURATION &&
      !isWrittenByReleaseItConfig(current)) ||
    OTHER_COMMITLINT_CONFIGURATION_PATHS.some((path) => project.readText(path) !== undefined)
  )
}

/** The project's pre-commit hook with this setup's older lines replaced; none when it has none. */
const planPreCommitHookRepair = (project: ProjectPort): Array<[string, string]> => {
  const current = project.readText(PRE_COMMIT_HOOK_PATH)

  return current?.includes(PRE_COMMIT_HOOK_IGNORING_FAILURE) === true
    ? [[PRE_COMMIT_HOOK_PATH, current.replace(PRE_COMMIT_HOOK_IGNORING_FAILURE, PRE_COMMIT_HOOK)]]
    : []
}

/**
 * The project's git hooks: none when it opted out; another tool's, kept; else git's own hooks
 * folder, each file written when the project lacks it or release-it-config's setup wrote it, this
 * setup's older pre-commit lines replaced with the project's own kept around them,
 * husky's hooks moved there as written and husky's folder removed.
 */
export const planGitHooks = (
  project: ProjectPort,
  repository: RepositoryPort,
  packageJson: PackageJson,
  optedIn: boolean,
): GitHooksPlan => {
  const none = { files: [], removed: [], packageChanges: undefined }

  if (!optedIn) return { outcome: { _tag: 'OptedOut' }, ...none }
  const hooksPath = repository.findHooksPath()
  const otherManager = findOtherHookManager(project, hooksPath, packageJson)

  if (otherManager !== undefined) return { outcome: { _tag: 'Kept', place: otherManager }, ...none }
  // Husky's hooks move to git's hooks folder as written, but for the ones release-it-config wrote.
  const huskyHooks = project
    .listFiles(HUSKY_FOLDER_PATH)
    .flatMap((name): Array<[string, string]> => {
      const text = project.readText(`${HUSKY_FOLDER_PATH}/${name}`) ?? ''

      return isWrittenByReleaseItConfig(text) ? [] : [[`${HOOKS_FOLDER_PATH}/${name}`, text]]
    })
  const onHusky = project.listFiles(HUSKY_FOLDER_PATH).length > 0 || hooksPath === HUSKY_HOOKS_PATH
  const candidates: Array<[string, string]> = [
    ...huskyHooks,
    [PRE_COMMIT_HOOK_PATH, PRE_COMMIT_HOOK],
    [COMMIT_MESSAGE_HOOK_PATH, COMMIT_MESSAGE_HOOK],
    ...(hasOwnCommitlintConfiguration(project)
      ? []
      : [[COMMITLINT_CONFIGURATION_PATH, COMMITLINT_CONFIGURATION] satisfies [string, string]]),
  ]
  const missing = candidates.filter(([path, text], index) => {
    const current = project.readText(path)

    return (
      candidates.findIndex(([other]) => other === path) === index &&
      (current === undefined || (isWrittenByReleaseItConfig(current) && current !== text))
    )
  })
  const files = [...planPreCommitHookRepair(project), ...missing]
  const removed = onHusky ? [HUSKY_FOLDER_PATH] : []

  return {
    outcome:
      files.length > 0 || removed.length > 0
        ? { _tag: 'Written', written: files.map(([path]) => path), removed }
        : { _tag: 'InPlace' },
    files,
    removed,
    packageChanges: { prepare: getPrepareScript(packageJson.scripts?.['prepare']) },
  }
}
