/**
 * The base preset on a project's own code, linted through a configuration of the one shape every
 * project has, in a scratch folder.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const binaries = fileURLToPath(new URL('node_modules/.bin', import.meta.url))
const presets = fileURLToPath(new URL('index.js', import.meta.url))

// Each test starts oxlint with tsgolint: past 5 s on a busy machine (5.47 s measured, 2026-12-11).
describe('the base preset', { timeout: 30_000 }, () => {
  let folder = ''

  // The rules each file breaks, by their code.
  const lint = (files) => {
    for (const [name, text] of Object.entries(files)) {
      mkdirSync(dirname(join(folder, name)), { recursive: true })
      writeFileSync(join(folder, name), text)
    }
    // The preset turns type-aware linting on: tsgolint is found on the PATH, as a project's
    // package scripts find it.
    const run = spawnSync(join(binaries, 'oxlint'), ['--format', 'json', ...Object.keys(files)], {
      cwd: folder,
      encoding: 'utf8',
      env: { ...process.env, PATH: `${binaries}:${process.env.PATH ?? ''}` },
    })

    return JSON.parse(run.stdout).diagnostics.map(({ code }) => code)
  }

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'oxc-config-base-'))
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
  })

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true })
  })

  it("reads a sibling JavaScript module and knows Node's globals", () => {
    expect(
      lint({
        'message.js': 'export const message = "hello";\n',
        'script.js':
          'import { message } from "./message.js";\n\nconsole.log(message, process.argv.length);\n',
      }),
    ).toEqual([])
  })

  it('lets a catch drop an error it does not need, and refuses a new error that drops its cause', () => {
    expect(
      lint({
        'parse.ts':
          'export const isJson = (text: string): boolean => {\n  try {\n    JSON.parse(text);\n\n    return true;\n  } catch {\n    return false;\n  }\n};\n\n' +
          'export const parse = (text: string): unknown => {\n  try {\n    return JSON.parse(text);\n  } catch (error) {\n    throw new Error(`not JSON: ${String(error)}`);\n  }\n};\n',
      }),
    ).toEqual(['eslint(preserve-caught-error)'])
  })

  it("leaves packages/fitness, fitness's copy of its functions, to fitness's own gate", () => {
    expect(
      lint({
        'packages/fitness/src/check.js': 'export const check = missing;\n',
        'src/total.js': 'export const total = missing;\n',
      }),
    ).toEqual(['eslint(no-undef)'])
  })

  it('resolves an import through the source condition the project names, as its tsconfig does', () => {
    writeFileSync(
      join(folder, 'oxlint.config.ts'),
      `import { baseIgnorePatterns, createBaseSettings, defaultConfig } from ${JSON.stringify(presets)};\n` +
        'export default { extends: [defaultConfig], ignorePatterns: baseIgnorePatterns, ' +
        "settings: createBaseSettings({ customConditions: ['@acme/source'] }) };\n",
    )

    expect(
      lint({
        // A workspace package whose source is reached only through its own condition: its
        // `default`, the build, does not exist
        'node_modules/@acme/lib/package.json': JSON.stringify({
          name: '@acme/lib',
          type: 'module',
          exports: { '.': { '@acme/source': './src/index.ts', default: './dist/index.js' } },
        }),
        'node_modules/@acme/lib/src/index.ts': 'export const value = 1\n',
        'script.js': 'import { value } from "@acme/lib";\n\nconsole.log(value);\n',
      }),
    ).toEqual([])
  })

  it("leaves TanStack Router's generated route tree unlinted, wherever it is", () => {
    expect(
      lint({
        'apps/web/src/routeTree.gen.ts': 'export const routeTree = missing\n',
        'src/total.js': 'export const total = missing;\n',
      }),
    ).toEqual(['eslint(no-undef)'])
  })

  it('refuses a package the owner never uses, and the Date global, each naming its replacement', () => {
    expect(
      lint({
        // Installed, so the ban is the only thing reported about the import
        'node_modules/axios/package.json':
          '{ "name": "axios", "type": "module", "main": "index.js" }',
        'node_modules/axios/index.js': 'export default { get: () => undefined }\n',
        'fetch-user.js':
          'import axios from "axios";\n\nexport const fetchUser = () => axios.get("/user");\n',
        'clock.js': 'export const now = () => Date.now();\n\nexport const echo = (Date) => Date;\n',
      }).sort(),
    ).toEqual(['eslint(no-restricted-globals)', 'never-use(no-banned-imports)'])
  })

  it('refuses a loose Zod object whose declared keys alone are read', () => {
    expect(
      lint({
        // Installed, so the rule is the only thing reported about the schema
        'node_modules/zod/package.json': '{ "name": "zod", "type": "module", "main": "index.js" }',
        'node_modules/zod/index.js': 'export const z = {}\n',
        'read-name.js':
          'import { z } from "zod";\n\nconst schema = z.looseObject({ name: z.string() });\n\nexport const readName = (json) => schema.parse(json).name;\n',
      }),
    ).toEqual(['zod-policy(loose-object)'])
  })

  it.each(['ts', 'js'])('reports each wrong import of a .%s file', (extension) => {
    const target = "'./target.ts'"

    expect(
      lint({
        'target.ts': 'export const one = 1\n\nexport const two = 2\n',
        'again.ts': 'export const one = 3\n',
        'both.ts': 'export const one = 1\n\nconst both = { one }\n\nexport default both\n',
        [`unresolved.${extension}`]: "import { a } from './nowhere.ts'\n\nexport const b = a\n",
        [`namespace.${extension}`]: `import * as all from ${target}\n\nexport const b = all.gone\n`,
        [`export.${extension}`]: `export * from ${target}\n\nexport * from './again.ts'\n`,
        [`duplicates.${extension}`]: `import { one } from ${target}\nimport { two } from ${target}\n\nexport const b = one + two\n`,
        [`default.${extension}`]: "import one from './both.ts'\n\nexport const b = one\n",
        [`member.${extension}`]: "import both from './both.ts'\n\nexport const b = both.one\n",
      })
        .filter((code) => code.startsWith('import-x-js'))
        .sort(),
    ).toEqual([
      'import-x-js(export)',
      'import-x-js(export)',
      'import-x-js(namespace)',
      'import-x-js(no-duplicates)',
      'import-x-js(no-duplicates)',
      'import-x-js(no-named-as-default)',
      'import-x-js(no-named-as-default-member)',
      'import-x-js(no-unresolved)',
    ])
  })

  it("reads a project's modules for the import rules without loading TypeScript's compiler", () => {
    // Every run of oxlint pays for what the parser loads: the compiler took about 370 ms
    const script = `
      const { createRequire } = await import('node:module')
      const { baseSettings } = await import(${JSON.stringify(presets)})
      const require = createRequire(${JSON.stringify(presets)})
      for (const parser of Object.keys(baseSettings['import-x/parsers'])) require(parser)
      console.log(Object.keys(require.cache).some((path) => path.includes('/node_modules/typescript/')))
    `
    const run = spawnSync(process.execPath, ['--input-type=module', '--eval', script], {
      encoding: 'utf8',
    })

    expect(run.stdout.trim()).toBe('false')
  })

  it("lints the code of a lib/ folder, which is source in the owner's projects", () => {
    expect(lint({ 'src/lib/total.js': 'export const total = missing;\n' })).toEqual([
      'eslint(no-undef)',
    ])
  })
})
