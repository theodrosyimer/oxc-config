/**
 * A monorepo's `packages/config` (owner, 2026-12-11: every monorepo keeps its tooling
 * configuration there): the oxlint configuration of each preset and the oxfmt one, their types,
 * and the exports and dependencies that make them `@<scope>/config/oxlint/<file>` and
 * `@<scope>/config/oxfmt`. What the package already holds is kept.
 */
import { z } from 'zod'

import { COMMAND_LINE } from '#/setup/contracts/command-line'
import { CONFIG_PACKAGE_PATH, WORKSPACE_FOLDERS } from '#/setup/contracts/project-layout'
import {
  OXFMT_PRESET,
  type Preset,
  createOxfmtConfiguration,
  createOxlintConfiguration,
  readOwnIgnorePatterns,
} from '#/setup/domain/configuration-files'
import { sortByKey } from '#/setup/domain/package-json'
import { keepOxfmtConfiguration } from '#/setup/domain/project-files'

/** The file under `packages/config/oxlint/` holding each preset's whole configuration. */
export const PRESET_FILE_BY_PRESET = {
  defaultConfig: 'node',
  reactConfig: 'react',
  reactWebConfig: 'react-web',
} as const satisfies Record<Preset, string>

const OXFMT_PATH = `${CONFIG_PACKAGE_PATH}/oxfmt/index.js`

const PRESETS = ['defaultConfig', 'reactConfig', 'reactWebConfig'] as const satisfies Array<Preset>

const OXLINT_TYPES = [
  "import type { OxlintConfig } from 'oxlint'",
  '',
  'declare const config: OxlintConfig',
  'export default config',
  '',
].join('\n')

const OXFMT_TYPES = [
  "import type { OxfmtConfig } from 'oxfmt'",
  '',
  'declare const config: OxfmtConfig',
  'export default config',
  '',
].join('\n')

/** The compiler options the package's type-aware lint reads its JavaScript with. */
const TSCONFIG = `${JSON.stringify(
  {
    compilerOptions: {
      allowJs: true,
      noEmit: true,
      module: 'nodenext',
      moduleResolution: 'nodenext',
      strict: true,
      skipLibCheck: true,
    },
    include: ['oxlint/**/*', 'oxfmt/**/*', 'oxlint.config.ts'],
  },
  null,
  2,
)}\n`

const EXPORTS = {
  './oxlint/*': { types: './oxlint/config.d.ts', default: './oxlint/*.js' },
  './oxfmt': { types: './oxfmt/index.d.ts', default: './oxfmt/index.js' },
}

const DEPENDENCIES = {
  '@thyi/oxc-config': 'catalog:',
  oxfmt: 'catalog:',
  oxlint: 'catalog:',
  'oxlint-tsgolint': 'catalog:',
}

/** The two scripts every workspace holding code lints itself with, as a single package does. */
export const WORKSPACE_SCRIPTS = {
  lint: COMMAND_LINE.packageScripts.lint.command,
  'lint:check': COMMAND_LINE.packageScripts['lint:check'].command,
}

/** A workspace's oxlint.config.ts: the configuration of `packages/config` its preset names. */
export const createWorkspaceOxlintConfiguration = (scope: string, preset: Preset): string =>
  `export { default } from '${scope}/config/oxlint/${PRESET_FILE_BY_PRESET[preset]}'\n`

/** The list a root's oxlint.config.ts starts from: the node configuration's and each workspace's folder. */
const ROOT_IGNORE_PATTERNS = `[...(node.ignorePatterns ?? []), ${WORKSPACE_FOLDERS.map((folder) => `'${folder}/'`).join(', ')}]`

/**
 * The root's oxlint.config.ts: the node configuration, every workspace left to its own, the ignore
 * list the root holds with entries of its own kept.
 */
export const createRootOxlintConfiguration = (scope: string, current?: string): string =>
  [
    `import node from '${scope}/config/oxlint/node'`,
    "import { defineConfig } from 'oxlint'",
    '',
    '// The root lints its own tooling: every workspace lints with its own configuration, through',
    '// turbo.',
    'export default defineConfig({',
    '  ...node,',
    `  ignorePatterns: ${readOwnIgnorePatterns(current, '...(node.ignorePatterns ?? [])') ?? ROOT_IGNORE_PATTERNS},`,
    '})',
    '',
  ].join('\n')

/**
 * The files of `packages/config` the setup owns, each preset given the conditions the monorepo's
 * tsconfig names and the ignore entries it holds of its own, and its tsconfig.json when it has none: one it has is the owner's, extended from
 * the monorepo's own TypeScript configuration (edec's).
 */
export const createConfigPackageFiles = (
  scope: string,
  isTurborepo: boolean,
  hasTsconfig: boolean,
  customConditions: ReadonlyArray<string>,
  readText: (path: string) => string | undefined,
): Array<[string, string]> => [
  ...PRESETS.map((preset): [string, string] => {
    const path = `${CONFIG_PACKAGE_PATH}/oxlint/${PRESET_FILE_BY_PRESET[preset]}.js`

    return [path, createOxlintConfiguration(preset, isTurborepo, customConditions, readText(path))]
  }),
  [`${CONFIG_PACKAGE_PATH}/oxlint/config.d.ts`, OXLINT_TYPES],
  // Kept when the monorepo has it, with the options it adds, as a root's oxfmt.config.ts is
  [
    OXFMT_PATH,
    keepOxfmtConfiguration(readText(OXFMT_PATH), OXFMT_PRESET) ?? createOxfmtConfiguration([]),
  ],
  [`${CONFIG_PACKAGE_PATH}/oxfmt/index.d.ts`, OXFMT_TYPES],
  [
    `${CONFIG_PACKAGE_PATH}/oxlint.config.ts`,
    createWorkspaceOxlintConfiguration(scope, 'defaultConfig'),
  ],
  ...(hasTsconfig
    ? []
    : [[`${CONFIG_PACKAGE_PATH}/tsconfig.json`, TSCONFIG] satisfies [string, string]]),
]

const configPackageSchema = z.looseObject({
  exports: z.record(z.string(), z.unknown()).optional(),
  scripts: z.record(z.string(), z.string()).optional(),
  dependencies: z.record(z.string(), z.string()).optional(),
  devDependencies: z.record(z.string(), z.string()).optional(),
})

/**
 * `packages/config/package.json`: created as `@<scope>/config` when the package does not exist;
 * else kept, its exports, scripts and dependencies gaining the setup's.
 */
export const updateConfigPackageJson = (text: string | undefined, scope: string): string => {
  const raw: Record<string, unknown> =
    text === undefined
      ? { name: `${scope}/config`, private: true, type: 'module' }
      : z.record(z.string(), z.unknown()).parse(JSON.parse(text))
  const current = configPackageSchema.parse(raw)

  return `${JSON.stringify(
    {
      ...raw,
      exports: { ...current.exports, ...EXPORTS },
      scripts: { ...current.scripts, ...WORKSPACE_SCRIPTS },
      dependencies: sortByKey({ ...current.dependencies, ...DEPENDENCIES }),
      devDependencies: sortByKey({ typescript: 'catalog:', ...current.devDependencies }),
    },
    null,
    2,
  )}\n`
}
