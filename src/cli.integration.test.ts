/**
 * The command line as a project runs it, in a scratch project: what it prints and where, and the
 * exit code it answers with, as `COMMAND_LINE` promises. The real `pnpm` is replaced on the PATH by
 * a stand-in that only logs, so the runs it starts take no network and install nothing.
 */
import { spawnSync } from 'node:child_process'
import { chmodSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'
import { z } from 'zod'

import { COMMAND_LINE } from '#/setup/contracts/command-line'
import {
  type ScratchProject,
  createPackageJsonFixture,
  createScratchProjectFixture,
} from '#/setup/infrastructure/project/scratch-project.fixture'

const CLI = resolve(import.meta.dirname, 'cli.ts')

const scratches: Array<ScratchProject> = []

afterEach(() => {
  for (const scratch of scratches.splice(0)) scratch.remove()
})

const createScratch = (files: Record<string, string>): ScratchProject => {
  const scratch = createScratchProjectFixture(files)
  scratches.push(scratch)

  return scratch
}

/**
 * The command line run at the scratch project's root, a stand-in `pnpm` first on the PATH: it
 * logs each call and fails `pnpm run <script>` for each script `failing` names.
 */
const runCommandLine = (
  scratch: ScratchProject,
  words: Array<string>,
  failing: Array<string> = [],
) => {
  const bin = join(scratch.root, '.stand-in-bin')
  scratch.project.writeText(
    '.stand-in-bin/pnpm',
    [
      '#!/bin/sh',
      `echo "$*" >> "${join(bin, 'calls.log')}"`,
      ...failing.map((script) => `if [ "$1 $2" = "run ${script}" ]; then exit 1; fi`),
      'exit 0',
      '',
    ].join('\n'),
  )
  chmodSync(join(bin, 'pnpm'), 0o755)
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    ['--conditions=@repo/source', CLI, ...words],
    {
      cwd: scratch.root,
      encoding: 'utf8',
      env: { ...process.env, PATH: `${bin}:${process.env['PATH'] ?? ''}` },
    },
  )
  scratch.project.removePath('.stand-in-bin')

  return { status, lines: stdout.split('\n').filter((line) => line.length > 0), stderr }
}

const ownRecordSchema = z.looseObject({
  'oxc-config': z.looseObject({ lintStaged: z.boolean(), gitHooks: z.boolean() }).optional(),
})

const USAGE = `usage: ${COMMAND_LINE.program} setup ${COMMAND_LINE.commands.setup.arguments}\n`

