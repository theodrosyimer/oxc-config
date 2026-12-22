#!/usr/bin/env node
/**
 * The command line, run at the project's root: the folder it runs in is the project. Its words are
 * `COMMAND_LINE` (`setup/contracts/command-line.ts`), which the contract records, and
 * `@thyi/command-line`'s `answerCommandLine` reads a run's words from it and prints its answer. The
 * versions it writes are its own package's: its version, and the tools it is validated with, its own
 * devDependencies.
 */
import { readFileSync } from 'node:fs'

import { type Answer, answerCommandLine } from '@thyi/command-line'
import { z } from 'zod'

import { COMMAND_LINE } from '#/setup/contracts/command-line'
import { WORKSPACE_PATH } from '#/setup/contracts/project-layout'
import type { GitHooksOutcome } from '#/setup/domain/git-hooks'
import type { SetupVersions } from '#/setup/domain/package-json'
import type { LintStagedOutcome, Run } from '#/setup/domain/project-files'
import { isWorkspace } from '#/setup/domain/workspace'
import { GitCliRepository } from '#/setup/infrastructure/git/git-cli-repository'
import { PnpmPackageManager } from '#/setup/infrastructure/pnpm/pnpm-package-manager'
import { NodeProject } from '#/setup/infrastructure/project/node-project'
import {
  SetUpMonorepoHandler,
  type WorkspacePreset,
} from '#/setup/slices/set-up-monorepo/set-up-monorepo.handler'
import { WorkspaceNotSetUpYetError } from '#/setup/slices/set-up-project/set-up-project.errors'
import { SetUpProjectHandler } from '#/setup/slices/set-up-project/set-up-project.handler'

/** This package's own files: `src/cli.ts` and `dist/cli.js` both sit one folder below its root. */
const readOwnFile = (path: string): string =>
  readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

const ownPackageSchema = z.object({
  version: z.string(),
  devDependencies: z.object({
    oxfmt: z.string(),
    oxlint: z.string(),
    'oxlint-tsgolint': z.string(),
    'lint-staged': z.string(),
    typescript: z.string(),
    '@commitlint/cli': z.string(),
  }),
})

const readOwnVersions = (): SetupVersions => {
  const { version, devDependencies } = ownPackageSchema.parse(
    JSON.parse(readOwnFile('package.json')),
  )

  return {
    oxfmt: devDependencies.oxfmt,
    oxlint: devDependencies.oxlint,
    oxlintTsgolint: devDependencies['oxlint-tsgolint'],
    lintStaged: devDependencies['lint-staged'],
    oxcConfig: version,
    typescript: devDependencies.typescript,
    commitlintCli: devDependencies['@commitlint/cli'],
  }
}

const describeLintStaged = (outcome: LintStagedOutcome): string =>
  outcome._tag === 'Own'
    ? `${COMMAND_LINE.lintStaged.Own} ${outcome.place}`
    : COMMAND_LINE.lintStaged[outcome._tag]

const describeGitHooks = (outcome: GitHooksOutcome): Array<string> => {
  const words = COMMAND_LINE.gitHooks

  if (outcome._tag === 'Kept') return [`${words.Kept} ${outcome.place}`]

  if (outcome._tag !== 'Written') return [words[outcome._tag]]

  return [words.Written, ...outcome.removed.map((path) => `${words.Removed}: ${path}`)]
}

/** A run as the answer holds it: a failed one with its problem and its fix. */
const toRunRecord = ({ name, outcome }: Run) =>
  outcome._tag === 'Ran'
    ? { run: `pnpm ${name}`, outcome: 'done' }
    : { run: `pnpm ${name}`, outcome: 'failed', ...COMMAND_LINE.runs[name] }

const describeRun = ({ name, outcome }: Run): string => {
  if (outcome._tag === 'Ran') return `ran pnpm ${name}`
  const { problem, fix } = COMMAND_LINE.runs[name]

  return `${problem}. Fix: ${fix}.`
}

type SetUpValue = {
  presets: Array<WorkspacePreset>
  written: Array<string>
  removed: Array<string>
  lintStaged: LintStagedOutcome
  gitHooks: GitHooksOutcome
  runs: Array<Run>
}

/** The setup's answer: stopped when a run failed, the project set up all the same. */
const answerSetUp = ({
  presets,
  written,
  removed,
  lintStaged,
  gitHooks,
  runs,
}: SetUpValue): Answer<never> => {
  const changes = [
    ...written.map((path) => `wrote ${path}`),
    ...removed.map((path) => `removed ${path}`),
  ]

  return {
    _tag: runs.some(({ outcome }) => outcome._tag === 'Failed') ? 'Stopped' : 'Done',
    value: { presets, written, removed, lintStaged, gitHooks, runs: runs.map(toRunRecord) },
    text: [
      ...presets.map(({ path, preset }) =>
        path === '.' ? `preset: ${preset}` : `preset: ${preset} (${path})`,
      ),
      ...(changes.length > 0 ? changes : [COMMAND_LINE.nothingWritten]),
      describeLintStaged(lintStaged),
      ...describeGitHooks(gitHooks),
      ...runs.map(describeRun),
    ],
  }
}

/** What a pair of options, `--<name>` and `--no-<name>`, asks for; none keeps the project's choice. */
const readChoice = (options: Readonly<Record<string, unknown>>, name: string) => {
  if (options[`no-${name}`] === true) return false

  return options[name] === true ? true : undefined
}

await answerCommandLine(COMMAND_LINE, process.argv.slice(2), {
  'project setup': ({ options }) => {
    const root = process.cwd()
    const project = new NodeProject(root)
    const packageManager = new PnpmPackageManager(root)
    const repository = new GitCliRepository(root)
    const allowed = options['allow-destructive']
    const input = {
      versions: readOwnVersions(),
      lintStaged: readChoice(options, 'lint-staged'),
      gitHooks: readChoice(options, 'git-hooks'),
      allowed: typeof allowed === 'object' ? allowed : [],
    }
    const answer = isWorkspace(project.readText(WORKSPACE_PATH))
      ? new SetUpMonorepoHandler(project, packageManager, repository).execute(input)
      : new SetUpProjectHandler(project, packageManager, repository).execute(input)

    if (answer._tag === 'Refused') {
      // The branch above gives a workspace its own handler: a bug, never the project's fault
      if (answer.error instanceof WorkspaceNotSetUpYetError) throw answer.error
      const { code, problem, fix, paths } = answer.error

      return { _tag: 'Refused', fault: { code, problem, fix, paths } }
    }

    return answerSetUp(
      'presets' in answer ? answer : { ...answer, presets: [{ path: '.', preset: answer.preset }] },
    )
  },
})
