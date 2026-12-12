#!/usr/bin/env node
/**
 * The command line, run at the project's root: the folder it runs in is the project. Its words are
 * `COMMAND_LINE` (`setup/contracts/command-line.ts`), which the contract records. The versions it
 * writes are its own package's: its version, and the tools it is validated with, its own
 * devDependencies.
 */
import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'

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
import { SetUpMonorepoHandler } from '#/setup/slices/set-up-monorepo/set-up-monorepo.handler'
import { SetUpProjectHandler } from '#/setup/slices/set-up-project/set-up-project.handler'

const USAGE = `usage: ${COMMAND_LINE.program} setup ${COMMAND_LINE.commands.setup.arguments}`

type Outcome = { code: number; lines: Array<string>; stream: 'stdout' | 'stderr' }

const USAGE_ERROR = { code: 2, lines: [USAGE], stream: 'stderr' } as const satisfies Outcome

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

/** The words given, or none when they are no command's. */
const parseWords = ():
  | { lintStaged: boolean | undefined; gitHooks: boolean | undefined }
  | undefined => {
  const parsed = (() => {
    try {
      return parseArgs({
        allowPositionals: true,
        allowNegative: true,
        options: { 'lint-staged': { type: 'boolean' }, 'git-hooks': { type: 'boolean' } },
      })
    } catch {
      return undefined
    }
  })()

  if (parsed === undefined) return undefined
  const [command, ...extra] = parsed.positionals

  if (command !== 'setup' || extra.length > 0) return undefined

  return { lintStaged: parsed.values['lint-staged'], gitHooks: parsed.values['git-hooks'] }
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

const describeRun = ({ name, outcome }: Run): string => {
  if (outcome._tag === 'Ran') return `${COMMAND_LINE.runs.Ran} pnpm ${name}`

  if (name === 'lint') return COMMAND_LINE.runs.LintFailed

  return `pnpm ${name} ${COMMAND_LINE.runs.Failed}\n${outcome.output}`
}

/**
 * The setup's answer as lines: the presets, what it wrote and removed, lint-staged, the git hooks,
 * its runs.
 */
const describe = (
  presetLines: Array<string>,
  answer: {
    written: Array<string>
    removed: Array<string>
    lintStaged: LintStagedOutcome
    gitHooks: GitHooksOutcome
    runs: Array<Run>
  },
): Outcome => {
  const changes = [
    ...answer.written.map((path) => `wrote ${path}`),
    ...answer.removed.map((path) => `removed ${path}`),
  ]

  return {
    code: answer.runs.some((step) => step.outcome._tag === 'Failed') ? 3 : 0,
    lines: [
      ...presetLines,
      ...(changes.length > 0 ? changes : [COMMAND_LINE.nothingWritten]),
      describeLintStaged(answer.lintStaged),
      ...describeGitHooks(answer.gitHooks),
      ...answer.runs.map(describeRun),
    ],
    stream: 'stdout',
  }
}

const run = (): Outcome => {
  const words = parseWords()

  if (words === undefined) return USAGE_ERROR
  const root = process.cwd()
  const project = new NodeProject(root)
  const packageManager = new PnpmPackageManager(root)
  const repository = new GitCliRepository(root)
  const input = {
    versions: readOwnVersions(),
    lintStaged: words.lintStaged,
    gitHooks: words.gitHooks,
  }

  if (isWorkspace(project.readText(WORKSPACE_PATH))) {
    const answer = new SetUpMonorepoHandler(project, packageManager, repository).execute(input)

    return describe(
      answer.presets.map(({ path, preset }) => `preset: ${preset} (${path})`),
      answer,
    )
  }
  const answer = new SetUpProjectHandler(project, packageManager, repository).execute(input)

  if (answer._tag === 'Refused') return { code: 1, lines: [answer.error.message], stream: 'stderr' }

  return describe([`preset: ${answer.preset}`], answer)
}

// The exit code is set, never forced with process.exit, so the output is written whole first.
const { code, lines, stream } = run()
process[stream].write(lines.map((line) => `${line}\n`).join(''))
process.exitCode = code
