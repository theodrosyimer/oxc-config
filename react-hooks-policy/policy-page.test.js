/**
 * The rules' messages and the policy page say the same thing: each list of `policy.js` is the
 * page's table or list under the same heading, cell for cell, so neither can change alone.
 */
import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import {
  EFFECT_HOOK_RULES,
  LEGITIMATE_EFFECTS,
  NEVER_AN_EFFECT,
  USE_STATE_REPLACEMENTS,
} from './policy.js'

const page = readFileSync(new URL('../docs/rules/react-hooks-policy.md', import.meta.url), 'utf8')

/** The lines of the section under `## <heading>`, up to the next heading. */
const getSection = (heading) => {
  const lines = page.split('\n')
  const start = lines.indexOf(`## ${heading}`)
  const end = lines.findIndex((line, index) => index > start && line.startsWith('## '))

  return lines.slice(start + 1, end === -1 ? undefined : end)
}

/** The body rows of the section's table, each cell trimmed: the header and its rule dropped. */
const getTableRows = (heading) =>
  getSection(heading)
    .filter((line) => line.startsWith('|'))
    .slice(2)
    .map((line) =>
      line
        .slice(1, -1)
        .split('|')
        .map((cell) => cell.trim()),
    )

const getListItems = (heading) =>
  getSection(heading)
    .filter((line) => line.startsWith('- '))
    .map((line) => line.slice(2))

describe('the React hooks policy page', () => {
  it('lists what replaces useState as the no-use-state message does', () => {
    expect(getTableRows('Use instead of `useState`')).toEqual(USE_STATE_REPLACEMENTS)
  })

  it('lists what is never an Effect as the no-use-effect message does', () => {
    expect(getTableRows('Never an Effect')).toEqual(NEVER_AN_EFFECT)
  })

  it('lists the legitimate Effects as the no-use-effect message does', () => {
    expect(getTableRows('Legitimate Effects')).toEqual(LEGITIMATE_EFFECTS)
  })

  it('lists how a legitimate Effect is written as the no-use-effect message does', () => {
    expect(getListItems('Writing a legitimate Effect')).toEqual(EFFECT_HOOK_RULES)
  })
})
