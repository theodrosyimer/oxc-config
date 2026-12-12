/**
 * The command line's words: its command, its options, its output and its exit codes. The CLI
 * (`src/cli.ts`) reads them from here, and the contract records them, so the contract reference
 * and the program cannot say different things.
 */
export const COMMAND_LINE = {
  program: 'oxc-config',
  run: 'pnpm dlx @thyi/oxc-config setup',
  commands: {
    setup: {
      arguments: '[--lint-staged | --no-lint-staged] [--git-hooks | --no-git-hooks]',
      description:
        "Sets the project up, once, from its root, so it formats with oxfmt and lints with oxlint configured from `@thyi/oxc-config`, and leaves it nothing to do by hand: writes `oxlint.config.ts`, `oxfmt.config.ts` and, unless the project opted out, `lint-staged.config.mjs`; moves it off Prettier and its own ESLint (`projectLayout`); adds the scripts and the exact development dependencies to package.json; turns CI's `lint` and `format` into their checks; writes the editor's settings; gives the project its git hooks, in git's own hooks folder, unless it opted out or another tool manages them (`gitHooks`): `.githooks/pre-commit` running lint-staged, `.githooks/commit-msg` running commitlint with the commitlint preset, `commitlint.config.mjs`, `prepare` pointing git there and `@commitlint/cli`, a project on husky moved off it (`projectLayout.huskyHooks`); then runs `pnpm install`, `pnpm lint` and `pnpm format`, so the fixes oxlint writes are formatted (`runs`). In a pnpm + Turborepo monorepo (`projectLayout.workspace`) the configurations go into the monorepo's `packages/config` (`projectLayout.configPackage`), created when it has none; each workspace holding code (a `src` folder or a tsconfig.json) gets an `oxlint.config.ts` reading the configuration its dependencies call for, the `lint` and `lint:check` scripts and its tools from the catalog; the root lints its own tooling, then every workspace through turbo (`monorepoScripts`), and turbo.json gains the lint tasks. Run again, it writes nothing it already wrote.",
    },
  },
  options: {
    lintStaged:
      '`--no-lint-staged` opts the project out of lint-staged, recorded in package.json (`oxc-config.lintStaged: false`) so a later run keeps it; `--lint-staged` opts it in again. With neither, a project that did not opt out gets it.',
    gitHooks:
      '`--no-git-hooks` opts the project out of the git hooks, recorded in package.json (`oxc-config.gitHooks: false`) so a later run keeps it; `--git-hooks` opts it in again. With neither, a project that did not opt out gets them.',
  },
  output:
    'The preset it chose (in a monorepo, one line per workspace holding code: `preset: <preset> (<folder>)`), what the command wrote and removed, one line each, then what it ran, on standard output; a refusal on standard error.',
  exitCodes: {
    '0': 'The project is set up, formatted, and lints clean, or already was.',
    '1': 'Refused, writing nothing: no package.json.',
    '2': 'A usage error: no command, an unknown one, an unknown option, or an argument the command does not take.',
    '3': 'The project is set up, but a run failed (`runs`): `pnpm install` or `pnpm format` failed, or oxlint reports problems `--fix` could not fix, which `pnpm lint:check` lists.',
  },
  packageScripts: {
    format: { command: 'oxfmt', description: 'Formats the project.' },
    'format:check': {
      command: 'oxfmt --check',
      description: 'Fails on a file oxfmt would change; what CI runs.',
    },
    lint: { command: 'oxlint --fix', description: 'Lints the project, fixing what it can.' },
    'lint:check': {
      command: 'oxlint --type-aware --type-check --max-warnings=0',
      description: 'Fails on any problem or warning, with type-aware rules; what CI runs.',
    },
  },
  monorepoScripts: {
    lint: {
      command: 'oxlint --fix --disable-nested-config && turbo run lint',
      description:
        "In a monorepo's root: lints the root's own tooling, then every workspace through its `lint` script, fixing what it can.",
    },
    'lint:check': {
      command:
        'oxlint --type-aware --type-check --max-warnings=0 --disable-nested-config && turbo run lint:check',
      description:
        "In a monorepo's root: fails on any problem or warning in the root's own tooling, then in every workspace through its `lint:check` script; what CI runs.",
    },
  },
  lintStaged: {
    Written: 'lint-staged formats and lints the staged files before each commit',
    InPlace: 'lint-staged was already in place',
    OptedOut: 'no lint-staged: the project opted out (`--lint-staged` opts it in again)',
    Own: "kept the project's own lint-staged configuration:",
  },
  gitHooks: {
    Kept: "kept the project's own git hooks, managed by",
    Written: 'wrote the git hooks: lint-staged before a commit, commitlint on its message',
    OptedOut: 'wrote no git hook: the project opted out (`--git-hooks` opts it in again)',
    InPlace: 'the git hooks were already in place',
    Removed: "moved husky's hooks there and removed",
  },
  runs: {
    Ran: 'ran',
    Failed: 'failed, its output above says why:',
    LintFailed:
      'oxlint reports problems `--fix` could not fix; `pnpm lint:check` lists them, to fix by hand',
  },
  nothingWritten: 'wrote nothing: the project is already set up',
} as const
