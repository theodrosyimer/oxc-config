/**
 * The manifest npm receives: every file it names is one the package ships. A repository that
 * resolves its packages with the `@repo/source` condition would otherwise look for a `src/` the
 * package leaves out, and could not import it at all.
 */
import { execFileSync } from 'node:child_process'
import { mkdtempDisposableSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { expect, it } from 'vitest'
import { z } from 'zod'

const ROOT = resolve(import.meta.dirname, '../..')

const manifestSchema = z.object({ exports: z.unknown(), imports: z.unknown() })

/** Every path a manifest's `exports` or `imports` leads to, whatever its conditions. */
const getTargets = (value: unknown): Array<string> =>
  typeof value === 'string'
    ? [value]
    : Object.values(z.record(z.string(), z.unknown()).parse(value)).flatMap(getTargets)

it('names only files the package ships', () => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'oxc-config-pack-'))
  execFileSync('pnpm', ['pack', '--pack-destination', folder.path], { cwd: ROOT, stdio: 'ignore' })
  const [archive = ''] = readdirSync(folder.path)
  const text = execFileSync(
    'tar',
    ['--extract', '--to-stdout', '--file', join(folder.path, archive), 'package/package.json'],
    { encoding: 'utf8' },
  )
  const { exports, imports } = manifestSchema.parse(JSON.parse(text))

  expect(
    [exports, imports].flatMap(getTargets).filter((path) => path.startsWith('./src/')),
  ).toEqual([])
})
