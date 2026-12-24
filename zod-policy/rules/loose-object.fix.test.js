import { describe, expect, it, onTestFinished } from 'vitest'

import { createScratchProjectFixture } from '../scratch-project.fixture.js'

const createWorkspaceFile = (schema) =>
  "import { z } from 'zod'\n\n" +
  `const workspaceSchema = ${schema}({ packages: z.array(z.string()) }).nullable()\n\n` +
  'export const readPackages = (json: unknown): Array<string> =>\n' +
  '  workspaceSchema.parse(json)?.packages ?? []\n'

const createProject = (code) => {
  const project = createScratchProjectFixture(code)
  onTestFinished(project.remove)

  return project
}

// Each test starts oxlint with tsgolint: past 5 s on a busy machine (5.47 s measured, 2026-12-11).
describe('oxc-config/zod-policy/fix-loose-object', { timeout: 30_000 }, () => {
  describe('Scenario: A private loose object is made plain', () => {
    it('writes z.object where z.looseObject was, and nothing else', () => {
      const project = createProject(createWorkspaceFile('z.looseObject'))

      expect(project.fix()).toEqual([])
      expect(project.read()).toBe(createWorkspaceFile('z.object'))
    })
  })

  describe('Scenario: An exported loose object is left to the developer', () => {
    it('leaves the file as it was, the report standing', () => {
      const code =
        "import { z } from 'zod'\n\n" +
        'export const packageJsonSchema = z.looseObject({ name: z.string() })\n\n' +
        'export const readName = (json: unknown): string => packageJsonSchema.parse(json).name\n'
      const project = createProject(code)

      expect(project.fix()).toEqual([
        {
          rule: 'zod-policy(loose-object)',
          message:
            'packageJsonSchema is exported loose, and nothing in this file uses the keys it does not name. Fix: export z.object; a file that rewrites the whole object calls .loose() on it.',
          text: 'z.looseObject',
        },
      ])
      expect(project.read()).toBe(code)
    })
  })

  describe('Scenario: A file with nothing to fix', () => {
    it('leaves the file its first run wrote as it was', () => {
      const project = createProject(createWorkspaceFile('z.looseObject'))
      project.fix()
      const fixed = project.read()

      expect(project.fix()).toEqual([])
      expect(project.read()).toBe(fixed)
    })
  })

  describe('Scenario: A method that loosens is taken away', () => {
    it('leaves z.object, and nothing else changed', () => {
      const createHookFile = (schema) =>
        "import { z } from 'zod'\n\n" +
        `const hookSchema = ${schema}\n\n` +
        'export const readCommand = (json: unknown): string => hookSchema.parse(json).command\n'
      const project = createProject(createHookFile('z.object({ command: z.string() }).loose()'))

      expect(project.fix()).toEqual([])
      expect(project.read()).toBe(createHookFile('z.object({ command: z.string() })'))
    })
  })
})
