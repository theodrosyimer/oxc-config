/**
 * Both React presets on a project's own code, linted through a configuration of the one shape
 * every project has, in a scratch folder: the hooks policy and the hook rules it relies on.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const binaries = fileURLToPath(new URL('../node_modules/.bin', import.meta.url))
const presets = fileURLToPath(new URL('../index.js', import.meta.url))

const COMPONENT = [
  "import { useEffect, useState } from 'react'",
  '',
  'export function Counter() {',
  '  const [count] = useState(0)',
  '  useEffect(() => {}, [])',
  '',
  '  return <p>{count}</p>',
  '}',
  '',
].join('\n')

const CHAT_ROOM_MISSING_DEPENDENCY = [
  "import { useEffect } from 'react'",
  '',
  'declare function connect(roomId: string): { close: () => void }',
  '',
  'export const useChatRoom = (roomId: string) => {',
  '  useEffect(() => {',
  '    const connection = connect(roomId)',
  '',
  '    return () => connection.close()',
  '  }, [])',
  '}',
  '',
].join('\n')

const CHAT_ROOM = [
  "import { useEffect, useEffectEvent } from 'react'",
  '',
  'declare function connect(roomId: string): { on: (event: string, listener: () => void) => void; close: () => void }',
  '',
  'export const useChatRoom = (roomId: string, onConnected: () => void) => {',
  '  const notifyConnected = useEffectEvent(() => onConnected())',
  '',
  '  useEffect(() => {',
  '    const connection = connect(roomId)',
  "    connection.on('connected', () => notifyConnected())",
  '',
  '    return () => connection.close()',
  '  }, [roomId])',
  '}',
  '',
].join('\n')

const EFFECT_EVENT_PASSED_DOWN = CHAT_ROOM.replace(
  '  useEffect(() => {',
  '  register(notifyConnected)\n  useEffect(() => {',
).replace(
  'declare function connect',
  'declare function register(listener: () => void): void\ndeclare function connect',
)

// Each test starts oxlint with tsgolint: past 5 s on a busy machine (5.47 s measured, 2026-12-11).
describe.each(['reactConfig', 'reactWebConfig'])('the %s preset', { timeout: 30_000 }, (preset) => {
  let folder = ''

  // The rules each file breaks, by their code and severity.
  const lint = (files) => {
    for (const [name, text] of Object.entries(files)) {
      mkdirSync(dirname(join(folder, name)), { recursive: true })
      writeFileSync(join(folder, name), text)
    }
    const run = spawnSync(join(binaries, 'oxlint'), ['--format', 'json', ...Object.keys(files)], {
      cwd: folder,
      encoding: 'utf8',
      env: { ...process.env, PATH: `${binaries}:${process.env.PATH ?? ''}` },
    })

    return JSON.parse(run.stdout).diagnostics.map(({ code, severity }) => ({ code, severity }))
  }

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'oxc-config-react-'))
    writeFileSync(
      join(folder, 'oxlint.config.ts'),
      `import { baseIgnorePatterns, baseSettings, ${preset} } from ${JSON.stringify(presets)};\n` +
        `export default { extends: [${preset}], ignorePatterns: baseIgnorePatterns, settings: baseSettings };\n`,
    )
    writeFileSync(join(folder, 'package.json'), '{ "type": "module" }\n')
    writeFileSync(
      join(folder, 'tsconfig.json'),
      '{ "compilerOptions": { "strict": true, "jsx": "react-jsx", "module": "nodenext", "types": [] } }\n',
    )
  })

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true })
  })

  it('refuses useState, and an Effect outside a use-<name>.effect.ts hook', () => {
    expect(lint({ 'counter.tsx': COMPONENT }).map(({ code }) => code)).toEqual(
      expect.arrayContaining([
        'react-hooks-policy(no-use-state)',
        'react-hooks-policy(no-use-effect)',
      ]),
    )
  })

  it('accepts a legitimate Effect in its own hook, reading a callback through an Effect Event', () => {
    expect(
      lint({ 'use-chat-room.effect.ts': CHAT_ROOM })
        .map(({ code }) => code)
        .filter((code) => /^react-hooks/.test(code)),
    ).toEqual([])
  })

  it('refuses an Effect Event called outside its Effect', () => {
    expect(lint({ 'use-chat-room.effect.ts': EFFECT_EVENT_PASSED_DOWN })).toContainEqual({
      code: 'react-hooks(rules-of-hooks)',
      severity: 'error',
    })
  })

  it('refuses a legitimate Effect whose dependency list misses a value it reads', () => {
    expect(lint({ 'use-chat-room.effect.ts': CHAT_ROOM_MISSING_DEPENDENCY })).toContainEqual({
      code: 'react-hooks(exhaustive-deps)',
      severity: 'error',
    })
  })
})
