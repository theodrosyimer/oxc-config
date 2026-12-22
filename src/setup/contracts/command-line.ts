/**
 * The command line's words: its command, the options it takes and the faults it answers, made by
 * `@thyi/command-line`'s `defineCommandLine`, beside the scripts the setup writes and the words its text
 * is made of. The CLI (`src/cli.ts`) reads them from here, and the contract records them, so the
 * contract reference and the program cannot say different things.
 */
import { defineCommandLine } from '@thyi/command-line'

export const COMMAND_LINE = {
  ...defineCommandLine({
    program: 'oxc-config',
    options: {
      'lint-staged': {
        description: 'Opts the project in to lint-staged again, after `--no-lint-staged`.',
      },
      'no-lint-staged': {
        description:
          'Opts the project out of lint-staged, recorded in package.json (`oxc-config.lintStaged: false`) so a later run keeps it. With neither, a project that did not opt out gets it.',
      },
      'git-hooks': {
        description: 'Opts the project in to the git hooks again, after `--no-git-hooks`.',
      },
      'no-git-hooks': {
        description:
          'Opts the project out of the git hooks, recorded in package.json (`oxc-config.gitHooks: false`) so a later run keeps it. With neither, a project that did not opt out gets them.',
      },
      'allow-destructive': {
        value: 'path',
        repeated: true,
        description:
          "Once per path a `destructive-action` error named: lets the setup replace or remove it, on the owner's word.",
      },
    },
    commands: {
      'project setup': {
        options: [
          'lint-staged',
          'no-lint-staged',
          'git-hooks',
          'no-git-hooks',
          'allow-destructive',
        ],
        writes: 'project-files',
        description:
          "Sets the project up, once, from its root, so it formats with oxfmt and lints with oxlint configured from `@thyi/oxc-config`, and leaves it nothing to do by hand: writes `oxlint.config.ts`, `oxfmt.config.ts` and, unless the project opted out, `lint-staged.config.mjs`; moves it off Prettier and its own ESLint (`projectLayout`); adds the scripts and the exact development dependencies to package.json; turns CI's `lint` and `format` into their checks; writes the editor's settings; gives the project its git hooks, in git's own hooks folder, unless it opted out or another tool manages them (`gitHooks`): `.githooks/pre-commit` running lint-staged, `.githooks/commit-msg` running commitlint with the commitlint preset, `commitlint.config.mjs`, `prepare` pointing git there and `@commitlint/cli`, a project on husky moved off it (`projectLayout.huskyHooks`); then runs `pnpm install`, `pnpm lint` and `pnpm format`, so the fixes oxlint writes are formatted. In a pnpm + Turborepo monorepo (`projectLayout.workspace`) the configurations go into the monorepo's `packages/config` (`projectLayout.configPackage`), created when it has none; each workspace holding code (a `src` folder or a tsconfig.json) gets an `oxlint.config.ts` reading the configuration its dependencies call for, the `lint` and `lint:check` scripts and its tools from the catalog; the root lints its own tooling, then every workspace through turbo (`monorepoScripts`), and turbo.json gains the lint tasks. What the project wrote and would lose is refused until `--allow-destructive` names it (`projectLayout`); its own entries of an ignore list are kept. Answers `{ presets, written, removed, lintStaged, gitHooks, runs }`, and exits 1 when a run failed, which its `runs` names with its fix, the project set up all the same. pnpm's own output goes to standard error. Run again, it writes nothing it already wrote.",
      },
    },
    faults: {
      'package-json-missing': {
        problem: 'The folder holds no `package.json`.',
        fix: "run the setup at the project's root, or pnpm init there first",
      },
      'destructive-action': {
        problem:
          'The setup would replace or remove what the project wrote: it writes nothing, and `paths` names each.',
        fix: "the same command with --allow-destructive <path>, once per path the error names, on the owner's yes",
      },
    },
  }),
  run: 'pnpm dlx @thyi/oxc-config project setup',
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
    install: {
      problem: 'pnpm install failed: standard error holds what it printed',
      fix: 'correct what pnpm install reports, then run the setup again',
    },
    lint: {
      problem: 'oxlint reports problems --fix could not fix',
      fix: 'run pnpm lint:check, which lists them, and fix each by hand',
    },
    format: {
      problem: 'pnpm format failed: standard error holds what it printed',
      fix: 'correct what pnpm format reports, then run it again',
    },
  },
  nothingWritten: 'wrote nothing: the project is already set up',
} as const
