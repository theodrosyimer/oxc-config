/**
 * The formatter preset as oxfmt applies it: Markdown keeps its line breaks as written, every
 * other prose file (`.mdx`) wraps at the preset's width. Run with the installed oxfmt over files
 * in a scratch folder whose `.oxfmtrc.json` is the preset itself.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { oxfmtConfig } from './oxfmt.js'

const OXFMT = resolve(import.meta.dirname, 'node_modules/.bin/oxfmt')

/** A paragraph far wider than any print width, then a short line of its own. */
const LONG_PARAGRAPH = `${Array.from({ length: 40 }, (_, index) => `word${index}`).join(' ')}\nshort second line\n`

const folders = []

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true })
})

const format = (files) => {
  const folder = mkdtempSync(join(tmpdir(), 'oxc-config-oxfmt-'))
  folders.push(folder)
  writeFileSync(join(folder, '.oxfmtrc.json'), JSON.stringify(oxfmtConfig))

  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(folder, path, '..'), { recursive: true })
    writeFileSync(join(folder, path), text)
  }
  execFileSync(OXFMT, Object.keys(files), { cwd: folder })

  return (path) => readFileSync(join(folder, path), 'utf8')
}

describe('the formatter preset', () => {
  it("keeps a Markdown file's line breaks as written, nested ones too", () => {
    const read = format({ 'notes.md': LONG_PARAGRAPH, 'docs/nested.md': LONG_PARAGRAPH })

    expect([read('notes.md'), read('docs/nested.md')]).toEqual([LONG_PARAGRAPH, LONG_PARAGRAPH])
  })

  it("leaves packages/fitness, fitness's copy of its functions, as fitness wrote it", () => {
    const written = '{"b":1,"a":2}'
    const read = format({ 'packages/fitness/package.json': written, 'data.json': written })

    expect([read('packages/fitness/package.json'), read('data.json')]).toEqual([
      written,
      '{ "b": 1, "a": 2 }\n',
    ])
  })

  it("leaves TanStack Router's generated route tree as the router wrote it, wherever it is", () => {
    const written = 'export const routeTree = {"b":1}\n'
    const read = format({ 'apps/web/src/routeTree.gen.ts': written, 'src/tree.ts': written })

    expect([read('apps/web/src/routeTree.gen.ts'), read('src/tree.ts')]).toEqual([
      written,
      'export const routeTree = { b: 1 }\n',
    ])
  })

  it("wraps an MDX file's prose at the preset's print width", () => {
    const read = format({ 'page.mdx': LONG_PARAGRAPH })

    const lines = read('page.mdx').split('\n')
    expect(Math.max(...lines.map((line) => line.length))).toBeLessThanOrEqual(
      oxfmtConfig.printWidth,
    )
    expect(lines.length).toBeGreaterThan(3)
  })
})
