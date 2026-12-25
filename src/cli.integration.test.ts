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
 * logs each call, prints `printed` and fails `pnpm run <script>` for each script `failing` names.
 */
const runCommandLine = (
  scratch: ScratchProject,
  words: Array<string>,
  failing: Array<string> = [],
  printed?: string,
) => {
  const bin = join(scratch.root, '.stand-in-bin')
  scratch.project.writeText(
    '.stand-in-bin/pnpm',
    [
      '#!/bin/sh',
      `echo "$*" >> "${join(bin, 'calls.log')}"`,
      ...(printed === undefined ? [] : [`echo '${printed}'`]),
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

const ownRecordSchema = z.object({
  'oxc-config': z.looseObject({ lintStaged: z.boolean(), gitHooks: z.boolean() }).optional(),
})

/** The error of words the command line does not take, as one line of JSON. */
const createUsageError = (problem: string): string =>
  JSON.stringify({
    error: { code: 'usage', problem, fix: `run ${COMMAND_LINE.commands['project setup'].usage}` },
  })

describe('oxc-config/setup/set-up-project', () => {
  describe('Scenario: An unknown option is a usage error of the command line', () => {
    it('exits 2 with the error usage, its fix the usage, and writes nothing', () => {
      const scratch = createScratch({ 'package.json': createPackageJsonFixture() })

      const { status, lines, stderr } = runCommandLine(scratch, [
        'project',
        'setup',
        '--frobnicate',
      ])

      expect({ status, lines, stderr, files: scratch.project.listFiles('.') }).toEqual({
        status: 2,
        lines: [createUsageError('project setup does not take --frobnicate')],
        stderr: '',
        files: ['package.json'],
      })
    })
  })

  describe('Scenario: No command is a usage error', () => {
    it('exits 2 with the error usage, its fix the usage, and writes nothing', () => {
      const scratch = createScratch({ 'package.json': createPackageJsonFixture() })

      const { status, lines, stderr } = runCommandLine(scratch, [])

      expect({ status, lines, stderr, files: scratch.project.listFiles('.') }).toEqual({
        status: 2,
        lines: [createUsageError('no command was given')],
        stderr: '',
        files: ['package.json'],
      })
    })
  })

  describe('Scenario: An unknown command is a usage error', () => {
    it('exits 2 with the error usage, its fix the usage, and writes nothing', () => {
      const scratch = createScratch({ 'package.json': createPackageJsonFixture() })

      const { status, lines, stderr } = runCommandLine(scratch, ['setup'])

      expect({ status, lines, stderr, files: scratch.project.listFiles('.') }).toEqual({
        status: 2,
        lines: [createUsageError('setup is no command')],
        stderr: '',
        files: ['package.json'],
      })
    })
  })

  describe('Scenario: An argument setup does not take is a usage error', () => {
    it('exits 2 with the error usage, its fix the usage, and writes nothing', () => {
      const scratch = createScratch({ 'package.json': createPackageJsonFixture() })

      const { status, lines, stderr } = runCommandLine(scratch, ['project', 'setup', 'now'])

      expect({ status, lines, stderr, files: scratch.project.listFiles('.') }).toEqual({
        status: 2,
        lines: [createUsageError('project setup does not take now')],
        stderr: '',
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

      const { status, lines } = runCommandLine(scratch, [
        ...['project', 'setup', '--text'],
        ...['--allow-destructive', '.prettierrc.json'],
      ])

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
          'ran pnpm install',
          'ran pnpm lint',
          'ran pnpm format',
        ],
      })
    })
  })

  describe("Scenario: The setup's answer, as one line of JSON", () => {
    it("holds the presets, what it wrote and removed and each run, pnpm's own output on standard error", () => {
      const scratch = createScratch({ 'package.json': createPackageJsonFixture() })
      runCommandLine(scratch, ['project', 'setup'])

      const { status, lines, stderr } = runCommandLine(
        scratch,
        ['project', 'setup'],
        [],
        'from pnpm',
      )

      expect({ status, answer: lines.map((line): unknown => JSON.parse(line)), stderr }).toEqual({
        status: 0,
        answer: [
          {
            presets: [{ path: '.', preset: 'defaultConfig' }],
            written: [],
            removed: [],
            lintStaged: { _tag: 'InPlace' },
            gitHooks: { _tag: 'InPlace' },
            runs: ['install', 'lint', 'format'].map((name) => ({
              run: `pnpm ${name}`,
              outcome: 'done',
            })),
          },
        ],
        stderr: 'from pnpm\n'.repeat(3),
      })
    })
  })

  describe('Scenario: What the project wrote and would lose, at the command line', () => {
    it("exits 1 with the error destructive-action, and its fix's words then set the project up", () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({ scripts: { lint: 'my-linter' } }),
      })
      const allowing = ['project', 'setup', '--allow-destructive', 'package.json#/scripts/lint']

      const refused = runCommandLine(scratch, ['project', 'setup'])

      expect({ ...refused, files: scratch.project.listFiles('.') }).toEqual({
        status: 1,
        lines: [
          JSON.stringify({
            error: {
              code: 'destructive-action',
              problem:
                'the setup would replace or remove package.json#/scripts/lint, which the project wrote',
              fix: `pnpm dlx @thyi/oxc-config ${allowing.join(' ')}`,
              paths: ['package.json#/scripts/lint'],
            },
          }),
        ],
        stderr: '',
        files: ['package.json'],
      })
      expect(runCommandLine(scratch, allowing).status).toBe(0)
    })
  })

  describe("Scenario: The command line's options reach the setup", () => {
    it('records both opt-outs in package.json', () => {
      const scratch = createScratch({ 'package.json': createPackageJsonFixture() })

      runCommandLine(scratch, ['project', 'setup', '--no-lint-staged', '--no-git-hooks'])

      expect(
        ownRecordSchema.parse(JSON.parse(scratch.project.readText('package.json') ?? '{}'))[
          'oxc-config'
        ],
      ).toEqual({ lintStaged: false, gitHooks: false })
    })
  })

  describe('Scenario: Lint problems --fix could not fix', () => {
    it('exits 1, its answer holding the failed run with its problem and its fix, the later one done', () => {
      const scratch = createScratch({ 'package.json': createPackageJsonFixture() })

      const { status, lines } = runCommandLine(scratch, ['project', 'setup'], ['lint'])

      expect({ status, answer: lines.map((line): unknown => JSON.parse(line)) }).toMatchObject({
        status: 1,
        answer: [
          {
            runs: [
              { run: 'pnpm install', outcome: 'done' },
              {
                run: 'pnpm lint',
                outcome: 'failed',
                problem: 'oxlint reports problems --fix could not fix',
                fix: 'run pnpm lint:check, which lists them, and fix each by hand',
              },
              { run: 'pnpm format', outcome: 'done' },
            ],
          },
        ],
      })
    })
  })

  describe('Scenario: No package.json', () => {
    it('exits 1 with the error package-json-missing and its fix', () => {
      const scratch = createScratch({ 'README.md': '# acme\n' })

      const { status, lines, stderr } = runCommandLine(scratch, ['project', 'setup'])

      expect({ status, lines, stderr }).toEqual({
        status: 1,
        lines: [
          JSON.stringify({
            error: {
              code: 'package-json-missing',
              problem: 'the folder holds no package.json',
              fix: "run the setup at the project's root, or pnpm init there first",
              paths: ['package.json'],
            },
          }),
        ],
        stderr: '',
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
        'turbo.json': '{ "tasks": { "build": { "dependsOn": ["^build"] } } }\n',
        'packages/core/package.json': createPackageJsonFixture({ name: '@acme/core' }),
        'packages/core/src/index.ts': 'export const core = 1\n',
        'apps/web/package.json': createPackageJsonFixture({
          name: '@acme/web',
          dependencies: { react: '19.3.0', vite: '8.4.2' },
        }),
        'apps/web/src/main.tsx': 'export const main = 1\n',
        'apps/mobile/package.json': createPackageJsonFixture({
          name: '@acme/mobile',
          dependencies: { react: '19.3.0', 'react-native': '0.87.1' },
        }),
        'apps/mobile/src/app.tsx': 'export const app = 1\n',
      })

      const { status, lines } = runCommandLine(scratch, ['project', 'setup', '--text'])

      expect({ status, head: lines.slice(0, 5) }).toEqual({
        status: 0,
        head: [
          'preset: reactConfig (apps/mobile)',
          'preset: reactWebConfig (apps/web)',
          'preset: defaultConfig (packages/config)',
          'preset: defaultConfig (packages/core)',
          'wrote packages/config/oxlint/node.js',
        ],
      })
    })
  })
})
