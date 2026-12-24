import { RuleTester } from 'oxlint/plugins-dev'
import { describe, expect, it, onTestFinished } from 'vitest'

import { createScratchProjectFixture } from '../scratch-project.fixture.js'
import rule from './loose-object.js'

RuleTester.describe = describe
RuleTester.it = it

const ruleTester = new RuleTester({ languageOptions: { parserOptions: { lang: 'ts' } } })

const keptFor = (name) =>
  `z.looseObject keeps the keys ${name} does not name, and nothing here uses them. Fix: z.object, which accepts them and drops them.`

/** The fix each report on a private `z.looseObject` carries; the tester refuses one left unsaid. */
const fixedToObject = ({ code, errors }) => ({
  code,
  errors,
  output: code.replace('looseObject', 'object'),
})

const exportedLoose = (name) =>
  `${name} is exported loose, and nothing in this file uses the keys it does not name. Fix: export z.object; a file that rewrites the whole object calls .loose() on it.`

// The breach starts oxlint with tsgolint: past 5 s on a busy machine (5.47 s measured, 2026-12-11).
describe('oxc-config/zod-policy/loose-object', { timeout: 30_000 }, () => {
  describe('Scenario: A loose object its file writes back', () => {
    ruleTester.run('loose-object', rule, {
      valid: [
        `import { z } from 'zod'
         const turboSchema = z.looseObject({ tasks: z.unknown() })
         export const addTasks = (json, tasks) => {
           const turbo = turboSchema.parse(json)
           return JSON.stringify({ ...turbo, tasks: { ...turbo.tasks, ...tasks } })
         }`,
        // Its unknown keys gathered under one name
        `import { z } from 'zod'
         const turboSchema = z.looseObject({ tasks: z.unknown() })
         export const dropTasks = (json) => {
           const { tasks, ...rest } = turboSchema.parse(json)
           return JSON.stringify(rest)
         }`,
        // A variable another value replaces, or a value handed to a function
        `import { z } from 'zod'
         const turboSchema = z.looseObject({ tasks: z.unknown() })
         export const readTasks = (json) => {
           let turbo = turboSchema.parse(json)
           return turbo.tasks
         }`,
        `import { z } from 'zod'
         const turboSchema = z.looseObject({ tasks: z.unknown() })
         export const write = (json) => JSON.stringify(turboSchema.parse(json))`,
      ],
      invalid: [],
    })
  })

  describe('Scenario: A loose object whose declared keys alone are read', () => {
    it('is reported at z.looseObject by the base preset', () => {
      const project = createScratchProjectFixture(
        "import { z } from 'zod'\n\n" +
          'const workspaceSchema = z.looseObject({ packages: z.array(z.string()) }).nullable()\n\n' +
          'export const readPackages = (json: unknown): Array<string> => {\n' +
          '  const workspace = workspaceSchema.parse(json)\n\n' +
          '  return workspace?.packages ?? []\n' +
          '}\n\n' +
          'export const countPackages = (json: unknown): number | undefined =>\n' +
          '  workspaceSchema.parse(json)?.packages.length\n',
      )
      onTestFinished(project.remove)

      expect(project.lint()).toEqual([
        {
          rule: 'zod-policy(loose-object)',
          message:
            'z.looseObject keeps the keys workspaceSchema does not name, and nothing here uses them. Fix: z.object, which accepts them and drops them.',
          text: 'z.looseObject',
        },
      ])
    })

    // Every way the rule follows a parsed value to the keys read of it
    ruleTester.run('loose-object, however the value is reached', rule, {
      valid: [],
      invalid: [
        {
          code: `import { z } from 'zod'
                 export const read = (json) => {
                   const schema = z.looseObject({ name: z.string() })
                   return schema.parse(json).name
                 }`,
          errors: [{ message: keptFor('schema') }],
        },
        {
          code: `import * as zod from 'zod'
                 const schema = zod.looseObject({ 'name': zod.string() })
                 export const read = (json) => schema.parse(json).name`,
          errors: [{ message: keptFor('schema') }],
        },
        {
          code: `import { z } from 'zod'
                 const schema = z.looseObject({ name: z.string(), version: z.string() })
                 export const read = (json) => {
                   const { name, version: { length } = '' } = schema.parse(json)
                   return name + length
                 }`,
          errors: [{ message: keptFor('schema') }],
        },
        {
          code: `import { z } from 'zod'
                 const schema = z.looseObject({ name: z.string() }).nullish()
                 export const read = (json) => (schema.parse(json) ?? { name: '' }).name`,
          errors: [{ message: keptFor('schema') }],
        },
        {
          code: `import { z } from 'zod'
                 const schema = z.looseObject({ name: z.string() })
                 export const read = async (json) => (await schema.parseAsync(json)).name`,
          errors: [{ message: keptFor('schema') }],
        },
        {
          code: `import { z } from 'zod'
                 const schema = z.looseObject({ name: z.string() })
                 export const read = async (json) => {
                   const { data, success } = await schema.safeParseAsync(json)
                   return success ? data.name : undefined
                 }`,
          errors: [{ message: keptFor('schema') }],
        },
        {
          code: `import { z } from 'zod'
                 const schema = z.looseObject({ name: z.string() })
                 export const read = (json) => {
                   const { data: { name } = {} } = schema.safeParse(json)
                   return name
                 }`,
          errors: [{ message: keptFor('schema') }],
        },
        {
          code: `import { z } from 'zod'
                 const schema = z.object({ engines: z.looseObject({ node: z.string() }).optional() })
                 export const read = (json) => {
                   const engines = schema.safeParse(json).data?.engines
                   return engines?.node
                 }`,
          errors: [{ message: keptFor('schema.engines') }],
        },
        {
          code: `import { z } from 'zod'
                 const schema = z
                   .looseObject({ name: z.string() })
                   .describe('a manifest').meta({ title: 'manifest' }).readonly()
                   .default({ name: '' }).catch({ name: '' })
                 export const read = (json) => schema.parse(json).name`,
          errors: [{ message: keptFor('schema') }],
        },
        {
          code: `import { z } from 'zod'
                 export const read = (json) => z.looseObject({ name: z.string() }).parse(json).name`,
          errors: [{ message: keptFor('this schema') }],
        },
      ].map(fixedToObject),
    })
  })

  describe('Scenario: A file with no loose object', () => {
    ruleTester.run('loose-object', rule, {
      valid: [
        `import { z } from 'zod'
         const workspaceSchema = z.object({ packages: z.unknown() })
         const manifestSchema = z.strictObject({ name: z.string() })
         export const read = (json) =>
           [workspaceSchema.parse(json).packages, manifestSchema.parse(json).name]`,
        // The word alone, in a file the rule then reads
        `import { z } from 'zod'
         // Never a loose object: it keeps what it does not name
         const workspaceSchema = z.object({ packages: z.unknown() })
         export const read = (json) => workspaceSchema.parse(json).packages`,
        // Another library's `z`, and a `z` this file declares
        `import { z } from './own-schemas.js'
         const schema = z.looseObject({ name: z.string() })
         export const read = (json) => schema.parse(json).name`,
        `import { z } from 'zod'
         export const read = (z, json) => z.looseObject({ name: z.string() }).parse(json).name`,
        'export const read = (json) => z.looseObject({ name: z.string() }).parse(json).name',
        `import { z } from './own-schemas.js'
         const schema = z.object({ name: z.string() }).loose()
         export const read = (json) => schema.parse(json).name`,
      ],
      invalid: [],
    })
  })

  describe('Scenario: A key the schema does not name is read', () => {
    ruleTester.run('loose-object', rule, {
      valid: [
        `import { z } from 'zod'
         const manifestSchema = z.looseObject({ name: z.string() })
         export const readLabel = (json) => {
           const manifest = manifestSchema.parse(json)
           return manifest.name + manifest.version
         }`,
        `import { z } from 'zod'
         const manifestSchema = z.looseObject({ name: z.string() })
         export const readVersion = (json) => {
           const { name, version } = manifestSchema.parse(json)
           return version ?? name
         }`,
        // A key only the running code knows, \`name\` being a variable here
        `import { z } from 'zod'
         const manifestSchema = z.looseObject({ name: z.string() })
         export const read = (json, name) => manifestSchema.parse(json)[name]`,
        `import { z } from 'zod'
         const manifestSchema = z.looseObject({ name: z.string() })
         export const read = (json, name) => {
           const { [name]: value } = manifestSchema.parse(json)
           return value
         }`,
        `import { z } from 'zod'
         const manifestSchema = z.looseObject({ name: z.string() })
         export const read = (json, name) => {
           const result = manifestSchema.safeParse(json)
           return result[name]
         }`,
      ],
      invalid: [],
    })
  })

  describe('Scenario: A plain object loosened by a method', () => {
    ruleTester.run('loose-object', rule, {
      valid: [],
      invalid: [
        {
          code: `import { z } from 'zod'
                 const hookSchema = z.object({ command: z.string() }).loose()
                 const ownerSchema = z.object({ id: z.string() }).passthrough()
                 export const read = (json) => [hookSchema.parse(json).command, ownerSchema.parse(json).id]`,
          output: `import { z } from 'zod'
                 const hookSchema = z.object({ command: z.string() })
                 const ownerSchema = z.object({ id: z.string() })
                 export const read = (json) => [hookSchema.parse(json).command, ownerSchema.parse(json).id]`,
          errors: [
            {
              message:
                '.loose() keeps the keys hookSchema does not name, and nothing here uses them. Fix: take .loose() away; z.object accepts them and drops them.',
              line: 2,
              column: 70,
              endColumn: 75,
            },
            {
              message:
                '.passthrough() keeps the keys ownerSchema does not name, and nothing here uses them. Fix: take .passthrough() away; z.object accepts them and drops them.',
              line: 3,
              column: 66,
              endColumn: 77,
            },
          ],
        },
      ],
    })
  })

  describe('Scenario: A value read through safeParse', () => {
    ruleTester.run('loose-object', rule, {
      valid: [],
      invalid: [
        {
          code: `import { z } from 'zod'
                 const reportSchema = z.looseObject({ files: z.unknown() })
                 export const readFiles = (json) => {
                   const result = reportSchema.safeParse(json)
                   return result.success ? result.data.files : []
                 }`,
          errors: [{ message: keptFor('reportSchema') }],
        },
      ].map(fixedToObject),
    })
  })

  describe('Scenario: A loose object nested under a key', () => {
    ruleTester.run('loose-object', rule, {
      valid: [],
      invalid: [
        {
          code: `import { z } from 'zod'
                 const packageSchema = z.object({ engines: z.looseObject({ vscode: z.string() }).optional() })
                 export const readVersion = (json) => {
                   const manifest = packageSchema.parse(json)
                   return manifest.engines?.vscode
                 }`,
          errors: [
            { message: keptFor('packageSchema.engines'), line: 2, column: 59, endColumn: 72 },
          ],
        },
      ].map(fixedToObject),
    })
  })

  describe('Scenario: A loose object inside an array', () => {
    ruleTester.run('loose-object', rule, {
      valid: [
        `import { z } from 'zod'
         const hooksSchema = z.object({ hooks: z.array(z.looseObject({ command: z.string() })) })
         export const readCommands = (json) =>
           hooksSchema.parse(json).hooks.map((hook) => hook.command)`,
      ],
      invalid: [],
    })
  })

  describe('Scenario: A type inferred from the schema', () => {
    ruleTester.run('loose-object', rule, {
      valid: [],
      invalid: [
        {
          code: `import { z } from 'zod'
                 const workspaceSchema = z.looseObject({ packages: z.unknown() }).nullable()
                 type Workspace = z.infer<typeof workspaceSchema>
                 export const readPackages = (json) => {
                   const workspace: Workspace = workspaceSchema.parse(json)
                   return workspace?.packages
                 }`,
          errors: [{ message: keptFor('workspaceSchema') }],
        },
      ].map(fixedToObject),
    })
  })

  describe('Scenario: An exported loose object its file has no need of', () => {
    ruleTester.run('loose-object', rule, {
      valid: [],
      invalid: [
        {
          code: `import { z } from 'zod'
                 export const packageJsonSchema = z.looseObject({ name: z.string() })
                 export const readName = (json) => packageJsonSchema.parse(json).name`,
          errors: [
            { message: exportedLoose('packageJsonSchema'), line: 2, column: 50, endColumn: 63 },
          ],
        },
        {
          code: `import { z } from 'zod'
                 const packageJsonSchema = z.looseObject({ name: z.string() })
                 export { packageJsonSchema as schema }`,
          errors: [{ message: exportedLoose('packageJsonSchema') }],
        },
        {
          code: `import { z } from 'zod'
                 const packageJsonSchema = z.looseObject({ name: z.string() })
                 export default packageJsonSchema`,
          errors: [{ message: exportedLoose('packageJsonSchema') }],
        },
      ],
    })
  })

  describe('Scenario: An exported loose object its file never parses', () => {
    ruleTester.run('loose-object', rule, {
      valid: [
        // Not exported, it has no value to follow: nothing shows how it is used
        `import { z } from 'zod'
         const settingsSchema = z.looseObject({ hooks: z.unknown() })
         export type Settings = z.infer<typeof settingsSchema>`,
      ],
      invalid: [
        {
          code: `import { z } from 'zod'
                 export const settingsSchema = z.looseObject({ hooks: z.unknown() })
                 export type Settings = z.infer<typeof settingsSchema>`,
          errors: [{ message: exportedLoose('settingsSchema') }],
        },
      ],
    })
  })

  describe('Scenario: A loose object nested in an exported schema', () => {
    ruleTester.run('loose-object', rule, {
      valid: [],
      invalid: [
        {
          code: `import { z } from 'zod'
                 export const packageSchema = z.object({ engines: z.looseObject({ vscode: z.string() }).optional() })
                 export const readVersion = (json) => packageSchema.parse(json).engines?.vscode`,
          // No fix is written: another file may use the keys
          output: null,
          errors: [
            {
              message:
                'packageSchema.engines is loose inside an exported schema, and nothing in this file uses the keys it does not name. Fix: z.object; a file that uses those keys declares its own schema.',
              line: 2,
              column: 66,
              endColumn: 79,
            },
          ],
        },
      ],
    })
  })

  describe('Scenario: An exported loose object its file writes back', () => {
    ruleTester.run('loose-object', rule, {
      valid: [
        `import { z } from 'zod'
         export const turboSchema = z.looseObject({ tasks: z.unknown() })
         export const addTasks = (json, tasks) => {
           const turbo = turboSchema.parse(json)
           return JSON.stringify({ ...turbo, tasks })
         }`,
      ],
      invalid: [],
    })
  })

  describe('Scenario: A schema of another file loosened where it is needed', () => {
    ruleTester.run('loose-object', rule, {
      valid: [
        `import { packageJsonSchema } from './package-json.schema.js'
         export const readScripts = (json) => packageJsonSchema.loose().parse(json).scripts`,
        // The keys are not all written in the shape: it is a variable, spreads one, or computes one
        `import { z } from 'zod'
         import { shape } from './shape.js'
         export const read = (json) => z.looseObject(shape).parse(json).name`,
        `import { z } from 'zod'
         import { shape } from './shape.js'
         const schema = z.looseObject({ ...shape, name: z.string() })
         export const read = (json) => schema.parse(json).name`,
        `import { z } from 'zod'
         import { key } from './key.js'
         const schema = z.looseObject({ [key]: z.string(), name: z.string() })
         export const read = (json) => schema.parse(json).name`,
        // The schema is combined with another, or is a part of one the rule does not follow
        `import { z } from 'zod'
         import { otherSchema } from './other.schema.js'
         const schema = z.looseObject({ name: z.string() })
         export const read = (json) => schema.and(otherSchema).name`,
        `import { z } from 'zod'
         const schemas = { manifest: z.looseObject({ name: z.string() }) }
         export const read = (json) => schemas.manifest.parse(json).name`,
        `import { z } from 'zod'
         import { key } from './key.js'
         const schema = z.object({ [key]: z.looseObject({ name: z.string() }) })
         export const read = (json) => schema.parse(json).manifest.version`,
        `import { register } from './register.js'
         import { z } from 'zod'
         export const read = (json) =>
           register({ manifest: z.looseObject({ name: z.string() }) }).parse(json).manifest.name`,
        // The schema itself is taken apart, or replaced
        `import { z } from 'zod'
         export const { shape } = z.looseObject({ name: z.string() })`,
        `import { z } from 'zod'
         import { otherSchema } from './other.schema.js'
         let schema = z.looseObject({ name: z.string() })
         export const replaceSchema = () => { schema = otherSchema }
         export const read = (json) => schema.parse(json).name`,
      ],
      invalid: [],
    })
  })

  describe('Scenario: A parsed value that leaves the file', () => {
    ruleTester.run('loose-object', rule, {
      valid: [
        `import { z } from 'zod'
         const manifestSchema = z.looseObject({ name: z.string() })
         export const readManifest = (json) => {
           return manifestSchema.parse(json)
         }`,
        `import { z } from 'zod'
         const manifestSchema = z.looseObject({ name: z.string() })
         export const manifest = manifestSchema.parse(process.env)
         export const name = manifest.name`,
        `import { z } from 'zod'
         const manifestSchema = z.looseObject({ name: z.string() })
         const manifest = manifestSchema.parse(process.env)
         export { manifest }`,
        `import { z } from 'zod'
         const manifestSchema = z.looseObject({ name: z.string() })
         export const { data } = manifestSchema.safeParse(process.env)`,
        // A promise is not the value: what reads it once settled is not followed
        `import { z } from 'zod'
         const manifestSchema = z.looseObject({ name: z.string() })
         const readManifest = (json) => manifestSchema.safeParseAsync(json)`,
      ],
      invalid: [],
    })
  })
})