describe('oxc-config/setup/set-up-project', () => {
  describe('Scenario: An unknown option is a usage error of the command line', () => {
    it('exits 2 with the usage on standard error and writes nothing', () => {
      const scratch = createScratch({ 'package.json': createPackageJsonFixture() })

      const { status, lines, stderr } = runCommandLine(scratch, ['setup', '--frobnicate'])

      expect({ status, lines, stderr, files: scratch.project.listFiles('.') }).toEqual({
        status: 2,
        lines: [],
        stderr: USAGE,
        files: ['package.json'],
      })
    })
  })

  describe('Scenario: No command is a usage error', () => {
    it('exits 2 with the usage on standard error and writes nothing', () => {
      const scratch = createScratch({ 'package.json': createPackageJsonFixture() })

      const { status, lines, stderr } = runCommandLine(scratch, [])

      expect({ status, lines, stderr, files: scratch.project.listFiles('.') }).toEqual({
        status: 2,
        lines: [],
        stderr: USAGE,
        files: ['package.json'],
      })
    })
  })

  describe('Scenario: An unknown command is a usage error', () => {
    it('exits 2 with the usage on standard error and writes nothing', () => {
      const scratch = createScratch({ 'package.json': createPackageJsonFixture() })

      const { status, lines, stderr } = runCommandLine(scratch, ['install'])

      expect({ status, lines, stderr, files: scratch.project.listFiles('.') }).toEqual({
        status: 2,
        lines: [],
        stderr: USAGE,
        files: ['package.json'],
      })
    })
  })

  describe('Scenario: An argument setup does not take is a usage error', () => {
    it('exits 2 with the usage on standard error and writes nothing', () => {
      const scratch = createScratch({ 'package.json': createPackageJsonFixture() })

      const { status, lines, stderr } = runCommandLine(scratch, ['setup', 'now'])

      expect({ status, lines, stderr, files: scratch.project.listFiles('.') }).toEqual({
        status: 2,
        lines: [],
        stderr: USAGE,
        files: ['package.json'],
      })
    })
  })

  describe("Scenario: The setup's answer, as the command line prints it", () => {
    it('prints the preset, each file written and removed, lint-staged, the git hooks and each run', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture(),
        '.prettierrc.json': '{}\n',
      })

      const { status, lines } = runCommandLine(scratch, ['setup'])

      expect({ status, lines }).toEqual({
        status: 0,
        lines: [
          'preset: defaultConfig',
          'wrote oxlint.config.ts',
          'wrote oxfmt.config.ts',
          'wrote lint-staged.config.mjs',
          'wrote package.json',
          'wrote .vscode/settings.json',
          'wrote .vscode/extensions.json',
          'wrote .gitignore',
          'wrote .githooks/pre-commit',
          'wrote .githooks/commit-msg',
          'wrote commitlint.config.mjs',
          'removed .prettierrc.json',
          COMMAND_LINE.lintStaged.Written,
          COMMAND_LINE.gitHooks.Written,
          `${COMMAND_LINE.runs.Ran} pnpm install`,
          `${COMMAND_LINE.runs.Ran} pnpm lint`,
          `${COMMAND_LINE.runs.Ran} pnpm format`,
        ],
      })
    })
  })

  describe("Scenario: The command line's options reach the setup", () => {
    it('records both opt-outs in package.json', () => {
      const scratch = createScratch({ 'package.json': createPackageJsonFixture() })

      runCommandLine(scratch, ['setup', '--no-lint-staged', '--no-git-hooks'])

      expect(
        ownRecordSchema.parse(JSON.parse(scratch.project.readText('package.json') ?? '{}'))[
          'oxc-config'
        ],
      ).toEqual({ lintStaged: false, gitHooks: false })
    })
  })

  describe('Scenario: Lint problems --fix could not fix', () => {
    it('exits 3, its answer naming pnpm lint:check', () => {
      const scratch = createScratch({ 'package.json': createPackageJsonFixture() })

      const { status, lines } = runCommandLine(scratch, ['setup'], ['lint'])

      expect({ status, lintLine: lines.includes(COMMAND_LINE.runs.LintFailed) }).toEqual({
        status: 3,
        lintLine: true,
      })
    })
  })

  describe('Scenario: No package.json', () => {
    it('exits 1, the refusal on standard error', () => {
      const scratch = createScratch({ 'README.md': '# acme\n' })

      const { status, lines, stderr } = runCommandLine(scratch, ['setup'])

      expect({ status, lines, stderr }).toEqual({
        status: 1,
        lines: [],
        stderr: 'no package.json: run the setup at the root of a Node project\n',
      })
    })
  })
})

describe('oxc-config/setup/set-up-monorepo', () => {
  describe("Scenario: A monorepo's answer, as the command line prints it", () => {
    it('prints one preset line per workspace holding code, before what it wrote', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({ name: 'acme', private: true }),
        'pnpm-workspace.yaml': "packages:\n  - 'packages/*'\n  - 'apps/*'\n",
        'packages/core/package.json': createPackageJsonFixture({ name: '@acme/core' }),
        'packages/core/src/index.ts': 'export const core = 1\n',
        'apps/web/package.json': createPackageJsonFixture({
          name: '@acme/web',
          dependencies: { react: '19.3.0' },
        }),
        'apps/web/src/main.tsx': 'export const main = 1\n',
      })

      const { status, lines } = runCommandLine(scratch, ['setup'])

      expect({ status, head: lines.slice(0, 4) }).toEqual({
        status: 0,
        head: [
          'preset: reactWebConfig (apps/web)',
          'preset: defaultConfig (packages/config)',
          'preset: defaultConfig (packages/core)',
          'wrote packages/config/oxlint/node.js',
        ],
      })
    })
  })
})
