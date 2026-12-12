<!-- Generated from src/architecture/public-contract.schema.json. Do not edit: change the contract, record it, and the pre-commit hook writes this page again. -->

# Contract reference of `@thyi/oxc-config`

What `@thyi/oxc-config`'s contract makes possible, and nothing else: this page is generated from its recorded contract.

## Command line

- **program**: oxc-config
- **run**: pnpm dlx @thyi/oxc-config setup
- **commands**:
  - **setup**:
    - **arguments**: [--lint-staged | --no-lint-staged]
    - **description**: Sets the project up, once, from its root, so it formats with oxfmt and lints with oxlint configured from `@thyi/oxc-config`, and leaves it nothing to do by hand: writes `oxlint.config.ts`, `oxfmt.config.ts` and, unless the project opted out, `lint-staged.config.mjs`; moves it off Prettier and its own ESLint (`projectLayout`); adds the scripts and the exact development dependencies to package.json; turns CI's `lint` and `format` into their checks; writes the editor's settings; then runs `pnpm install`, `pnpm lint` and `pnpm format`, so the fixes oxlint writes are formatted (`runs`). In a pnpm + Turborepo monorepo (`projectLayout.workspace`) the configurations go into the monorepo's `packages/config` (`projectLayout.configPackage`), created when it has none; each workspace holding code (a `src` folder or a tsconfig.json) gets an `oxlint.config.ts` reading the configuration its dependencies call for, the `lint` and `lint:check` scripts and its tools from the catalog; the root lints its own tooling, then every workspace through turbo (`monorepoScripts`), and turbo.json gains the lint tasks. Run again, it writes nothing it already wrote.
- **options**:
  - **lintStaged**: `--no-lint-staged` opts the project out of lint-staged, recorded in package.json (`oxc-config.lintStaged: false`) so a later run keeps it; `--lint-staged` opts it in again. With neither, a project that did not opt out gets it.
- **output**: The preset it chose (in a monorepo, one line per workspace holding code: `preset: <preset> (<folder>)`), what the command wrote and removed, one line each, then what it ran, on standard output; a refusal on standard error.
- **exitCodes**:
  - **0**: The project is set up, formatted, and lints clean, or already was.
  - **1**: Refused, writing nothing: no package.json.
  - **2**: A usage error: no command, an unknown one, an unknown option, or an argument the command does not take.
  - **3**: The project is set up, but a run failed (`runs`): `pnpm install` or `pnpm format` failed, or oxlint reports problems `--fix` could not fix, which `pnpm lint:check` lists.
- **packageScripts**:
  - **format**:
    - **command**: oxfmt
    - **description**: Formats the project.
  - **format:check**:
    - **command**: oxfmt --check
    - **description**: Fails on a file oxfmt would change; what CI runs.
  - **lint**:
    - **command**: oxlint --fix
    - **description**: Lints the project, fixing what it can.
  - **lint:check**:
    - **command**: oxlint --type-aware --type-check --max-warnings=0
    - **description**: Fails on any problem or warning, with type-aware rules; what CI runs.
- **monorepoScripts**:
  - **lint**:
    - **command**: oxlint --fix --disable-nested-config && turbo run lint
    - **description**: In a monorepo's root: lints the root's own tooling, then every workspace through its `lint` script, fixing what it can.
  - **lint:check**:
    - **command**: oxlint --type-aware --type-check --max-warnings=0 --disable-nested-config && turbo run lint:check
    - **description**: In a monorepo's root: fails on any problem or warning in the root's own tooling, then in every workspace through its `lint:check` script; what CI runs.
- **lintStaged**:
  - **Written**: lint-staged formats and lints the staged files before each commit
  - **InPlace**: lint-staged was already in place
  - **OptedOut**: no lint-staged: the project opted out (`--lint-staged` opts it in again)
  - **Own**: kept the project's own lint-staged configuration:
- **runs**:
  - **Ran**: ran
  - **Failed**: failed, its output above says why:
  - **LintFailed**: oxlint reports problems `--fix` could not fix; `pnpm lint:check` lists them, to fix by hand
- **nothingWritten**: wrote nothing: the project is already set up

## Project layout

- **oxlintConfiguration**:
  - **path**: oxlint.config.ts
  - **description**: Oxlint's configuration, in one shape: `extends` the preset the project's dependencies call for (`reactConfig` with react-native or expo, `reactWebConfig` with react, `defaultConfig` otherwise) and `turboAddon` where `turbo.json` exists, `ignorePatterns: baseIgnorePatterns`, `settings: baseSettings`.
- **oxfmtConfiguration**:
  - **path**: oxfmt.config.ts
  - **description**: Oxfmt's configuration: `@thyi/oxc-config`'s `oxfmtConfig`, with the project's ignore list carried over from `.prettierignore` (when Prettier read it: a script passing `--ignore-path` without naming it replaced it) or `.oxfmtrc.json`, comments kept, and `CHANGELOG.md` in a project released by release-it.
- **lintStagedConfiguration**:
  - **path**: lint-staged.config.mjs
  - **description**: Re-exports `@thyi/oxc-config/lint-staged`: before each commit, oxfmt formats the staged files and oxlint fixes the staged code. release-it-config's pre-commit hook runs lint-staged wherever it is installed. Not written when the project opted out.
