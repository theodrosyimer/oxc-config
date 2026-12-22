/**
 * What a run would lose of what the project wrote: a configuration it replaces or removes, a script
 * or a setting it writes over. The setup refuses it whole, writing nothing, until the owner allows
 * each path (the CLI design note's §5). What only moves is no loss: husky's hooks, the entries of
 * `.prettierignore`, a format script under another name, an ignore list's own entries.
 */
import { isDeepStrictEqual } from 'node:util'

import { z } from 'zod'

import { COMMAND_LINE } from '#/setup/contracts/command-line'
import {
  CONFIG_PACKAGE_PATH,
  EDITOR_SETTINGS_PATH,
  OXLINT_CONFIGURATION_PATH,
  PACKAGE_JSON_PATH,
  WORKSPACE_FOLDERS,
} from '#/setup/contracts/project-layout'
import { readSetupShape } from '#/setup/domain/oxlint-configuration-shape'
import type { ProjectPort } from '#/setup/domain/project.port'

/** A word as a shell reads it back. */
const quoteWord = (word: string): string =>
  /^[\w./@:=#-]+$/.test(word) ? word : `'${word.replaceAll("'", String.raw`'\''`)}'`

/** The setup would replace or remove what the project wrote: the owner allows each by its path. */
export class DestructiveSetupError extends Error {
  readonly code = 'destructive-action'
  readonly problem: string
  readonly fix: string
  readonly paths: ReadonlyArray<string>

  /**
   * @param paths - The paths refused.
   * @param words - The whole command that allows every path the run would lose.
   */
  constructor(paths: ReadonlyArray<string>, words: ReadonlyArray<string>) {
    const problem = `the setup would replace or remove ${paths.join(', ')}, which the project wrote`
    super(problem)
    this.problem = problem
    this.fix = [COMMAND_LINE.run, ...words.map(quoteWord)].join(' ')
    this.paths = paths
  }
}

const recordSchema = z.record(z.string(), z.unknown())

const readRecord = (value: unknown): Record<string, unknown> =>
  recordSchema.safeParse(value).data ?? {}

const parseRecord = (text: string): Record<string, unknown> => readRecord(JSON.parse(text))

/** One step of a JSON Pointer (RFC 6901, §3). */
const toStep = (key: string): string => key.replaceAll('~', '~0').replaceAll('/', '~1')

/** Every command the setup writes under a script's name, in a single package or a monorepo. */
const getOwnCommands = (name: string): Array<string> =>
  [COMMAND_LINE.packageScripts, COMMAND_LINE.monorepoScripts].flatMap((scripts) =>
    Object.entries<{ command: string }>(scripts).flatMap(([script, { command }]) =>
      script === name ? [command] : [],
    ),
  )

/** `oxfmt .` runs what `oxfmt` runs: the folder it is given is its default. */
const withoutDefaultFolder = (command: string): string => command.trim().replace(/ \.$/, '')

/** The keys of a package.json's object whose value the setup writes over. */
const findReplacedKeys = (
  current: Record<string, unknown>,
  updated: Record<string, unknown>,
  key: string,
  isOwn: (name: string, value: unknown) => boolean,
): Array<string> => {
  const after = readRecord(updated[key])

  return Object.entries(readRecord(current[key]))
    .filter(
      ([name, value]) =>
        after[name] !== undefined && !isDeepStrictEqual(after[name], value) && !isOwn(name, value),
    )
    .map(([name]) => `/${key}/${toStep(name)}`)
}

const isOwnScript = (name: string, command: unknown): boolean =>
  // Every other script only has its calls moved: a renamed format script's, tsc's
  !Object.hasOwn(COMMAND_LINE.packageScripts, name) ||
  (typeof command === 'string' && getOwnCommands(name).includes(withoutDefaultFolder(command)))

/** The configurations a package.json holds in a key of its own, which go. */
const CONFIGURATION_KEYS = ['prettier', 'eslintConfig']

const findLostInPackageJson = (path: string, before: string, after: string): Array<string> => {
  const current = parseRecord(before)
  const updated = parseRecord(after)

  return [
    ...CONFIGURATION_KEYS.filter(
      (key) => current[key] !== undefined && updated[key] === undefined,
    ).map((key) => `/${key}`),
    ...findReplacedKeys(current, updated, 'scripts', isOwnScript),
    ...findReplacedKeys(current, updated, 'exports', () => false),
  ].map((pointer) => `${path}#${pointer}`)
}

const EDITOR_ACTIONS = 'editor.codeActionsOnSave'

/** The editor's settings written over; its actions on save are joined, never replaced. */
const findLostInEditorSettings = (before: string, after: string): Array<string> => {
  const updated = parseRecord(after)

  return Object.entries(parseRecord(before))
    .filter(([key, value]) => key !== EDITOR_ACTIONS && !isDeepStrictEqual(updated[key], value))
    .map(([key]) => `${EDITOR_SETTINGS_PATH}#/${toStep(key)}`)
}

const isOxlintConfiguration = (path: string): boolean =>
  path === OXLINT_CONFIGURATION_PATH ||
  path.endsWith(`/${OXLINT_CONFIGURATION_PATH}`) ||
  (path.startsWith(`${CONFIG_PACKAGE_PATH}/oxlint/`) && path.endsWith('.js'))

/** A configuration in no shape the setup writes, or whose own ignore list the new one lacks. */
const isOxlintConfigurationLost = (before: string, after: string): boolean => {
  const shape = readSetupShape(before, WORKSPACE_FOLDERS)

  if (shape === undefined) return true

  return shape.ownIgnorePatterns !== undefined && !after.includes(shape.ownIgnorePatterns)
}

const findLostInFile = (path: string, before: string, after: string): Array<string> => {
  if (path === PACKAGE_JSON_PATH || path.endsWith(`/${PACKAGE_JSON_PATH}`))
    return findLostInPackageJson(path, before, after)

  if (path === EDITOR_SETTINGS_PATH) return findLostInEditorSettings(before, after)

  if (isOxlintConfiguration(path)) return isOxlintConfigurationLost(before, after) ? [path] : []

  // The types beside packages/config's configurations: every other file only gains or moves
  return path.startsWith(`${CONFIG_PACKAGE_PATH}/`) && path.endsWith('.d.ts') ? [path] : []
}

/** What `.oxfmtrc.json` holds beside the ignore list carried into `oxfmt.config.ts`. */
const holdsOxfmtOptions = (text: string): boolean =>
  Object.keys(parseRecord(text)).some((key) => key !== 'ignorePatterns' && key !== '$schema')

/** Whether removing a formatter's or ESLint's file loses what it says. */
const isRemovalLoss = (project: ProjectPort, path: string): boolean => {
  if (path === '.prettierignore') return false

  return path !== '.oxfmtrc.json' || holdsOxfmtOptions(project.readText(path) ?? '{}')
}

/** What a run is about to write and remove. */
export type PlannedChanges = {
  files: ReadonlyMap<string, string>
  /** The formatter's and ESLint's files that go. */
  removing: ReadonlyArray<string>
}

/** Each path a run would lose, an entry inside a file by its JSON Pointer, in the run's order. */
export const findLostContent = (
  project: ProjectPort,
  { files, removing }: PlannedChanges,
): Array<string> => [
  ...removing.filter((path) => isRemovalLoss(project, path)),
  ...[...files].flatMap(([path, after]) => {
    const before = project.readText(path)

    return before === undefined || before === after ? [] : findLostInFile(path, before, after)
  }),
]

/** The options of a run its refusal's fix repeats. */
export type RunOptions = {
  lintStaged?: boolean | undefined
  gitHooks?: boolean | undefined
  /** The paths the owner lets the setup replace or remove. */
  allowed?: ReadonlyArray<string> | undefined
}

const toWord = (name: string, choice: boolean | undefined): Array<string> => {
  if (choice === undefined) return []

  return [choice ? `--${name}` : `--no-${name}`]
}

/** The refusal of a run that would lose a path the owner did not allow; none when it loses none. */
export const refuseLoss = (
  project: ProjectPort,
  changes: PlannedChanges,
  { lintStaged, gitHooks, allowed = [] }: RunOptions,
): DestructiveSetupError | undefined => {
  const lost = findLostContent(project, changes)
  const refused = lost.filter((path) => !allowed.includes(path))

  if (refused.length === 0) return undefined

  return new DestructiveSetupError(refused, [
    ...toWord('lint-staged', lintStaged),
    ...toWord('git-hooks', gitHooks),
    ...lost.flatMap((path) => ['--allow-destructive', path]),
  ])
}
