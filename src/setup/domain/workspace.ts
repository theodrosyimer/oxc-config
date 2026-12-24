/**
 * The pnpm workspace a project may be: the package patterns `pnpm-workspace.yaml` lists, the
 * versions its catalog holds, and the folders of the packages the patterns name. A workspace file
 * that holds only settings (note-copies', eslint-config's) lists none, and its project is a single
 * package, as is one listing only the copy `@thyi/fitness`'s setup writes, `packages/fitness`.
 */
import { parse } from 'yaml'
import { z } from 'zod'

import type { ProjectPort } from '#/setup/domain/project.port'

const workspaceSchema = z
  .looseObject({
    packages: z.array(z.string()).optional(),
    // YAML reads an unquoted `19` as a number, which is a version here all the same
    catalog: z.record(z.string(), z.coerce.string()).nullish(),
  })
  .nullable()

/** The package patterns `pnpm-workspace.yaml` lists; none when it lists none, or is absent. */
export const readPackagePatterns = (text: string | undefined): Array<string> =>
  text === undefined ? [] : (workspaceSchema.parse(parse(text))?.packages ?? [])

/** The versions `pnpm-workspace.yaml`'s catalog holds, by package: what `catalog:` stands for. */
export const readCatalog = (text: string): Record<string, string> =>
  workspaceSchema.parse(parse(text))?.catalog ?? {}

// The copy @thyi/fitness's setup writes into every project, a single package's one member
const FITNESS_COPY = 'packages/fitness'

/**
 * Whether the project is a monorepo: its `pnpm-workspace.yaml` lists packages, fitness's copy
 * aside, which a single package lists as its one member.
 */
export const isWorkspace = (text: string | undefined): boolean =>
  readPackagePatterns(text).some((pattern) => pattern !== FITNESS_COPY)

/** A package of the workspace: its folder and its package.json as written. */
export type WorkspacePackage = { folder: string; packageJsonText: string }

/**
 * The workspace's packages, by folder in code-unit order: a pattern ending in `/*` names each
 * folder one level below it, any other pattern its own folder; a folder counts when it holds a
 * package.json, fitness's copy aside.
 */
export const listWorkspacePackages = (
  project: ProjectPort,
  patterns: Array<string>,
): Array<WorkspacePackage> => {
  const folders = patterns.flatMap((pattern) => {
    if (!pattern.endsWith('/*')) return [pattern]
    const parent = pattern.substring(0, pattern.length - 2)

    return project.listFolders(parent).map((name) => `${parent}/${name}`)
  })

  return [...new Set(folders)].sort().flatMap((folder) => {
    // Nobody edits the copy, and its own repository lints it
    if (folder === FITNESS_COPY) return []
    const packageJsonText = project.readText(`${folder}/package.json`)

    return packageJsonText === undefined ? [] : [{ folder, packageJsonText }]
  })
}
