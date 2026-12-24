/**
 * The monorepo slice's scenarios (src/setup/prd.json), each in a scratch pnpm + Turborepo
 * workspace on the real disk: its Given written as files, its When run through the handler, the
 * package manager a fake.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { z } from 'zod'

import { GitCliRepository } from '#/setup/infrastructure/git/git-cli-repository'
import { PackageManagerFake } from '#/setup/infrastructure/pnpm/package-manager.fake'
import {
  type ScratchProject,
  createPackageJsonFixture,
  createScratchProjectFixture,
} from '#/setup/infrastructure/project/scratch-project.fixture'
import {
  SetUpMonorepoHandler,
  type SetUpMonorepoInput,
} from '#/setup/slices/set-up-monorepo/set-up-monorepo.handler'

const SLICE = 'oxc-config/setup/set-up-monorepo'

const VERSIONS = {
  oxfmt: '0.64.0',
  oxlint: '1.79.0',
  oxlintTsgolint: '7.0.2001',
  lintStaged: '17.6.0',
  oxcConfig: '4.3.0',
  typescript: '6.0.3',
  commitlintCli: '21.3.0',
}

const scratches: Array<ScratchProject> = []

afterEach(() => {
  for (const scratch of scratches.splice(0)) scratch.remove()
})

/** The acme monorepo: a Node package, a React web app and a React Native app, with turbo. */
const createMonorepoFiles = (): Record<string, string> => ({
  'package.json': createPackageJsonFixture({ name: 'acme', private: true }),
  'pnpm-workspace.yaml': "packages:\n  - 'packages/*'\n  - 'apps/*'\n",
  'turbo.json': `${JSON.stringify({ tasks: { build: { dependsOn: ['^build'] } } }, null, 2)}\n`,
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

const createScratch = (files: Record<string, string>): ScratchProject => {
  const scratch = createScratchProjectFixture(files)
  scratches.push(scratch)

  return scratch
}

const setUp = (
  scratch: ScratchProject,
  packageManager = new PackageManagerFake(),
  input: Partial<SetUpMonorepoInput> = {},
) =>
  new SetUpMonorepoHandler(
    scratch.project,
    packageManager,
    new GitCliRepository(scratch.root),
  ).execute({ versions: VERSIONS, ...input })

const packageJsonSchema = z.looseObject({
  name: z.string().optional(),
  exports: z.record(z.string(), z.unknown()).optional(),
  scripts: z.record(z.string(), z.string()).optional(),
  dependencies: z.record(z.string(), z.string()).optional(),
  devDependencies: z.record(z.string(), z.string()).optional(),
})

const readPackageJson = (scratch: ScratchProject, path: string) =>
  packageJsonSchema.parse(JSON.parse(scratch.project.readText(path) ?? 'null'))

const getConfigurationOf = (preset: string): string =>
  [
    `import { baseIgnorePatterns, baseSettings, ${preset}, turboAddon } from '@thyi/oxc-config'`,
    "import { defineConfig } from 'oxlint'",
    '',
    'export default defineConfig({',
    `  extends: [${preset}, turboAddon],`,
    '  ignorePatterns: baseIgnorePatterns,',
    '  settings: baseSettings,',
    '})',
    '',
  ].join('\n')

const WORKSPACE_SCRIPTS = {
  lint: 'oxlint --fix',
  'lint:check': 'oxlint --type-aware --type-check --max-warnings=0',
}

const WORKSPACE_TOOLS = {
  '@acme/config': 'workspace:*',
  oxlint: 'catalog:',
  'oxlint-tsgolint': 'catalog:',
  typescript: 'catalog:',
}

describe(SLICE, () => {
  describe('Scenario: The owner sets up a monorepo', () => {
    it('creates packages/config with the oxlint and oxfmt configurations and gives the root and every workspace its own, then installs, lints and formats', () => {
      const scratch = createScratch(createMonorepoFiles())
      const packageManager = new PackageManagerFake()

      expect(setUp(scratch, packageManager)).toMatchObject({
        _tag: 'SetUp',
        presets: [
          { path: 'apps/mobile', preset: 'reactConfig' },
          { path: 'apps/web', preset: 'reactWebConfig' },
          { path: 'packages/config', preset: 'defaultConfig' },
          { path: 'packages/core', preset: 'defaultConfig' },
        ],
      })

      const read = (path: string): string | undefined => scratch.project.readText(path)

      expect({
        node: read('packages/config/oxlint/node.js'),
        react: read('packages/config/oxlint/react.js'),
        reactWeb: read('packages/config/oxlint/react-web.js'),
        own: read('packages/config/oxlint.config.ts'),
      }).toEqual({
        node: getConfigurationOf('defaultConfig'),
        react: getConfigurationOf('reactConfig'),
        reactWeb: getConfigurationOf('reactWebConfig'),
        own: "export { default } from '@acme/config/oxlint/node'\n",
      })
      expect(read('packages/config/oxfmt/index.js')).toContain(
        "import { oxfmtConfig } from '@thyi/oxc-config/oxfmt'",
      )
      expect(read('packages/config/oxlint/config.d.ts')).toContain(
        'declare const config: OxlintConfig',
      )
      expect(read('packages/config/oxfmt/index.d.ts')).toContain(
        'declare const config: OxfmtConfig',
      )
      expect(readPackageJson(scratch, 'packages/config/package.json')).toMatchObject({
        name: '@acme/config',
        exports: {
          './oxlint/*': { types: './oxlint/config.d.ts', default: './oxlint/*.js' },
          './oxfmt': { types: './oxfmt/index.d.ts', default: './oxfmt/index.js' },
        },
        scripts: WORKSPACE_SCRIPTS,
        dependencies: {
          '@thyi/oxc-config': 'catalog:',
          oxfmt: 'catalog:',
          oxlint: 'catalog:',
          'oxlint-tsgolint': 'catalog:',
        },
        devDependencies: { typescript: 'catalog:' },
      })

      expect(read('oxlint.config.ts')).toContain("import node from '@acme/config/oxlint/node'")
      expect(read('oxlint.config.ts')).toContain("'packages/', 'apps/', 'infra/'")
      expect(read('oxfmt.config.ts')).toContain("import config from '@acme/config/oxfmt'")
      expect(readPackageJson(scratch, 'package.json')).toMatchObject({
        scripts: {
          format: 'oxfmt',
          'format:check': 'oxfmt --check',
          lint: 'oxlint --fix --disable-nested-config && turbo run lint',
          'lint:check':
            'oxlint --type-aware --type-check --max-warnings=0 --disable-nested-config && turbo run lint:check',
        },
        devDependencies: {
          '@acme/config': 'workspace:*',
          '@thyi/oxc-config': 'catalog:',
          'lint-staged': 'catalog:',
          oxfmt: 'catalog:',
          oxlint: 'catalog:',
          'oxlint-tsgolint': 'catalog:',
          typescript: 'catalog:',
        },
      })

      expect({
        core: read('packages/core/oxlint.config.ts'),
        web: read('apps/web/oxlint.config.ts'),
        mobile: read('apps/mobile/oxlint.config.ts'),
      }).toEqual({
        core: "export { default } from '@acme/config/oxlint/node'\n",
        web: "export { default } from '@acme/config/oxlint/react-web'\n",
        mobile: "export { default } from '@acme/config/oxlint/react'\n",
      })
      expect(readPackageJson(scratch, 'apps/web/package.json')).toMatchObject({
        scripts: WORKSPACE_SCRIPTS,
        devDependencies: WORKSPACE_TOOLS,
      })

      expect(parse(read('pnpm-workspace.yaml') ?? '')).toMatchObject({
        catalog: {
          '@thyi/oxc-config': '4.3.0',
          'lint-staged': '17.6.0',
          oxfmt: '0.64.0',
          oxlint: '1.79.0',
          'oxlint-tsgolint': '7.0.2001',
          typescript: '6.0.3',
        },
      })
      expect(JSON.parse(read('turbo.json') ?? 'null')).toEqual({
        tasks: {
          build: { dependsOn: ['^build'] },
          lint: { dependsOn: ['^lint'] },
          'lint:check': { dependsOn: ['^build', '^lint:check'] },
        },
      })
      expect(packageManager.calls).toEqual(['install', 'lint', 'format'])
    })
  })

  describe('Scenario: A monorepo whose packages/config holds other tooling', () => {
    it('keeps its name and its exports, and adds the oxlint and oxfmt configurations', () => {
      const scratch = createScratch({
        ...createMonorepoFiles(),
        'packages/config/package.json': createPackageJsonFixture({
          name: '@acme/config',
          exports: { './typescript/*': './typescript/*.json' },
        }),
        'packages/config/typescript/node.json': '{}\n',
      })

      setUp(scratch)

      expect(readPackageJson(scratch, 'packages/config/package.json')).toMatchObject({
        name: '@acme/config',
        exports: {
          './typescript/*': './typescript/*.json',
          './oxlint/*': { types: './oxlint/config.d.ts', default: './oxlint/*.js' },
          './oxfmt': { types: './oxfmt/index.d.ts', default: './oxfmt/index.js' },
        },
      })
      expect(scratch.project.readText('packages/config/oxlint/node.js')).toBe(
        getConfigurationOf('defaultConfig'),
      )
    })
  })

  describe('Scenario: A monorepo whose packages export their own source condition', () => {
    it('gives each preset of packages/config the conditions its workspace tsconfig names', () => {
      const scratch = createScratch({
        ...createMonorepoFiles(),
        'tsconfig.json': JSON.stringify({ extends: '@acme/config/typescript/base', files: [] }),
        'packages/config/package.json': createPackageJsonFixture({
          name: '@acme/config',
          exports: { './typescript/*': './typescript/*.json' },
        }),
        'packages/config/typescript/base.json': JSON.stringify({
          compilerOptions: { customConditions: ['@acme/source'] },
        }),
      })

      setUp(scratch)

      const settings = "settings: createBaseSettings({ customConditions: ['@acme/source'] }),"
      const withConditions = (preset: string): string =>
        getConfigurationOf(preset)
          .replace('baseSettings,', 'createBaseSettings,')
          .replace('settings: baseSettings,', settings)
      expect(
        ['node', 'react', 'react-web'].map((file) =>
          scratch.project.readText(`packages/config/oxlint/${file}.js`),
        ),
      ).toEqual([
        withConditions('defaultConfig'),
        withConditions('reactConfig'),
        // As oxfmt prints it: the import on one line would be 101 columns wide, past the preset's 100
        withConditions('reactWebConfig').replace(
          'import { baseIgnorePatterns, createBaseSettings, reactWebConfig, turboAddon }',
          'import {\n  baseIgnorePatterns,\n  createBaseSettings,\n  reactWebConfig,\n  turboAddon,\n}',
        ),
      ])
      expect(setUp(scratch)).toMatchObject({ _tag: 'SetUp', written: [] })
    })
  })

  describe('Scenario: A workspace holding only a package.json', () => {
    it('gives it no oxlint configuration and no lint scripts', () => {
      const scratch = createScratch({
        ...createMonorepoFiles(),
        'packages/docs/package.json': createPackageJsonFixture({ name: '@acme/docs' }),
      })

      setUp(scratch)

      expect(scratch.project.readText('packages/docs/oxlint.config.ts')).toBeUndefined()
      expect(readPackageJson(scratch, 'packages/docs/package.json').scripts).toBeUndefined()
    })
  })

  describe("Scenario: A monorepo's format script under another name", () => {
    it("removes the root's other format script and moves its hook to the setup's name", () => {
      const hook = (command: string) => ['#!/bin/sh', command, ''].join('\n')
      const scratch = createScratch({
        ...createMonorepoFiles(),
        'package.json': createPackageJsonFixture({
          name: 'acme',
          private: true,
          scripts: { fmt: 'oxfmt .' },
        }),
        '.githooks/pre-commit': hook('pnpm fmt'),
      })

      setUp(scratch)

      expect({
        rootScripts: Object.keys(readPackageJson(scratch, 'package.json').scripts ?? {}),
        hook: scratch.project.readText('.githooks/pre-commit'),
      }).toEqual({
        rootScripts: ['format', 'format:check', 'lint', 'lint:check', 'prepare'],
        hook: hook('pnpm format'),
      })
    })
  })

  describe("Scenario: TypeScript a monorepo's tsconfigs leave out", () => {
    it("gives the root's and each workspace's include what its oxlint lints", () => {
      const tsconfig = (include: string) => `{ "include": [${include}] }\n`
      const scratch = createScratch({
        ...createMonorepoFiles(),
        'tsconfig.json': tsconfig('"scripts"'),
        'scripts/check.ts': 'export {}\n',
        'tools/release.ts': 'export {}\n',
        'packages/core/tsconfig.json': tsconfig('"src"'),
        'packages/core/scripts/generate.ts': 'export {}\n',
      })

      setUp(scratch)

      expect({
        rootTsconfig: scratch.project.readText('tsconfig.json'),
        coreTsconfig: scratch.project.readText('packages/core/tsconfig.json'),
      }).toEqual({
        rootTsconfig: tsconfig('"scripts", "tools"'),
        coreTsconfig: tsconfig('"src", "scripts"'),
      })
    })
  })

  describe('Scenario: A monorepo gets its git hooks at its root', () => {
    it('writes them with prepare, and commitlint from the catalog', () => {
      const scratch = createScratch(createMonorepoFiles())

      const answer = setUp(scratch)
      const catalog: unknown = parse(scratch.project.readText('pnpm-workspace.yaml') ?? '')

      expect(answer).toMatchObject({ gitHooks: { _tag: 'Written' } })
      expect({
        hooks: ['.githooks/pre-commit', '.githooks/commit-msg', 'commitlint.config.mjs'].map(
          (path) => scratch.project.readText(path) !== undefined,
        ),
        root: readPackageJson(scratch, 'package.json'),
        catalog,
      }).toMatchObject({
        hooks: [true, true, true],
        root: {
          scripts: { prepare: 'git config core.hooksPath .githooks' },
          devDependencies: { '@commitlint/cli': 'catalog:' },
        },
        catalog: { catalog: { '@commitlint/cli': '21.3.0' } },
      })
    })
  })

  describe("Scenario: A monorepo's root records its opt-outs", () => {
    it('records both in the root package.json, as a single package records them, and leaves out the package only its commit configurations import', () => {
      const scratch = createScratch(createMonorepoFiles())

      setUp(scratch, new PackageManagerFake(), { gitHooks: false, lintStaged: false })

      const root = readPackageJson(scratch, 'package.json')
      expect(root).toMatchObject({ 'oxc-config': { gitHooks: false, lintStaged: false } })
      expect(root.devDependencies).not.toHaveProperty('@thyi/oxc-config')
    })
  })

  describe("Scenario: A monorepo's own entries and options", () => {
    it("keeps the root's and a preset's ignore entries and packages/config's oxfmt options", () => {
      const scratch = createScratch(createMonorepoFiles())
      setUp(scratch)
      const read = (path: string) => scratch.project.readText(path) ?? ''
      const own = {
        'oxlint.config.ts': read('oxlint.config.ts').replace("'infra/']", "'infra/', 'docs/']"),
        'packages/config/oxlint/react-web.js': read('packages/config/oxlint/react-web.js').replace(
          'ignorePatterns: baseIgnorePatterns',
          "ignorePatterns: [...baseIgnorePatterns, '**/routeTree.gen.ts']",
        ),
        'packages/config/oxfmt/index.js': read('packages/config/oxfmt/index.js').replace(
          '  ...oxfmtConfig,\n',
          "  ...oxfmtConfig,\n  proseWrap: 'always',\n",
        ),
      }

      for (const [path, text] of Object.entries(own)) scratch.project.writeText(path, text)

      expect(setUp(scratch)).toMatchObject({ _tag: 'SetUp', written: [] })
      expect(Object.keys(own).map(read)).toEqual(Object.values(own))
    })
  })

  describe('Scenario: What a monorepo wrote and would lose', () => {
    it('is refused, each path named, in the root, a preset and a workspace, and nothing written', () => {
      const files = {
        ...createMonorepoFiles(),
        'oxlint.config.ts': 'export default { rules: {} }\n',
        'packages/config/package.json': createPackageJsonFixture({
          name: '@acme/config',
          exports: { './oxlint/*': './rules/*.js' },
        }),
        'packages/config/oxlint/react-web.js': getConfigurationOf('reactWebConfig').replace(
          '  settings: baseSettings,\n',
          "  settings: baseSettings,\n  rules: { 'react/todo': 'error' },\n",
        ),
        'packages/core/package.json': createPackageJsonFixture({
          name: '@acme/core',
          scripts: { lint: 'my-linter' },
        }),
        'packages/core/oxlint.config.ts': 'export default { rules: {} }\n',
      }
      const scratch = createScratch(files)

      expect(setUp(scratch)).toMatchObject({
        _tag: 'Refused',
        error: {
          code: 'destructive-action',
          paths: [
            'packages/config/oxlint/react-web.js',
            'packages/config/package.json#/exports/.~1oxlint~1*',
            'packages/core/oxlint.config.ts',
            'packages/core/package.json#/scripts/lint',
            'oxlint.config.ts',
          ],
        },
      })
      expect(Object.keys(files).map((path) => scratch.project.readText(path))).toEqual(
        Object.values(files),
      )
    })
  })

  describe("Scenario: A monorepo holding fitness's copy", () => {
    it("leaves packages/fitness as fitness's setup wrote it", () => {
      const copy = createPackageJsonFixture({ name: '@repo/fitness' })
      const scratch = createScratch({
        ...createMonorepoFiles(),
        'packages/fitness/package.json': copy,
        'packages/fitness/src/check.ts': 'export {}\n',
      })

      setUp(scratch)

      expect({
        manifest: scratch.project.readText('packages/fitness/package.json'),
        oxlint: scratch.project.readText('packages/fitness/oxlint.config.ts'),
      }).toEqual({ manifest: copy, oxlint: undefined })
    })
  })

  describe('Scenario: A single package that became a monorepo', () => {
    it("moves the root off the single package's configuration and scripts with no path allowed", () => {
      const scratch = createScratch({
        ...createMonorepoFiles(),
        'package.json': createPackageJsonFixture({
          name: 'acme',
          private: true,
          scripts: WORKSPACE_SCRIPTS,
        }),
        'oxlint.config.ts': getConfigurationOf('defaultConfig'),
      })

      expect(setUp(scratch)).toMatchObject({ _tag: 'SetUp' })
      expect(scratch.project.readText('oxlint.config.ts')).toContain('  ...node,\n')
    })
  })

  describe('Scenario: A workspace that depends on TypeScript 6 to run', () => {
    it('keeps its typescript in its dependencies, and adds none to its devDependencies', () => {
      const scratch = createScratch({
        ...createMonorepoFiles(),
        'pnpm-workspace.yaml':
          "packages:\n  - 'packages/*'\n  - 'apps/*'\ncatalog:\n  typescript: 6.0.3\n",
        'packages/checker/package.json': createPackageJsonFixture({
          name: '@acme/checker',
          dependencies: { typescript: 'catalog:' },
        }),
        'packages/checker/src/index.ts': 'export const checker = 1\n',
      })

      setUp(scratch)

      const { dependencies, devDependencies } = readPackageJson(
        scratch,
        'packages/checker/package.json',
      )
      expect(dependencies).toStrictEqual({ typescript: 'catalog:' })
      expect(devDependencies).not.toHaveProperty('typescript')
    })
  })

  describe('Scenario: A monorepo already set up', () => {
    it('writes nothing the second time', () => {
      const scratch = createScratch(createMonorepoFiles())
      setUp(scratch)

      expect(setUp(scratch)).toMatchObject({ _tag: 'SetUp', written: [] })
    })
  })
})
