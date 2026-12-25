/**
 * Where the setup reads and writes in a project, each path from the project's root. The command
 * reads them from here, and the contract records them, so the contract reference and the program
 * cannot say different things.
 */
export const PROJECT_LAYOUT = {
  oxlintConfiguration: {
    path: 'oxlint.config.ts',
    description:
      "Oxlint's configuration, in one shape: `extends` the preset the project's dependencies call for (`reactConfig` with react-native or expo, `reactWebConfig` with react, `defaultConfig` otherwise) and `turboAddon` where `turbo.json` exists, `ignorePatterns: baseIgnorePatterns`, `settings: baseSettings`, or `settings: createBaseSettings({ customConditions })` with the conditions the project's tsconfig.json names (its own `compilerOptions.customConditions`, else those of the tsconfig it extends, the last of a list naming them, a monorepo's workspace package read where it is) when they are other than `@repo/source`. The project's own entries of `ignorePatterns`, after the preset's, are kept as written; a configuration that adds anything else is the project's, replaced only when `--allow-destructive` names it.",
  },
  oxfmtConfiguration: {
    path: 'oxfmt.config.ts',
    description:
      "Oxfmt's configuration: `@thyi/oxc-config`'s `oxfmtConfig`, with the project's ignore list carried over from `.prettierignore` (when Prettier read it: a script passing `--ignore-path` without naming it replaced it) or `.oxfmtrc.json`, comments kept, and `CHANGELOG.md` in a project released by release-it; a list of its own spreads the preset's patterns first, which it would replace, and a kept configuration whose list drops them gains that spread.",
  },
  lintStagedConfiguration: {
    path: 'lint-staged.config.mjs',
    description:
      'Re-exports `@thyi/oxc-config/lint-staged`: before each commit, oxfmt formats the staged files and oxlint fixes the staged code, run by the pre-commit hook the setup writes (`preCommitHook`). Not written when the project opted out.',
  },
  otherLintStagedConfigurations: {
    paths: [
      'lint-staged.config.js',
      'lint-staged.config.cjs',
      'lint-staged.config.ts',
      '.lintstagedrc',
      '.lintstagedrc.json',
      '.lintstagedrc.yaml',
      '.lintstagedrc.yml',
      '.lintstagedrc.js',
      '.lintstagedrc.cjs',
      '.lintstagedrc.mjs',
    ],
    description:
      "A lint-staged configuration of the project's own (one of these, a `lint-staged.config.mjs` other than the setup's, or package.json's `lint-staged` key): kept as written, none written, no lint-staged version set.",
  },
  packageJson: {
    path: 'package.json',
    description:
      "Gains the scripts `format` (`oxfmt`), `format:check` (`oxfmt --check`), `lint` (`oxlint --fix`) and `lint:check` (`oxlint --type-aware --type-check --max-warnings=0`), and in its devDependencies oxfmt, oxlint, oxlint-tsgolint, lint-staged and `@thyi/oxc-config` at the setup's exact versions, with typescript 6.0.3, the library the presets' import rules need (a TypeScript 7 moves to `ts7`, its `tsc` called by path; a TypeScript 6 in its dependencies is the product's, and none is added). Loses Prettier and its plugins from its devDependencies, the `prettier` and `eslintConfig` keys, and, where the project had an ESLint configuration, ESLint and its plugins from its devDependencies; a Prettier or ESLint in its dependencies or peerDependencies is the product's and stays. `oxc-config.lintStaged: false` records that the project opted out of lint-staged. With the git hooks, `@commitlint/cli` at the setup's exact version and a `prepare` pointing git at `.githooks` (after what the project's own `prepare` does), husky leaving both; `oxc-config.gitHooks: false` records that the project opted out of them. A script of the project's own that runs oxfmt or Prettier under another name (`fmt`, `fmt:check`) goes, and every call of it in the scripts, the workflows and the git hooks comes to run `format`, or `format:check` when it checks: one name for each script. A `format`, `format:check`, `lint` or `lint:check` script that runs anything else, and the `prettier` and `eslintConfig` keys, go only when `--allow-destructive` names them (`package.json#/scripts/lint`).",
  },
  tsconfig: {
    path: 'tsconfig.json',
    description:
      "When its `include` lists what it holds, it gains each folder, and each file at the root, that holds TypeScript oxlint lints and the include leaves out, its comments kept: `lint:check`'s `--type-check` reads a file outside the tsconfig with no compiler options (no Node types). A folder the project excludes, one the presets ignore (`dist`, `node_modules`…) and one `.gitignore` names are not added; a tsconfig with no `include` stays as written: it holds every file, or only the `files` it names (a monorepo root's solution file, whose `\"files\": []` is the project's choice).",
  },
  gitHooksFolders: {
    paths: ['.githooks', '.husky'],
    description:
      'In each git hook, a call of a format script under another name comes to run `format` or `format:check`, as in package.json.',
  },
  preCommitHook: {
    path: '.githooks/pre-commit',
    description:
      "The pre-commit hook, in git's own hooks folder, which package.json's `prepare` points git at (`git config core.hooksPath .githooks`): it runs `pnpm exec lint-staged` when lint-staged is installed (`node_modules/.bin/lint-staged`), a failure stopping the commit before any line the project adds below, and nothing in a project that opted out of it. Written executable when absent, or when its text is exactly one release-it-config's setup wrote, in any of its versions, as the hooks moved from that setup to this one; the lines this setup wrote up to 5.0.2, which let a commit through when lint-staged failed, are replaced, the project's own lines around them kept; one of the project's own is kept as written, a release-it-config hook the project changed included.",
  },
  commitMessageHook: {
    path: '.githooks/commit-msg',
    description:
      'The commit-msg hook: it runs `pnpm exec commitlint --edit "$1"`, so a commit whose message the commitlint preset refuses never happens. Written executable as the pre-commit hook is.',
  },
  huskyHooks: {
    path: '.husky',
    description:
      "Husky's folder (husky is no longer maintained): each hook it holds moves to `.githooks` as written, unless `.githooks` holds one by that name or the hook is exactly one release-it-config's setup wrote, then the folder goes, with husky from devDependencies and `prepare`.",
  },
  commitlintConfiguration: {
    path: 'commitlint.config.mjs',
    description:
      "Re-exports `@thyi/oxc-config/commitlint`: the commit types the release configuration knows, and the preset's rules for the header and the body. Written when the project has no commitlint configuration of its own; the one release-it-config's setup wrote (extending `./node_modules/@thyi/release-it-config/commitlint.config.js`) is replaced.",
  },
  otherCommitlintConfigurations: {
    paths: [
      'commitlint.config.js',
      'commitlint.config.cjs',
      'commitlint.config.ts',
      '.commitlintrc',
      '.commitlintrc.json',
      '.commitlintrc.yaml',
      '.commitlintrc.yml',
      '.commitlintrc.js',
      '.commitlintrc.cjs',
      '.commitlintrc.mjs',
    ],
    description:
      'A commitlint configuration the project already has: kept as it is, and none written.',
  },
  otherHookManagers: {
    paths: [
      'lefthook.yml',
      'lefthook.yaml',
      'lefthook.json',
      '.lefthook.yml',
      '.lefthook.yaml',
      '.pre-commit-config.yaml',
      '.git/hooks/pre-commit',
    ],
    description:
      "Another tool's git hooks, as git's `core.hooksPath` (other than `.githooks` and husky's `.husky/_`) or package.json's `simple-git-hooks` also tell: the setup writes no hook, no commitlint configuration and no `prepare` then, and leaves them as they are.",
  },
  editorSettings: {
    path: '.vscode/settings.json',
    description:
      "The Oxc extension formats on save and fixes what oxlint can: `editor.defaultFormatter` `oxc.oxc-vscode`, `editor.formatOnSave`, `source.fixAll.oxc`; the project's other settings are kept; one of these it set otherwise is replaced only when `--allow-destructive` names it (`.vscode/settings.json#/editor.defaultFormatter`).",
  },
  editorExtensions: {
    path: '.vscode/extensions.json',
    description: "Recommends `oxc.oxc-vscode`, beside the project's other recommendations.",
  },
  gitignore: {
    path: '.gitignore',
    description:
      "Gains `!.vscode/` and `!.vscode/**`: the owner's global git excludes ignore `.vscode`, and the editor settings are the project's.",
  },
  turbo: {
    path: 'turbo.json',
    description: 'A Turborepo project: its oxlint configuration adds `turboAddon`.',
  },
  workspace: {
    path: 'pnpm-workspace.yaml',
    description:
      "A pnpm workspace when it lists `packages` other than `packages/fitness`, the copy `@thyi/fitness`'s setup writes into a single package too: the monorepo layout, whose catalog gains the tools at the setup's versions.",
  },
  configPackage: {
    path: 'packages/config',
    description:
      "A monorepo's tooling package (`@<scope>/config`): the setup writes the oxlint configurations there, `oxlint/node.js`, `oxlint/react.js` and `oxlint/react-web.js`, and the oxfmt one, `oxfmt/index.js`, which each workspace and the root read; it creates the package when the monorepo has none.",
  },
  prettierConfigurations: {
    paths: [
      '.prettierrc',
      '.prettierrc.json',
      '.prettierrc.yaml',
      '.prettierrc.yml',
      '.prettierrc.json5',
      '.prettierrc.js',
      '.prettierrc.cjs',
      '.prettierrc.mjs',
      '.prettierrc.ts',
      '.prettierrc.toml',
      'prettier.config.js',
      'prettier.config.cjs',
      'prettier.config.mjs',
      'prettier.config.ts',
      '.prettierignore',
      '.oxfmtrc.json',
    ],
    description:
      'Every other formatter configuration: removed, its ignore list carried into `oxfmt.config.ts`; one that holds more than an ignore list only when `--allow-destructive` names it.',
  },
  eslintConfigurations: {
    paths: [
      'eslint.config.js',
      'eslint.config.cjs',
      'eslint.config.mjs',
      'eslint.config.ts',
      '.eslintrc',
      '.eslintrc.js',
      '.eslintrc.cjs',
      '.eslintrc.json',
      '.eslintrc.yaml',
      '.eslintrc.yml',
      '.eslintignore',
      'tsconfig.eslint.json',
    ],
    description:
      "The project's own ESLint configuration: removed, with ESLint and its plugins in its devDependencies, each file once `--allow-destructive` names it.",
  },
  changelog: {
    path: 'CHANGELOG.md',
    description:
      "In a project released by release-it (in its devDependencies), oxfmt's ignore list holds it: release-it writes it in a form the format check refuses.",
  },
  workflowsFolder: {
    path: '.github/workflows',
    description:
      "In each workflow, a format script under another name comes to be called by the setup's name, then `pnpm lint` and `pnpm format` (with or without `run`) come to run `lint:check` and `format:check`: CI checks, it never rewrites.",
  },
} as const

