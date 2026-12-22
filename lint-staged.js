/**
 * The lint-staged preset: what runs on the staged files before each commit, as the README's
 * "lint-staged" section gives it. Every project's `lint-staged.config.mjs`, which
 * `oxc-config project setup` writes, re-exports it, so the commands have one owner. The pre-commit hook
 * that runs lint-staged, `.githooks/pre-commit`, is that setup's too.
 *
 * `--no-error-on-unmatched-pattern` stops a failure only for a file the tool will not handle (one
 * its ignore patterns list, or a kind it does not read); a syntax error still fails (measured on
 * oxfmt 0.64.0 and oxlint 1.79.0, 2026-12-10).
 */

/**
 * One glob, so the two run in order on each file: oxlint first, then oxfmt, which formats what
 * oxlint's fixes wrote (two globs ran at once, or oxfmt first, and a fix could leave a file the
 * format check refuses). oxlint skips a file it does not read (measured on Markdown and JSON).
 *
 * @type {Record<string, string[]>}
 */
export const lintStagedConfig = {
  '*': ['oxlint --fix --no-error-on-unmatched-pattern', 'oxfmt --no-error-on-unmatched-pattern'],
}

export default lintStagedConfig
