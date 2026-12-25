/**
 * The setup's scenarios (src/setup/prd.json), each in a scratch project on the real disk: its
 * Given written as files, its When run through the handler, the package manager a fake.
 */
import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, statSync, symlinkSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'
import { z } from 'zod'

import { GitCliRepository } from '#/setup/infrastructure/git/git-cli-repository'
import { PackageManagerFake } from '#/setup/infrastructure/pnpm/package-manager.fake'
import {
  type ScratchProject,
  createPackageJsonFixture,
  createScratchProjectFixture,
} from '#/setup/infrastructure/project/scratch-project.fixture'
import {
  SetUpProjectHandler,
  type SetUpProjectInput,
} from '#/setup/slices/set-up-project/set-up-project.handler'

const SLICE = 'oxc-config/setup/set-up-project'

const VERSIONS = {
  oxfmt: '0.64.0',
  oxlint: '1.79.0',
  oxlintTsgolint: '7.0.2001',
  lintStaged: '17.6.0',
  oxcConfig: '4.3.0',
  typescript: '6.0.3',
  commitlintCli: '21.3.0',
}

/** The pre-commit hook release-it-config's setup wrote from 1.0.1 on, as it wrote it. */
const RELEASE_IT_CONFIG_PRE_COMMIT_HOOK = [
  '# lint-staged formats and lints the staged files, as its configuration says (oxc-config setup',
  '# installs it with its configuration); a project without lint-staged commits without it.',
  "# Written by release-it-config setup; the project's own to change.",
  'if [ -x node_modules/.bin/lint-staged ]; then pnpm exec lint-staged; fi',
  '',
].join('\n')

/** The pre-commit hook release-it-config's first setup wrote, in husky's folder. */
const RELEASE_IT_CONFIG_FIRST_PRE_COMMIT_HOOK = [
  "# lint-staged formats and lints the staged files with the project's lint-staged.config.js,",
  '# which `oxc-config setup` writes; a project without one commits without it.',
  "# Written by release-it-config setup; the project's own to change.",
  'if [ -f lint-staged.config.js ]; then pnpm exec lint-staged; fi',
  '',
].join('\n')

/** The commit-msg hook release-it-config's setup wrote, the same in each of its versions. */
const RELEASE_IT_CONFIG_COMMIT_MESSAGE_HOOK = [
  '# commitlint refuses a message the shared commitlint configuration refuses: only the commit',
  "# types the release knows, and the owner's header and body rules.",
  "# Written by release-it-config setup; the project's own to change.",
  'pnpm exec commitlint --edit "$1"',
  '',
].join('\n')

/** This repository's root: the package a scratch project installs, with its own tools. */
const OWN_ROOT = resolve(import.meta.dirname, '../../../..')

const scratches: Array<ScratchProject> = []

afterEach(() => {
  for (const scratch of scratches.splice(0)) scratch.remove()
})

const createScratch = (files: Record<string, string>): ScratchProject => {
  const scratch = createScratchProjectFixture(files)
  scratches.push(scratch)

  return scratch
}

const setUp = (
  scratch: ScratchProject,
  input: Partial<SetUpProjectInput> = {},
  packageManager = new PackageManagerFake(),
) =>
  new SetUpProjectHandler(
    scratch.project,
    packageManager,
    new GitCliRepository(scratch.root),
  ).execute({ versions: VERSIONS, ...input })

/** This package installed in the scratch project, as `pnpm install` would: this repository, linked. */
const linkThisPackage = (scratch: ScratchProject): void => {
  mkdirSync(join(scratch.root, 'node_modules/@thyi'), { recursive: true })
  symlinkSync(OWN_ROOT, join(scratch.root, 'node_modules/@thyi/oxc-config'))
}

/**
 * A hook run as git runs it, with a stand-in `pnpm` first on the PATH: `pnpm exec <tool>` runs the
 * scratch project's installed tool, as pnpm does, else this repository's (commitlint, which a
 * scratch project never installs); each call is logged.
 */
const runHook = (scratch: ScratchProject, hook: string, words: Array<string>) => {
  const bin = join(scratch.root, '.stand-in-bin')
  const log = join(bin, 'calls.log')
  scratch.project.writeText(
    '.stand-in-bin/pnpm',
    [
      '#!/bin/sh',
      `echo "$*" >> "${log}"`,
      'tool=$2',
      'if [ "$1" = exec ]; then',
      '  shift 2',
      `  if [ -x "${scratch.root}/node_modules/.bin/$tool" ]; then exec "${scratch.root}/node_modules/.bin/$tool" "$@"; fi`,
      `  exec "${OWN_ROOT}/node_modules/.bin/$tool" "$@"`,
      'fi',
      '',
    ].join('\n'),
  )
  chmodSync(join(bin, 'pnpm'), 0o755)
  const { status } = spawnSync('sh', [hook, ...words], {
    cwd: scratch.root,
    encoding: 'utf8',
    env: { ...process.env, PATH: `${bin}:${process.env['PATH'] ?? ''}` },
  })
  const calls = (scratch.project.readText('.stand-in-bin/calls.log') ?? '')
    .split('\n')
    .filter((line) => line.length > 0)
  scratch.project.removePath('.stand-in-bin')

  return { status, calls }
}

/** The commit-msg hook as git runs it, on a message written where git writes it. */
const runCommitMessageHook = (scratch: ScratchProject, message: string): number | null => {
  scratch.project.writeText('.git/COMMIT_EDITMSG', `${message}\n`)

  return runHook(scratch, '.githooks/commit-msg', ['.git/COMMIT_EDITMSG']).status
}

const readJson = (scratch: ScratchProject, path: string): unknown =>
  JSON.parse(scratch.project.readText(path) ?? 'null')

const packageJsonSchema = z.looseObject({
  scripts: z.record(z.string(), z.string()).optional(),
  dependencies: z.record(z.string(), z.string()).optional(),
  devDependencies: z.record(z.string(), z.string()).optional(),
  peerDependencies: z.record(z.string(), z.string()).optional(),
})

const readPackageJson = (scratch: ScratchProject) =>
  packageJsonSchema.parse(readJson(scratch, 'package.json'))

const NODE_OXLINT_CONFIGURATION = [
  "import { baseIgnorePatterns, baseSettings, defaultConfig } from '@thyi/oxc-config'",
  "import { defineConfig } from 'oxlint'",
  '',
  'export default defineConfig({',
  '  extends: [defaultConfig],',
  '  ignorePatterns: baseIgnorePatterns,',
  '  settings: baseSettings,',
  '})',
  '',
].join('\n')