/** The root's folders that hold workspaces: its own oxlint leaves them to theirs. */
export const WORKSPACE_FOLDERS = ['packages', 'apps', 'infra']
export const OXLINT_CONFIGURATION_PATH = PROJECT_LAYOUT.oxlintConfiguration.path
export const OXFMT_CONFIGURATION_PATH = PROJECT_LAYOUT.oxfmtConfiguration.path
export const LINT_STAGED_CONFIGURATION_PATH = PROJECT_LAYOUT.lintStagedConfiguration.path
export const PACKAGE_JSON_PATH = PROJECT_LAYOUT.packageJson.path
export const EDITOR_SETTINGS_PATH = PROJECT_LAYOUT.editorSettings.path
export const EDITOR_EXTENSIONS_PATH = PROJECT_LAYOUT.editorExtensions.path
export const GITIGNORE_PATH = PROJECT_LAYOUT.gitignore.path
export const TURBO_PATH = PROJECT_LAYOUT.turbo.path
export const WORKSPACE_PATH = PROJECT_LAYOUT.workspace.path
export const PRETTIER_CONFIGURATION_PATHS = PROJECT_LAYOUT.prettierConfigurations.paths
export const ESLINT_CONFIGURATION_PATHS = PROJECT_LAYOUT.eslintConfigurations.paths
export const WORKFLOWS_FOLDER_PATH = PROJECT_LAYOUT.workflowsFolder.path
export const CHANGELOG_PATH = PROJECT_LAYOUT.changelog.path
export const OTHER_LINT_STAGED_CONFIGURATION_PATHS =
  PROJECT_LAYOUT.otherLintStagedConfigurations.paths
export const CONFIG_PACKAGE_PATH = PROJECT_LAYOUT.configPackage.path
export const TSCONFIG_PATH = PROJECT_LAYOUT.tsconfig.path
export const GIT_HOOKS_FOLDER_PATHS = PROJECT_LAYOUT.gitHooksFolders.paths
export const HOOKS_FOLDER_PATH = PROJECT_LAYOUT.gitHooksFolders.paths[0]
export const PRE_COMMIT_HOOK_PATH = PROJECT_LAYOUT.preCommitHook.path
export const COMMIT_MESSAGE_HOOK_PATH = PROJECT_LAYOUT.commitMessageHook.path
export const HUSKY_FOLDER_PATH = PROJECT_LAYOUT.huskyHooks.path
export const COMMITLINT_CONFIGURATION_PATH = PROJECT_LAYOUT.commitlintConfiguration.path
export const OTHER_COMMITLINT_CONFIGURATION_PATHS =
  PROJECT_LAYOUT.otherCommitlintConfigurations.paths
export const OTHER_HOOK_MANAGER_PATHS = PROJECT_LAYOUT.otherHookManagers.paths
