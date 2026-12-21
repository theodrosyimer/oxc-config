/**
 * The conditions a project's tsconfig.json resolves its imports with, `compilerOptions.
 * customConditions`: its own, else the ones of the tsconfig it extends, as tsc reads them. The
 * presets' import resolver needs the same list (`createBaseSettings`), or it follows `default`
 * into a build a clean tree lacks.
 */
import { dirname, join } from 'node:path/posix'

import { z } from 'zod'

import { TSCONFIG_PATH } from '#/setup/contracts/project-layout'
import { parseJsonc } from '#/setup/domain/jsonc-list'
import type { ProjectPort } from '#/setup/domain/project.port'

// `extends` is one tsconfig, or a list of them (TypeScript 5.0 on), a later one overriding an
// earlier one
const tsconfigSchema = z.looseObject({
  extends: z.union([z.string(), z.array(z.string())]).optional(),
  compilerOptions: z.looseObject({ customConditions: z.array(z.string()).optional() }).optional(),
})

// A target of another form (a `{ types, default }` object, the oxlint configurations' own) is
// never a tsconfig's
const packageJsonSchema = z.looseObject({ exports: z.record(z.string(), z.unknown()).optional() })

const PACKAGE_NAME = /^(@[^/]+\/[^/]+|[^/]+)(?:\/(.*))?$/

/** The file a package's `exports` map a subpath to: an exact key, else a `*` pattern's. */
const findExport = (exports: Record<string, unknown>, subpath: string): string | undefined => {
  const exact = exports[subpath]

  if (typeof exact === 'string') return exact

  for (const [key, target] of Object.entries(exports)) {
    const [prefix = '', suffix] = key.split('*')

    if (
      suffix !== undefined &&
      typeof target === 'string' &&
      subpath.startsWith(prefix) &&
      subpath.endsWith(suffix)
    )
      return target.replace('*', subpath.substring(prefix.length, subpath.length - suffix.length))
  }

  return undefined
}

/**
 * The path of the tsconfig an `extends` names, from the tsconfig's folder: a relative path, or a
 * package's file through its `exports`, the package a workspace of the monorepo when one has its
 * name, so a tree with no `node_modules` yet is read too, else where `node_modules` holds it.
 */
const resolveExtends = (
  project: ProjectPort,
  folder: string,
  specifier: string,
  packageFolders: ReadonlyMap<string, string>,
): string => {
  if (specifier.startsWith('.')) return join(folder, specifier)
  const [, name = '', subpath = ''] = PACKAGE_NAME.exec(specifier) ?? []
  const packageFolder = packageFolders.get(name) ?? join('node_modules', name)
  const { exports = {} } = packageJsonSchema.parse(
    JSON.parse(project.readText(join(packageFolder, 'package.json')) ?? '{}'),
  )

  return join(packageFolder, findExport(exports, `./${subpath}`) ?? subpath)
}

/** The conditions of the tsconfig at `path`, its own else its base's; none when it names none. */
const readConditionsAt = (
  project: ProjectPort,
  path: string,
  packageFolders: ReadonlyMap<string, string>,
): Array<string> => {
  const text = project.readText(path)

  if (text === undefined) return []
  const tsconfig = tsconfigSchema.parse(parseJsonc(text))
  const own = tsconfig.compilerOptions?.customConditions

  if (own !== undefined) return own

  const bases = typeof tsconfig.extends === 'string' ? [tsconfig.extends] : (tsconfig.extends ?? [])

  // The last base naming conditions wins, as tsc applies the list in order
  for (const base of bases.toReversed()) {
    const conditions = readConditionsAt(
      project,
      resolveExtends(project, dirname(path), base, packageFolders),
      packageFolders,
    )

    if (conditions.length > 0) return conditions
  }

  return []
}

/**
 * The conditions the project's root tsconfig.json resolves with, none when it names none;
 * `packageFolders` gives a monorepo's workspaces by package name.
 */
export const readCustomConditions = (
  project: ProjectPort,
  packageFolders: ReadonlyMap<string, string> = new Map(),
): Array<string> => readConditionsAt(project, TSCONFIG_PATH, packageFolders)