/** The node configuration of a project whose tsconfig names `@acme/source`. */
const ACME_SOURCE_OXLINT_CONFIGURATION = NODE_OXLINT_CONFIGURATION.replace(
  'baseSettings,',
  'createBaseSettings,',
).replace(
  'settings: baseSettings,',
  "settings: createBaseSettings({ customConditions: ['@acme/source'] }),",
)

describe(SLICE, () => {
  describe('Scenario: The owner sets up a Node package', () => {
    it("writes the configurations, the scripts, the exact devDependencies and the editor's settings, then installs, lints and formats", () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({ devDependencies: { typescript: '6.0.3' } }),
      })
      const packageManager = new PackageManagerFake()

      const answer = setUp(scratch, {}, packageManager)

      expect(answer).toMatchObject({ _tag: 'SetUp', preset: 'defaultConfig' })
      expect(scratch.project.readText('oxlint.config.ts')).toBe(NODE_OXLINT_CONFIGURATION)
      expect(scratch.project.readText('oxfmt.config.ts')).toBe(
        [
          "import { oxfmtConfig } from '@thyi/oxc-config/oxfmt'",
          "import { defineConfig } from 'oxfmt'",
          '',
          'export default defineConfig({',
          '  ...oxfmtConfig,',
          '})',
          '',
        ].join('\n'),
      )
      expect(scratch.project.readText('lint-staged.config.mjs')).toBe(
        "export { default } from '@thyi/oxc-config/lint-staged'\n",
      )
      expect(readPackageJson(scratch)).toMatchObject({
        scripts: {
          format: 'oxfmt',
          'format:check': 'oxfmt --check',
          lint: 'oxlint --fix',
          'lint:check': 'oxlint --type-aware --type-check --max-warnings=0',
        },
        devDependencies: {
          '@thyi/oxc-config': '4.3.0',
          'lint-staged': '17.6.0',
          oxfmt: '0.64.0',
          oxlint: '1.79.0',
          'oxlint-tsgolint': '7.0.2001',
          typescript: '6.0.3',
        },
      })
      expect(readJson(scratch, '.vscode/settings.json')).toEqual({
        'editor.defaultFormatter': 'oxc.oxc-vscode',
        'editor.formatOnSave': true,
        'editor.codeActionsOnSave': { 'source.fixAll.oxc': 'explicit' },
      })
      expect(readJson(scratch, '.vscode/extensions.json')).toEqual({
        recommendations: ['oxc.oxc-vscode'],
      })
      expect(scratch.project.readText('.gitignore')).toContain('!.vscode/\n!.vscode/**\n')
      expect(packageManager.calls).toEqual(['install', 'lint', 'format'])
    })
  })

  describe('Scenario: A React web package', () => {
    it('extends reactWebConfig', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({
          dependencies: { react: '19.0.0' },
          devDependencies: { vite: '8.0.0' },
        }),
      })

      expect(setUp(scratch)).toMatchObject({ preset: 'reactWebConfig' })
      expect(scratch.project.readText('oxlint.config.ts')).toContain('extends: [reactWebConfig],')
    })
  })

  describe('Scenario: A React Native package', () => {
    it('extends reactConfig', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({
          dependencies: { react: '19.0.0', 'react-native': '0.87.0' },
        }),
      })

      expect(setUp(scratch)).toMatchObject({ preset: 'reactConfig' })
      expect(scratch.project.readText('oxlint.config.ts')).toContain('extends: [reactConfig],')
    })
  })

  describe('Scenario: React only for tests', () => {
    it('extends defaultConfig', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({
          devDependencies: { react: '19.3.0', 'react-native': '0.87.1' },
        }),
      })

      expect(setUp(scratch)).toMatchObject({ preset: 'defaultConfig' })
    })
  })

  describe('Scenario: An ESLint ignore file alone', () => {
    it('removes the ignore file and keeps eslint in devDependencies', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({ devDependencies: { eslint: '10.12.0' } }),
        '.eslintignore': 'dist\n',
      })

      const answer = setUp(scratch, { allowed: ['.eslintignore'] })

      expect(answer).toMatchObject({ removed: ['.eslintignore'] })
      expect(readPackageJson(scratch).devDependencies).toMatchObject({ eslint: '10.12.0' })
    })
  })

  describe('Scenario: A Turborepo project', () => {
    it('extends its preset and turboAddon', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture(),
        'turbo.json': '{}\n',
      })

      setUp(scratch)

      expect(scratch.project.readText('oxlint.config.ts')).toBe(
        NODE_OXLINT_CONFIGURATION.replace(
          'defaultConfig } from',
          'defaultConfig, turboAddon } from',
        ).replace('extends: [defaultConfig],', 'extends: [defaultConfig, turboAddon],'),
      )
    })
  })

  describe('Scenario: A project formatted by Prettier', () => {
    it('removes Prettier and carries its ignore list into oxfmt.config.ts', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({
          scripts: { 'format:check': 'prettier --check .' },
          devDependencies: { prettier: '3.10.2', 'prettier-plugin-pkg': '0.22.1' },
        }),
        '.prettierrc.json': '{ "semi": false }\n',
        '.prettierignore': '# Written by the tools.\npnpm-lock.yaml\n\nprd.json\n',
      })

      const answer = setUp(scratch, {
        allowed: ['.prettierrc.json', 'package.json#/scripts/format:check'],
      })

      expect(answer).toMatchObject({ removed: ['.prettierrc.json', '.prettierignore'] })
      expect(scratch.project.readText('.prettierrc.json')).toBeUndefined()
      expect(scratch.project.readText('.prettierignore')).toBeUndefined()
      expect(scratch.project.readText('oxfmt.config.ts')).toContain(
        [
          '  ...oxfmtConfig,',
          '  ignorePatterns: [',
          '    ...(oxfmtConfig.ignorePatterns ?? []),',
          '    // Written by the tools.',
          "    'pnpm-lock.yaml',",
          '',
          "    'prd.json',",
          '  ],',
        ].join('\n'),
      )
      const packageJson = readPackageJson(scratch)
      expect(packageJson.devDependencies).not.toHaveProperty('prettier')
      expect(packageJson.devDependencies).not.toHaveProperty('prettier-plugin-pkg')
      expect(packageJson.scripts).toMatchObject({ 'format:check': 'oxfmt --check' })
    })
  })

  describe('Scenario: A Prettier ignore file Prettier never read', () => {
    it('removes it and carries nothing from it', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({
          scripts: { format: 'prettier --write . --ignore-path .gitignore' },
        }),
        '.prettierignore': '**/lib/*\n',
      })

      const answer = setUp(scratch, { allowed: ['package.json#/scripts/format'] })

      expect(answer).toMatchObject({ removed: ['.prettierignore'] })
      expect(scratch.project.readText('oxfmt.config.ts')).not.toContain('ignorePatterns')
    })
  })

  describe('Scenario: A project released by release-it', () => {
    it("lists CHANGELOG.md among oxfmt's ignore patterns", () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({ devDependencies: { 'release-it': '21.1.3' } }),
      })

      setUp(scratch)

      expect(scratch.project.readText('oxfmt.config.ts')).toContain("    'CHANGELOG.md',\n")
    })
  })

  describe("Scenario: An oxfmt.config.ts whose own ignore list drops the preset's", () => {
    it("spreads the preset's patterns first and keeps its own after them", () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture(),
        'oxfmt.config.ts': [
          "import { oxfmtConfig } from '@thyi/oxc-config/oxfmt'",
          "import { defineConfig } from 'oxfmt'",
          '',
          'export default defineConfig({',
          '  ...oxfmtConfig,',
          '  // The contract reference is generated',
          "  ignorePatterns: ['**/docs/contract-reference.md'],",
          '})',
          '',
        ].join('\n'),
      })

      setUp(scratch)

      expect(scratch.project.readText('oxfmt.config.ts')).toContain(
        [
          '  // The contract reference is generated',
          "  ignorePatterns: [...(oxfmtConfig.ignorePatterns ?? []), '**/docs/contract-reference.md'],",
        ].join('\n'),
      )
    })
  })

  describe('Scenario: A project linted by ESLint', () => {
    it('removes its ESLint configuration and ESLint from its devDependencies', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({
          eslintConfig: { root: true },
          scripts: { lint: 'eslint .' },
          devDependencies: { eslint: '9.33.0', '@thyi/eslint-config': '2.1.0' },
        }),
        'eslint.config.js': 'export default []\n',
        'tsconfig.eslint.json': '{}\n',
      })

      const answer = setUp(scratch, {
        allowed: [
          'eslint.config.js',
          'tsconfig.eslint.json',
          'package.json#/eslintConfig',
          'package.json#/scripts/lint',
        ],
      })

      expect(answer).toMatchObject({ removed: ['eslint.config.js', 'tsconfig.eslint.json'] })
      const packageJson = readPackageJson(scratch)
      expect(packageJson).not.toHaveProperty('eslintConfig')
      expect(packageJson.devDependencies).not.toHaveProperty('eslint')
      expect(packageJson.devDependencies).not.toHaveProperty('@thyi/eslint-config')
      expect(packageJson.scripts).toMatchObject({ lint: 'oxlint --fix' })
    })
  })

  describe('Scenario: Prettier or ESLint that is part of the product', () => {
    it('keeps a Prettier in dependencies and peerDependencies, and an ESLint with no configuration', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({
          dependencies: { prettier: '3.10.1' },
          peerDependencies: { prettier: '^3.8.1' },
          devDependencies: { eslint: '10.12.0' },
        }),
      })

      setUp(scratch)

      expect(readPackageJson(scratch)).toMatchObject({
        dependencies: { prettier: '3.10.1' },
        peerDependencies: { prettier: '^3.8.1' },
        devDependencies: { eslint: '10.12.0' },
      })
    })
  })

  describe('Scenario: A tool the product depends on', () => {
    it('keeps it in dependencies and does not add it to devDependencies', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({ dependencies: { oxfmt: '0.64.0' } }),
      })

      setUp(scratch)

      const packageJson = readPackageJson(scratch)
      expect(packageJson.dependencies).toEqual({ oxfmt: '0.64.0' })
      expect(packageJson.devDependencies).not.toHaveProperty('oxfmt')
    })
  })

  describe("Scenario: The presets' own repository", () => {
    it('does not add @thyi/oxc-config to its own devDependencies', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({ name: '@thyi/oxc-config' }),
      })

      setUp(scratch)

      expect(readPackageJson(scratch).devDependencies).not.toHaveProperty('@thyi/oxc-config')
    })
  })

  describe("Scenario: A project on a newer tool than the setup's", () => {
    it('keeps a newer tool and moves an older one to the setup version', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({
          devDependencies: { oxfmt: '0.81.0', 'lint-staged': '17.5.0' },
        }),
      })

      setUp(scratch)

      expect(readPackageJson(scratch).devDependencies).toMatchObject({
        oxfmt: '0.81.0',
        'lint-staged': '17.6.0',
      })
    })
  })

  describe('Scenario: A project on TypeScript 7', () => {
    it('keeps TypeScript 7 as ts7, its tsc called by path, and adds TypeScript 6 as the library', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({
          scripts: { 'ts:check': 'tsc --noEmit' },
          devDependencies: { typescript: '7.0.2' },
        }),
      })

      setUp(scratch)

      expect(readPackageJson(scratch)).toMatchObject({
        scripts: { 'ts:check': 'node node_modules/ts7/bin/tsc --noEmit' },
        devDependencies: { typescript: '6.0.3', ts7: 'npm:typescript@7.0.2' },
      })
    })
  })

  describe('Scenario: A project on TypeScript 6 keeps it', () => {
    it('keeps typescript and adds no ts7', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({ devDependencies: { typescript: '6.0.3' } }),
      })

      setUp(scratch)

      const { devDependencies } = readPackageJson(scratch)
      expect(devDependencies).toMatchObject({ typescript: '6.0.3' })
      expect(devDependencies).not.toHaveProperty('ts7')
    })
  })

  describe('Scenario: A project that depends on TypeScript 6 to run', () => {
    it('keeps typescript at 6.0.3 in its dependencies, and adds none to its devDependencies', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({ dependencies: { typescript: '6.0.3' } }),
      })

      setUp(scratch)

      const { dependencies, devDependencies } = readPackageJson(scratch)
      expect(dependencies).toStrictEqual({ typescript: '6.0.3' })
      expect(devDependencies).not.toHaveProperty('typescript')
    })
  })

  describe('Scenario: A project whose tsconfig names its own source condition', () => {
    it("resolves the project's imports through the conditions its tsconfig names", () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture(),
        'tsconfig.json':
          '{\n  // the shared options\n  "extends": "./tsconfig.base.json",\n  "include": ["src",],\n}\n',
        'tsconfig.base.json': JSON.stringify({
          compilerOptions: { customConditions: ['@acme/source'] },
        }),
      })

      setUp(scratch)

      expect(scratch.project.readText('oxlint.config.ts')).toBe(ACME_SOURCE_OXLINT_CONFIGURATION)
    })
  })

  describe('Scenario: A tsconfig naming @repo/source', () => {
    it('keeps baseSettings, which hold that condition', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture(),
        'tsconfig.json': JSON.stringify({
          compilerOptions: { customConditions: ['@repo/source'] },
        }),
      })

      setUp(scratch)

      expect(scratch.project.readText('oxlint.config.ts')).toBe(NODE_OXLINT_CONFIGURATION)
    })
  })

  describe('Scenario: A tsconfig naming several conditions', () => {
    it('breaks the call over three lines, as oxfmt prints it past the print width', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({
          dependencies: { react: '19.3.0', 'react-native': '0.87.1' },
        }),
        'tsconfig.json': JSON.stringify({
          compilerOptions: { customConditions: ['@neutral-organization/source', 'react-native'] },
        }),
      })

      setUp(scratch)

      expect(scratch.project.readText('oxlint.config.ts')).toBe(
        [
          "import { baseIgnorePatterns, createBaseSettings, reactConfig } from '@thyi/oxc-config'",
          "import { defineConfig } from 'oxlint'",
          '',
          'export default defineConfig({',
          '  extends: [reactConfig],',
          '  ignorePatterns: baseIgnorePatterns,',
          '  settings: createBaseSettings({',
          "    customConditions: ['@neutral-organization/source', 'react-native'],",
          '  }),',
          '})',
          '',
        ].join('\n'),
      )
    })
  })

  describe('Scenario: A tsconfig extending an installed package', () => {
    it('reads the conditions of the tsconfig the package exports', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture(),
        'tsconfig.json': JSON.stringify({ extends: '@acme/tsconfig/node' }),
        'node_modules/@acme/tsconfig/package.json': createPackageJsonFixture({
          name: '@acme/tsconfig',
          exports: { './node': './node.json' },
        }),
        'node_modules/@acme/tsconfig/node.json': JSON.stringify({
          compilerOptions: { customConditions: ['@acme/source'] },
        }),
      })

      setUp(scratch)

      expect(scratch.project.readText('oxlint.config.ts')).toBe(ACME_SOURCE_OXLINT_CONFIGURATION)
    })
  })

  describe('Scenario: A tsconfig extending a list of tsconfigs', () => {
    it('reads the conditions of the last tsconfig of the list naming them, as tsc does', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture(),
        'tsconfig.json': JSON.stringify({
          extends: ['./tsconfig.node.json', './tsconfig.source.json'],
        }),
        'tsconfig.node.json': JSON.stringify({
          compilerOptions: { customConditions: ['@acme/old'] },
        }),
        'tsconfig.source.json': JSON.stringify({
          compilerOptions: { customConditions: ['@acme/source'] },
        }),
      })

      setUp(scratch)

      expect(scratch.project.readText('oxlint.config.ts')).toBe(ACME_SOURCE_OXLINT_CONFIGURATION)
    })
  })

  describe('Scenario: A tsconfig extending a package not installed', () => {
    it('keeps baseSettings, reading no condition from a file it cannot find', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture(),
        'tsconfig.json': JSON.stringify({ extends: '@acme/tsconfig/node' }),
      })

      setUp(scratch)

      expect(scratch.project.readText('oxlint.config.ts')).toBe(NODE_OXLINT_CONFIGURATION)
    })
  })

  describe('Scenario: A CI workflow running the old tools', () => {
    it('turns lint and format into their checks', () => {
      const workflow = (lint: string, format: string, check: string) =>
        [
          'name: CI',
          'on: [push]',
          'jobs:',
          '  ci:',
          '    runs-on: ubuntu-latest',
          '    steps:',
          `      - run: ${lint}`,
          `      - run: ${format}`,
          `      - run: ${check}`,
          '',
        ].join('\n')
      const scratch = createScratch({
        'package.json': createPackageJsonFixture(),
        '.github/workflows/main.yml': workflow(
          'pnpm lint && pnpm test && pnpm build',
          'pnpm run format',
          'pnpm format:check',
        ),
      })

      setUp(scratch)

      expect(scratch.project.readText('.github/workflows/main.yml')).toBe(
        workflow(
          'pnpm lint:check && pnpm test && pnpm build',
          'pnpm run format:check',
          'pnpm format:check',
        ),
      )
    })
  })

  describe('Scenario: A format script under another name', () => {
    it('removes it and moves every caller to the setup’s name, so each script has one name', () => {
      const hook = (command: string) =>
        ['#!/bin/sh', 'set -e', command, 'exec pnpm test', ''].join('\n')
      const workflow = (command: string) =>
        [
          'name: validate',
          'jobs:',
          '  validate:',
          '    steps:',
          `      - run: ${command}`,
          '',
        ].join('\n')
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({
          scripts: {
            check: 'pnpm fmt:check && pnpm test',
            fmt: 'oxfmt .',
            'fmt:check': 'oxfmt --check .',
            test: 'vitest run',
          },
        }),
        '.github/workflows/validate.yml': workflow('pnpm fmt:check'),
        '.githooks/pre-commit': hook('pnpm fmt:check'),
        '.husky/pre-push': hook('pnpm run fmt'),
      })

      setUp(scratch)

      const { scripts } = readPackageJson(scratch)
      expect({
        scripts,
        workflow: scratch.project.readText('.github/workflows/validate.yml'),
        gitHook: scratch.project.readText('.githooks/pre-commit'),
        movedHook: scratch.project.readText('.githooks/pre-push'),
      }).toEqual({
        scripts: {
          check: 'pnpm format:check && pnpm test',
          test: 'vitest run',
          format: 'oxfmt',
          'format:check': 'oxfmt --check',
          lint: 'oxlint --fix',
          'lint:check': 'oxlint --type-aware --type-check --max-warnings=0',
          prepare: 'git config core.hooksPath .githooks',
        },
        workflow: workflow('pnpm format:check'),
        gitHook: hook('pnpm format:check'),
        movedHook: hook('pnpm run format'),
      })
    })
  })

  describe('Scenario: TypeScript its tsconfig leaves out', () => {
    it('adds the folders it lints and the project left out to include, and nothing the project, the presets or git ignore', () => {
      const tsconfig = (include: string) =>
        [
          '{',
          '  // The setup command and its tests.',
          '  "compilerOptions": { "strict": true },',
          `  "include": [${include}],`,
          '  "exclude": ["templates"]',
          '}',
          '',
        ].join('\n')
      const scratch = createScratch({
        'package.json': createPackageJsonFixture(),
        'tsconfig.json': tsconfig('"src", "vitest.config.ts"'),
        '.gitignore': 'tmp/\n',
        'src/cli.ts': 'export {}\n',
        'vitest.config.ts': 'export {}\n',
        'scripts/record.ts': 'export {}\n',
        'tools/release/run.mts': 'export {}\n',
        'templates/page.ts': 'export {}\n',
        'dist/index.ts': 'export {}\n',
        'tmp/probe.ts': 'export {}\n',
      })

      setUp(scratch)

      expect(scratch.project.readText('tsconfig.json')).toBe(
        tsconfig('"src", "vitest.config.ts", "scripts", "tools"'),
      )
    })
  })

  describe('Scenario: A tsconfig with no include', () => {
    it('leaves it as written', () => {
      const tsconfig = '{ "compilerOptions": { "strict": true } }\n'
      const scratch = createScratch({
        'package.json': createPackageJsonFixture(),
        'tsconfig.json': tsconfig,
        'scripts/record.ts': 'export {}\n',
      })

      setUp(scratch)

      expect(scratch.project.readText('tsconfig.json')).toBe(tsconfig)
    })
  })

  describe('Scenario: An include list holding a bracket in a comment', () => {
    it('adds the folder after the last entry and keeps the comment', () => {
      const tsconfig = (entries: string) =>
        [
          '{',
          '  "include": [',
          '    // the command line [and its tests]',
          `    ${entries}`,
          '  ]',
          '}',
          '',
        ].join('\n')
      const scratch = createScratch({
        'package.json': createPackageJsonFixture(),
        'tsconfig.json': tsconfig('"src"'),
        'src/cli.ts': 'export {}\n',
        'scripts/record.ts': 'export {}\n',
      })

      setUp(scratch)

      expect(scratch.project.readText('tsconfig.json')).toBe(tsconfig('"src", "scripts"'))
    })
  })

  describe('Scenario: TypeScript git ignores by a deeper path', () => {
    it('leaves the tsconfig as written: oxlint lints nothing in the folder', () => {
      const tsconfig = '{ "include": ["src"] }\n'
      const scratch = createScratch({
        'package.json': createPackageJsonFixture(),
        'tsconfig.json': tsconfig,
        '.gitignore': 'tools/generated/\n',
        'src/cli.ts': 'export {}\n',
        'tools/generated/client.ts': 'export {}\n',
      })

      setUp(scratch)

      expect(scratch.project.readText('tsconfig.json')).toBe(tsconfig)
    })
  })

  describe('Scenario: TypeScript a negated .gitignore line keeps', () => {
    it('adds the folder holding the file git keeps', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture(),
        'tsconfig.json': '{ "include": ["src"] }\n',
        '.gitignore': '*.ts\n!keep.ts\n',
        'src/cli.ts': 'export {}\n',
        'scripts/keep.ts': 'export {}\n',
      })

      setUp(scratch)

      expect(scratch.project.readText('tsconfig.json')).toBe('{ "include": ["src", "scripts"] }\n')
    })
  })

  describe('Scenario: The owner opts out of lint-staged', () => {
    it('writes none and records the choice', () => {
      const scratch = createScratch({ 'package.json': createPackageJsonFixture() })

      const answer = setUp(scratch, { lintStaged: false })

      expect(answer).toMatchObject({ lintStaged: { _tag: 'OptedOut' } })
      expect(scratch.project.readText('lint-staged.config.mjs')).toBeUndefined()
      expect(readPackageJson(scratch)).toMatchObject({ 'oxc-config': { lintStaged: false } })
      expect(readPackageJson(scratch).devDependencies).not.toHaveProperty('lint-staged')
    })
  })

  describe('Scenario: A project that opted out of lint-staged, set up again', () => {
    it('writes none and keeps the record', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({ 'oxc-config': { lintStaged: false } }),
      })

      const answer = setUp(scratch)

      expect(answer).toMatchObject({ lintStaged: { _tag: 'OptedOut' } })
      expect(scratch.project.readText('lint-staged.config.mjs')).toBeUndefined()
      expect(readPackageJson(scratch)).toMatchObject({ 'oxc-config': { lintStaged: false } })
      expect(readPackageJson(scratch).devDependencies).not.toHaveProperty('lint-staged')
    })
  })

  describe('Scenario: The owner opts back in to lint-staged', () => {
    it('writes it and removes the record', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({ 'oxc-config': { lintStaged: false } }),
      })

      const answer = setUp(scratch, { lintStaged: true })

      expect(answer).toMatchObject({ lintStaged: { _tag: 'Written' } })
      expect(scratch.project.readText('lint-staged.config.mjs')).toBeDefined()
      expect(readPackageJson(scratch)).not.toHaveProperty('oxc-config')
    })
  })

  describe('Scenario: A project with its own lint-staged configuration', () => {
    it('keeps it and writes none', () => {
      const own = "export default { '*.ts': 'pnpm gate' }\n"
      const scratch = createScratch({
        'package.json': createPackageJsonFixture(),
        'lint-staged.config.mjs': own,
      })

      expect(setUp(scratch)).toMatchObject({ lintStaged: { _tag: 'Own' } })
      expect(scratch.project.readText('lint-staged.config.mjs')).toBe(own)
    })
  })

  describe('Scenario: A project with no git hooks', () => {
    it("writes git's pre-commit and commit-msg hooks, the commitlint configuration, prepare and commitlint", () => {
      const scratch = createScratch({ 'package.json': createPackageJsonFixture() })

      const answer = setUp(scratch)

      expect(answer).toMatchObject({
        gitHooks: {
          _tag: 'Written',
          written: ['.githooks/pre-commit', '.githooks/commit-msg', 'commitlint.config.mjs'],
          removed: [],
        },
      })
      expect(scratch.project.readText('.githooks/pre-commit')).toContain(
        'if [ -x node_modules/.bin/lint-staged ]; then pnpm exec lint-staged || exit 1; fi\n',
      )
      expect(scratch.project.readText('.githooks/commit-msg')).toContain(
        'pnpm exec commitlint --edit "$1"\n',
      )
      expect(scratch.project.readText('commitlint.config.mjs')).toBe(
        "export { default } from '@thyi/oxc-config/commitlint'\n",
      )
      expect(
        ['.githooks/pre-commit', '.githooks/commit-msg'].map(
          (path) => statSync(join(scratch.root, path)).mode & 0o111,
        ),
      ).not.toContain(0)
      expect(readPackageJson(scratch)).toMatchObject({
        scripts: { prepare: 'git config core.hooksPath .githooks' },
        devDependencies: { '@commitlint/cli': '21.3.0' },
      })
    })
  })

  describe('Scenario: A conventional commit message passes the commit-msg hook', () => {
    it('exits 0, so the commit happens', () => {
      const scratch = createScratch({ 'package.json': createPackageJsonFixture() })
      setUp(scratch)
      linkThisPackage(scratch)

      expect(runCommitMessageHook(scratch, 'feat: add a release target')).toBe(0)
    })
  })

  describe('Scenario: A message the commitlint preset refuses stops the commit', () => {
    it('exits 1, so the commit does not happen', () => {
      const scratch = createScratch({ 'package.json': createPackageJsonFixture() })
      setUp(scratch)
      linkThisPackage(scratch)

      expect(runCommitMessageHook(scratch, 'update stuff')).toBe(1)
    })
  })

  describe('Scenario: The pre-commit hook with lint-staged installed', () => {
    it('runs lint-staged', () => {
      const scratch = createScratch({ 'package.json': createPackageJsonFixture() })
      setUp(scratch)
      scratch.project.writeText('node_modules/.bin/lint-staged', '#!/bin/sh\n')
      chmodSync(join(scratch.root, 'node_modules/.bin/lint-staged'), 0o755)

      expect(runHook(scratch, '.githooks/pre-commit', [])).toEqual({
        status: 0,
        calls: ['exec lint-staged'],
      })
    })
  })

  describe('Scenario: The pre-commit hook when lint-staged fails', () => {
    it("stops the commit before the project's own line runs", () => {
      const scratch = createScratch({ 'package.json': createPackageJsonFixture() })
      setUp(scratch)
      const written = scratch.project.readText('.githooks/pre-commit') ?? ''
      scratch.project.writeText('.githooks/pre-commit', `${written}pnpm verify:pre-commit\n`)
      scratch.project.writeText('node_modules/.bin/lint-staged', '#!/bin/sh\nexit 1\n')
      chmodSync(join(scratch.root, 'node_modules/.bin/lint-staged'), 0o755)

      expect(runHook(scratch, '.githooks/pre-commit', [])).toEqual({
        status: 1,
        calls: ['exec lint-staged'],
      })
    })
  })

  describe('Scenario: The pre-commit hook without lint-staged', () => {
    it('runs nothing and passes', () => {
      const scratch = createScratch({ 'package.json': createPackageJsonFixture() })
      setUp(scratch)

      expect(runHook(scratch, '.githooks/pre-commit', [])).toEqual({ status: 0, calls: [] })
    })
  })

  describe('Scenario: A project with a prepare script and no git hooks', () => {
    it('points git at the hooks folder after what its prepare already does', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({ scripts: { prepare: 'tsc' } }),
      })

      setUp(scratch)

      expect(readPackageJson(scratch)).toMatchObject({
        scripts: { prepare: 'tsc && git config core.hooksPath .githooks' },
      })
    })
  })

  describe('Scenario: A project on husky', () => {
    it("moves its hooks into git's hooks folder as written, removes husky and points git there", () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({
          scripts: { prepare: 'husky' },
          devDependencies: { husky: '9.1.7' },
        }),
        '.husky/pre-commit': 'pnpm verify\n',
        '.husky/_/h': '#!/usr/bin/env sh\n',
      })
      scratch.setHooksPath('.husky/_')

      expect(setUp(scratch)).toMatchObject({
        gitHooks: {
          _tag: 'Written',
          written: ['.githooks/pre-commit', '.githooks/commit-msg', 'commitlint.config.mjs'],
          removed: ['.husky'],
        },
      })
      expect(scratch.project.readText('.githooks/pre-commit')).toBe('pnpm verify\n')
      expect(existsSync(join(scratch.root, '.husky'))).toBe(false)
      expect(readPackageJson(scratch).scripts).toMatchObject({
        prepare: 'git config core.hooksPath .githooks',
      })
      expect(readPackageJson(scratch).devDependencies).not.toHaveProperty('husky')
    })
  })

  describe("Scenario: A project with its own hooks in git's hooks folder", () => {
    it('keeps its pre-commit hook and adds what it lacks', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture(),
        '.githooks/pre-commit': 'pnpm check\n',
      })
      scratch.setHooksPath('.githooks')

      expect(setUp(scratch)).toMatchObject({
        gitHooks: {
          _tag: 'Written',
          written: ['.githooks/commit-msg', 'commitlint.config.mjs'],
          removed: [],
        },
      })
      expect(scratch.project.readText('.githooks/pre-commit')).toBe('pnpm check\n')
    })
  })

  describe("Scenario: Hooks release-it-config's setup wrote", () => {
    it.each([
      { version: 'its first setup', preCommitHook: RELEASE_IT_CONFIG_FIRST_PRE_COMMIT_HOOK },
      { version: 'its setup from 1.0.1 on', preCommitHook: RELEASE_IT_CONFIG_PRE_COMMIT_HOOK },
    ])(
      'replaces each with the one this setup writes, as $version wrote them',
      ({ preCommitHook }) => {
        const scratch = createScratch({
          'package.json': createPackageJsonFixture(),
          '.githooks/pre-commit': preCommitHook,
          '.githooks/commit-msg': RELEASE_IT_CONFIG_COMMIT_MESSAGE_HOOK,
          '.husky/pre-commit': RELEASE_IT_CONFIG_FIRST_PRE_COMMIT_HOOK,
          'commitlint.config.mjs':
            "export default { extends: ['./node_modules/@thyi/release-it-config/commitlint.config.js'] }\n",
        })
        const reference = createScratch({ 'package.json': createPackageJsonFixture() })
        setUp(reference)

        setUp(scratch)

        const read = (project: ScratchProject) =>
          ['.githooks/pre-commit', '.githooks/commit-msg', 'commitlint.config.mjs'].map((path) =>
            project.project.readText(path),
          )
        expect(read(scratch)).toEqual(read(reference))
      },
    )
  })

  describe('Scenario: A release-it-config hook the project extended', () => {
    it('keeps it as written', () => {
      const extended = `${RELEASE_IT_CONFIG_PRE_COMMIT_HOOK}pnpm contract check\n`
      const scratch = createScratch({
        'package.json': createPackageJsonFixture(),
        '.githooks/pre-commit': extended,
      })

      setUp(scratch)

      expect(scratch.project.readText('.githooks/pre-commit')).toBe(extended)
    })
  })

  describe('Scenario: An oxc-config hook that ignores a failing lint-staged', () => {
    it("replaces that line alone, the project's own kept, once", () => {
      const createHook = (lintStagedLine: string): string =>
        [
          '# lint-staged formats and lints the staged files, as lint-staged.config.mjs says; a project',
          '# that opted out of lint-staged commits without it.',
          "# Written by oxc-config setup; the project's own to change.",
          lintStagedLine,
          'pnpm verify:pre-commit',
          '',
        ].join('\n')
      const scratch = createScratch({
        'package.json': createPackageJsonFixture(),
        '.githooks/pre-commit': createHook(
          'if [ -x node_modules/.bin/lint-staged ]; then pnpm exec lint-staged; fi',
        ),
      })

      setUp(scratch)

      expect(scratch.project.readText('.githooks/pre-commit')).toBe(
        createHook(
          'if [ -x node_modules/.bin/lint-staged ]; then pnpm exec lint-staged || exit 1; fi',
        ),
      )
      expect(setUp(scratch)).toMatchObject({ written: [], gitHooks: { _tag: 'InPlace' } })
    })
  })

  describe('Scenario: A project with its own commitlint configuration', () => {
    it('keeps it, and writes the hooks', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture(),
        '.commitlintrc.json': '{ "extends": ["@commitlint/config-conventional"] }\n',
      })

      expect(setUp(scratch)).toMatchObject({
        gitHooks: { _tag: 'Written', written: ['.githooks/pre-commit', '.githooks/commit-msg'] },
      })
      expect(scratch.project.readText('commitlint.config.mjs')).toBeUndefined()
    })
  })

  describe('Scenario: A project with another hook manager', () => {
    it('keeps it, and writes no hook', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture(),
        'lefthook.yml': 'pre-commit:\n  commands: {}\n',
      })

      expect(setUp(scratch)).toMatchObject({ gitHooks: { _tag: 'Kept', place: 'lefthook.yml' } })
      expect([
        scratch.project.readText('.githooks/pre-commit'),
        scratch.project.readText('commitlint.config.mjs'),
        readPackageJson(scratch).scripts?.['prepare'],
      ]).toEqual([undefined, undefined, undefined])
    })
  })

  describe('Scenario: A project whose git points at its own hooks', () => {
    it('keeps them, and writes no hook', () => {
      const scratch = createScratch({ 'package.json': createPackageJsonFixture() })
      scratch.setHooksPath('tools/hooks')

      expect(setUp(scratch)).toMatchObject({
        gitHooks: { _tag: 'Kept', place: "git's core.hooksPath (tools/hooks)" },
      })
      expect([
        scratch.project.readText('.githooks/pre-commit'),
        scratch.project.readText('commitlint.config.mjs'),
        readPackageJson(scratch).scripts?.['prepare'],
      ]).toEqual([undefined, undefined, undefined])
    })
  })

  describe('Scenario: The owner opts out of git hooks', () => {
    it('writes none of the hooks and records the choice', () => {
      const scratch = createScratch({ 'package.json': createPackageJsonFixture() })

      const answer = setUp(scratch, { gitHooks: false })

      expect(answer).toMatchObject({ gitHooks: { _tag: 'OptedOut' } })
      expect(scratch.project.readText('.githooks/pre-commit')).toBeUndefined()
      expect(readPackageJson(scratch)).toMatchObject({ 'oxc-config': { gitHooks: false } })
      expect(readPackageJson(scratch).devDependencies).not.toHaveProperty('@commitlint/cli')
      expect(readPackageJson(scratch).scripts).not.toHaveProperty('prepare')
    })
  })

  describe('Scenario: A project that opted out of git hooks, set up again', () => {
    it('writes none of the hooks and keeps the record', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({ 'oxc-config': { gitHooks: false } }),
      })

      const answer = setUp(scratch)

      expect(answer).toMatchObject({ gitHooks: { _tag: 'OptedOut' } })
      expect(scratch.project.readText('.githooks/pre-commit')).toBeUndefined()
      expect(readPackageJson(scratch)).toMatchObject({ 'oxc-config': { gitHooks: false } })
      expect(readPackageJson(scratch).devDependencies).not.toHaveProperty('@commitlint/cli')
      expect(readPackageJson(scratch).scripts).not.toHaveProperty('prepare')
    })
  })

  describe('Scenario: The owner opts back in to git hooks', () => {
    it('writes the hooks and removes the record', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({ 'oxc-config': { gitHooks: false } }),
      })

      const answer = setUp(scratch, { gitHooks: true })

      expect(answer).toMatchObject({ gitHooks: { _tag: 'Written' } })
      expect(scratch.project.readText('.githooks/pre-commit')).toBeDefined()
      expect(readPackageJson(scratch)).not.toHaveProperty('oxc-config')
      expect(readPackageJson(scratch)).toMatchObject({
        scripts: { prepare: 'git config core.hooksPath .githooks' },
        devDependencies: { '@commitlint/cli': '21.3.0' },
      })
    })
  })

  describe('Scenario: An ignore list with entries of its own', () => {
    it("keeps them after the preset's, comments included, and moves the rest to the preset the project calls for", () => {
      const list = [
        '[',
        '    ...baseIgnorePatterns,',
        '    // Third-party code, kept as upstream wrote it.',
        "    'vendors/**',",
        '  ]',
      ].join('\n')
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({ dependencies: { react: '19.3.0' } }),
        'oxlint.config.ts': NODE_OXLINT_CONFIGURATION.replace(
          'ignorePatterns: baseIgnorePatterns',
          `ignorePatterns: ${list}`,
        ),
      })

      const answer = setUp(scratch)

      expect(answer).toMatchObject({ _tag: 'SetUp' })
      expect(scratch.project.readText('oxlint.config.ts')).toBe(
        NODE_OXLINT_CONFIGURATION.replaceAll('defaultConfig', 'reactWebConfig').replace(
          'ignorePatterns: baseIgnorePatterns',
          `ignorePatterns: ${list}`,
        ),
      )
    })
  })

  describe('Scenario: What the project wrote and would lose', () => {
    const OWN = {
      'package.json': createPackageJsonFixture({
        prettier: { semi: false },
        scripts: { lint: 'my-linter --mine', format: 'oxfmt .', build: 'tsc' },
      }),
      'oxlint.config.ts': NODE_OXLINT_CONFIGURATION.replace(
        '  settings: baseSettings,\n',
        "  settings: baseSettings,\n  rules: { 'no-console': 'error' },\n",
      ),
      '.prettierrc.json': '{ "semi": false }\n',
      '.oxfmtrc.json': '{ "semi": false, "ignorePatterns": ["a"] }\n',
      '.vscode/settings.json':
        '{ "editor.defaultFormatter": "esbenp.prettier-vscode", "editor.tabSize": 2 }\n',
    }
    const LOST = [
      '.prettierrc.json',
      '.oxfmtrc.json',
      'oxlint.config.ts',
      'package.json#/prettier',
      'package.json#/scripts/lint',
      '.vscode/settings.json#/editor.defaultFormatter',
    ]
    const ALLOWING = LOST.map((path) => `--allow-destructive ${path}`).join(' ')

    it('is refused, each path named and nothing written, the fix the whole command', () => {
      const scratch = createScratch(OWN)
      const packageManager = new PackageManagerFake()

      const answer = setUp(scratch, { gitHooks: false }, packageManager)

      expect(answer).toMatchObject({
        _tag: 'Refused',
        error: {
          code: 'destructive-action',
          paths: LOST,
          fix: `pnpm dlx @thyi/oxc-config project setup --no-git-hooks ${ALLOWING}`,
        },
      })
      expect({
        files: Object.keys(OWN).map((path) => scratch.project.readText(path)),
        oxfmt: scratch.project.readText('oxfmt.config.ts'),
        calls: packageManager.calls,
      }).toEqual({ files: Object.values(OWN), oxfmt: undefined, calls: [] })
    })

    it('refuses the paths not allowed alone, its fix allowing every one', () => {
      const scratch = createScratch(OWN)
      const [refused = '', ...allowed] = LOST

      expect(setUp(scratch, { allowed })).toMatchObject({
        _tag: 'Refused',
        error: { paths: [refused], fix: `pnpm dlx @thyi/oxc-config project setup ${ALLOWING}` },
      })
    })

    it('is replaced once each path is allowed', () => {
      const scratch = createScratch(OWN)

      expect(setUp(scratch, { allowed: LOST })).toMatchObject({ _tag: 'SetUp' })
      expect(scratch.project.readText('oxlint.config.ts')).toBe(NODE_OXLINT_CONFIGURATION)
      expect(readPackageJson(scratch).scripts).toMatchObject({ lint: 'oxlint --fix' })
    })
  })

  describe('Scenario: An .oxfmtrc.json holding an ignore list alone', () => {
    it('is removed with no path allowed, its list carried into oxfmt.config.ts', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture(),
        '.oxfmtrc.json': '{ "ignorePatterns": ["generated/**"] }\n',
      })

      expect(setUp(scratch)).toMatchObject({ _tag: 'SetUp', removed: ['.oxfmtrc.json'] })
      expect(scratch.project.readText('oxfmt.config.ts')).toContain("    'generated/**',\n")
    })
  })

  describe('Scenario: A project already set up', () => {
    it('writes nothing the second time', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture({ devDependencies: { prettier: '3.10.2' } }),
        '.prettierignore': 'dist\n',
      })
      setUp(scratch)

      expect(setUp(scratch)).toMatchObject({
        written: [],
        removed: [],
        lintStaged: { _tag: 'InPlace' },
      })
    })

    it("writes nothing the second time when oxfmt formatted the editor's files after the first", () => {
      const scratch = createScratch({ 'package.json': createPackageJsonFixture() })
      setUp(scratch)
      scratch.project.writeText(
        '.vscode/extensions.json',
        '{\n  "recommendations": ["oxc.oxc-vscode"]\n}\n',
      )
      scratch.project.writeText(
        '.vscode/settings.json',
        '{\n  "editor.defaultFormatter": "oxc.oxc-vscode",\n  "editor.formatOnSave": true,\n  "editor.codeActionsOnSave": { "source.fixAll.oxc": "explicit" }\n}\n',
      )

      expect(setUp(scratch)).toMatchObject({ written: [] })
    })
  })

  describe('Scenario: Lint problems --fix could not fix', () => {
    it('sets the project up and formats it, and reports that the lint failed', () => {
      const scratch = createScratch({ 'package.json': createPackageJsonFixture() })
      const packageManager = new PackageManagerFake()
      packageManager.failingScripts = ['lint']

      expect(setUp(scratch, {}, packageManager)).toMatchObject({
        _tag: 'SetUp',
        runs: [
          { name: 'install', outcome: { _tag: 'Ran' } },
          { name: 'lint', outcome: { _tag: 'Failed' } },
          { name: 'format', outcome: { _tag: 'Ran' } },
        ],
      })
    })
  })

  describe('Scenario: No package.json', () => {
    it('refuses, writing nothing', () => {
      const scratch = createScratch({})

      expect(setUp(scratch)).toMatchObject({
        _tag: 'Refused',
        error: { code: 'package-json-missing' },
      })
      expect(scratch.project.readText('oxlint.config.ts')).toBeUndefined()
    })
  })

  describe('Scenario: A pnpm workspace', () => {
    it('is left to the monorepo layout, writing nothing here', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture(),
        'pnpm-workspace.yaml': 'packages:\n  - packages/*\n',
      })

      expect(setUp(scratch)).toMatchObject({
        _tag: 'Refused',
        error: { code: 'WORKSPACE_NOT_SET_UP_YET' },
      })
      expect(scratch.project.readText('oxlint.config.ts')).toBeUndefined()
    })
  })

  describe("Scenario: A single package holding fitness's copy", () => {
    it('is set up as a single package WHEN pnpm-workspace.yaml lists only packages/fitness', () => {
      const scratch = createScratch({
        'package.json': createPackageJsonFixture(),
        'pnpm-workspace.yaml': 'packages:\n  - packages/fitness\n',
      })

      const answer = setUp(scratch)

      expect(answer).toMatchObject({ _tag: 'SetUp', preset: 'defaultConfig' })
      expect(scratch.project.readText('oxlint.config.ts')).toBe(NODE_OXLINT_CONFIGURATION)
    })
  })
})
