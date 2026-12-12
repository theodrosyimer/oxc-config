/**
 * The commitlint preset every project's `commitlint.config.mjs` re-exports: the owner's commit
 * types and edec's header and body rules (owner, 2026-12-10: "edec's rules, all"). Each message
 * is linted as the commit-msg hook's commitlint lints it, in this process.
 */
import lint from '@commitlint/lint'
import load from '@commitlint/load'
import { describe, expect, it } from 'vitest'

import commitlintConfig, { COMMIT_TYPES } from './commitlint.js'

/** A message's verdict, 0 or 1, as `commitlint --edit` gives it with this configuration. */
const getVerdict = async (message) => {
  const configuration = await load(commitlintConfig)
  const parserOpts = configuration.parserPreset?.parserOpts
  const { valid } = await lint(message, configuration.rules, {
    plugins: configuration.plugins,
    ...(typeof parserOpts === 'object' && parserOpts !== null && { parserOpts }),
  })

  return valid ? 0 : 1
}

describe('the commitlint preset', () => {
  it('knows the commit types the release configuration knows, and no other', () => {
    expect(COMMIT_TYPES).toEqual([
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
    ])
  })

  it('lets a conventional commit through and refuses the others, as edec’s rules say', async () => {
    const verdicts = await Promise.all(
      [
        'feat: add a release target',
        'chore(release): release v1.0.10',
        'update stuff',
        'Fix: something',
        'wip: something',
        'feat: Add a release target',
        'feat: this header is longer than fifty characters in all',
        'docs: x\nbody without a blank line',
        `docs: x\n\n${'a body line past seventy-two characters '.repeat(2)}`,
      ].map(getVerdict),
    )

    expect(verdicts).toEqual([0, 0, 1, 1, 1, 1, 1, 1, 1])
  })
})