- **otherLintStagedConfigurations**:
  - **paths**: `lint-staged.config.js`, `lint-staged.config.cjs`, `lint-staged.config.ts`, `.lintstagedrc`, `.lintstagedrc.json`, `.lintstagedrc.yaml`, `.lintstagedrc.yml`, `.lintstagedrc.js`, `.lintstagedrc.cjs`, `.lintstagedrc.mjs`
  - **description**: A lint-staged configuration of the project's own (one of these, a `lint-staged.config.mjs` other than the setup's, or package.json's `lint-staged` key): kept as written, none written, no lint-staged version set.
- **packageJson**:
  - **path**: package.json
  - **description**: Gains the scripts `format` (`oxfmt`), `format:check` (`oxfmt --check`), `lint` (`oxlint --fix`) and `lint:check` (`oxlint --type-aware --type-check --max-warnings=0`), and in its devDependencies oxfmt, oxlint, oxlint-tsgolint, lint-staged and `@thyi/oxc-config` at the setup's exact versions, with typescript 6.0.3, the library the presets' import rules need (a TypeScript 7 moves to `ts7`, its `tsc` called by path). Loses Prettier and its plugins from its devDependencies, the `prettier` and `eslintConfig` keys, and, where the project had an ESLint configuration, ESLint and its plugins from its devDependencies; a Prettier or ESLint in its dependencies or peerDependencies is the product's and stays. `oxc-config.lintStaged: false` records that the project opted out of lint-staged. A script of the project's own that runs oxfmt or Prettier under another name (`fmt`, `fmt:check`) goes, and every call of it in the scripts, the workflows and the git hooks comes to run `format`, or `format:check` when it checks: one name for each script.
- **tsconfig**:
  - **path**: tsconfig.json
  - **description**: When its `include` lists what it holds, it gains each folder, and each file at the root, that holds TypeScript oxlint lints and the include leaves out, its comments kept: `lint:check`'s `--type-check` reads a file outside the tsconfig with no compiler options (no Node types). A folder the project excludes, one the presets ignore (`dist`, `node_modules`…) and one `.gitignore` names are not added; a tsconfig with no `include` stays as written: it holds every file, or only the `files` it names (a monorepo root's solution file, whose `"files": []` is the project's choice).
- **gitHooksFolders**:
  - **paths**: `.githooks`, `.husky`
  - **description**: In each git hook, a call of a format script under another name comes to run `format` or `format:check`, as in package.json.
- **editorSettings**:
  - **path**: .vscode/settings.json
  - **description**: The Oxc extension formats on save and fixes what oxlint can: `editor.defaultFormatter` `oxc.oxc-vscode`, `editor.formatOnSave`, `source.fixAll.oxc`; the project's other settings are kept.
- **editorExtensions**:
  - **path**: .vscode/extensions.json
  - **description**: Recommends `oxc.oxc-vscode`, beside the project's other recommendations.
- **gitignore**:
  - **path**: .gitignore
  - **description**: Gains `!.vscode/` and `!.vscode/**`: the owner's global git excludes ignore `.vscode`, and the editor settings are the project's.
- **turbo**:
  - **path**: turbo.json
  - **description**: A Turborepo project: its oxlint configuration adds `turboAddon`.
- **workspace**:
  - **path**: pnpm-workspace.yaml
  - **description**: A pnpm workspace when it lists `packages`: the monorepo layout, whose catalog gains the tools at the setup's versions.
- **configPackage**:
  - **path**: packages/config
  - **description**: A monorepo's tooling package (`@<scope>/config`): the setup writes the oxlint configurations there, `oxlint/node.js`, `oxlint/react.js` and `oxlint/react-web.js`, and the oxfmt one, `oxfmt/index.js`, which each workspace and the root read; it creates the package when the monorepo has none.
- **prettierConfigurations**:
  - **paths**: `.prettierrc`, `.prettierrc.json`, `.prettierrc.yaml`, `.prettierrc.yml`, `.prettierrc.json5`, `.prettierrc.js`, `.prettierrc.cjs`, `.prettierrc.mjs`, `.prettierrc.ts`, `.prettierrc.toml`, `prettier.config.js`, `prettier.config.cjs`, `prettier.config.mjs`, `prettier.config.ts`, `.prettierignore`, `.oxfmtrc.json`
  - **description**: Every other formatter configuration: removed, its ignore list carried into `oxfmt.config.ts`.
- **eslintConfigurations**:
  - **paths**: `eslint.config.js`, `eslint.config.cjs`, `eslint.config.mjs`, `eslint.config.ts`, `.eslintrc`, `.eslintrc.js`, `.eslintrc.cjs`, `.eslintrc.json`, `.eslintrc.yaml`, `.eslintrc.yml`, `.eslintignore`, `tsconfig.eslint.json`
  - **description**: The project's own ESLint configuration: removed, with ESLint and its plugins in its devDependencies.
- **changelog**:
  - **path**: CHANGELOG.md
  - **description**: In a project released by release-it (in its devDependencies), oxfmt's ignore list holds it: release-it writes it in a form the format check refuses.
- **workflowsFolder**:
  - **path**: .github/workflows
  - **description**: In each workflow, a format script under another name comes to be called by the setup's name, then `pnpm lint` and `pnpm format` (with or without `run`) come to run `lint:check` and `format:check`: CI checks, it never rewrites.
