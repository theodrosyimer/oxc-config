/**
 * A scratch project whose `oxlint.config.ts` extends the base preset, with this package's own Zod
 * installed: one source file, linted as `pnpm lint:check` lints it or fixed as `pnpm lint` does.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const binaries = fileURLToPath(new URL('../node_modules/.bin', import.meta.url))
const presets = fileURLToPath(new URL('../index.js', import.meta.url))
const zod = fileURLToPath(new URL('../node_modules/zod', import.meta.url))

const SOURCE = 'source.ts'

export const createScratchProjectFixture = (code) => {
  const folder = mkdtempSync(join(tmpdir(), 'oxc-config-zod-policy-'))

  mkdirSync(join(folder, 'node_modules'))
  symlinkSync(zod, join(folder, 'node_modules/zod'))
  writeFileSync(
    join(folder, 'oxlint.config.ts'),
    `import { baseIgnorePatterns, baseSettings, defaultConfig } from ${JSON.stringify(presets)};\n` +
      'export default { extends: [defaultConfig], ignorePatterns: baseIgnorePatterns, settings: baseSettings };\n',
  )
  writeFileSync(join(folder, 'package.json'), '{ "type": "module" }\n')
  writeFileSync(
    join(folder, 'tsconfig.json'),
    '{ "compilerOptions": { "strict": true, "module": "nodenext", "types": [] } }\n',
  )
  writeFileSync(join(folder, SOURCE), code)

  /** Runs oxlint on the source file; answers each report by its rule, message and reported text. */
  const run = (options) => {
    // The preset turns type-aware linting on: tsgolint is found on the PATH, as a project's
    // package scripts find it.
    const { stdout } = spawnSync(
      join(binaries, 'oxlint'),
      ['--format', 'json', ...options, SOURCE],
      {
        cwd: folder,
        encoding: 'utf8',
        env: { ...process.env, PATH: `${binaries}:${process.env.PATH ?? ''}` },
      },
    )
    const source = readFileSync(join(folder, SOURCE))

    return JSON.parse(stdout).diagnostics.map(({ code: rule, message, labels }) => {
      const { offset, length } = labels[0].span

      return { rule, message, text: source.toString('utf8', offset, offset + length) }
    })
  }

  return {
    lint: () => run([]),
    fix: () => run(['--fix']),
    read: () => readFileSync(join(folder, SOURCE), 'utf8'),
    remove: () => rmSync(folder, { recursive: true, force: true }),
  }
}
