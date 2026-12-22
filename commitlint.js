/**
 * The commitlint preset: the commit messages every project of the owner's accepts. Every project's
 * `commitlint.config.mjs`, which `oxc-config project setup` writes, re-exports it, and its commit-msg hook
 * runs commitlint with it, so the rules have one owner.
 *
 * The commit types are the release configuration's (release-it-config's `.release-it.json`, whose
 * types follow this list): a type commitlint allows is one the release knows. The header and body
 * rules are edec's (owner, 2026-12-10: "edec's rules, all").
 */
import { fileURLToPath } from 'node:url'

/** Every commit type a message may carry; `feat`, `fix`, `perf` and `revert` cut a release. */
export const COMMIT_TYPES = [
  'feat',
  'fix',
  'perf',
  'revert',
  'docs',
  'style',
  'refactor',
  'chore',
  'test',
  'build',
  'ci',
]

/**
 * `@commitlint/config-conventional` by its path in this package: commitlint resolves a name in
 * `extends` from the project's folder, where pnpm installs this package's dependencies out of
 * reach, and resolves a path as written.
 *
 * @type {import('./commitlint.d.ts').default}
 */
const commitlintConfig = {
  extends: [fileURLToPath(import.meta.resolve('@commitlint/config-conventional'))],
  rules: {
    'type-enum': [2, 'always', COMMIT_TYPES],
    'subject-case': [2, 'always', 'lower-case'],
    'header-max-length': [2, 'always', 50],
    'body-leading-blank': [2, 'always'],
    'body-max-line-length': [2, 'always', 72],
  },
}

export default commitlintConfig
