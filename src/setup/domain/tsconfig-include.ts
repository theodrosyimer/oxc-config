/**
 * tsconfig.json's `include`, grown to every file oxlint lints: `lint:check`'s `--type-check` reads
 * a file outside the tsconfig with no compiler options, so release-it-config's `scripts/`, which
 * its include left out, failed with no Node types (`TS2591`). The setup adds each folder, and each
 * file at the root, that holds TypeScript oxlint lints and the include leaves out, the list edited
 * in the text (`jsonc-list.ts`), so the project's comments stay. It adds nothing the project
 * excludes, nothing the presets or `.gitignore` ignore, read as git reads it (`ignore`: a negated
 * line, a deeper path), since oxlint skips both (measured on oxlint 1.97.0, which lints hidden
 * folders and `.d.ts` files but not gitignored ones), and nothing to a tsconfig with no `include`:
 * it holds every file, or only the `files` it names (a monorepo root's solution file,
 * `"files": []`), the project's choice.
 */
import { baseIgnorePatterns } from '@thyi/oxc-config'
import ignore from 'ignore'

import { GITIGNORE_PATH, TSCONFIG_PATH } from '#/setup/contracts/project-layout'
import { addToJsoncList, findJsoncList } from '#/setup/domain/jsonc-list'
import type { ProjectPort } from '#/setup/domain/project.port'

const TYPESCRIPT_FILE = /\.[cm]?tsx?$/
const GLOB_SEGMENT = /[*?[{]/
const ANY_DEPTH_FOLDER = /^\*\*\/([^*/]+)\/\*\*$/

/** The folders the presets ignore wherever they are (`**\/dist/**`): never walked into. */
const PRESET_IGNORED_FOLDERS = new Set(
  baseIgnorePatterns.flatMap((pattern) => {
    const folder = ANY_DEPTH_FOLDER.exec(pattern)?.[1]

    return folder === undefined ? [] : [folder]
  }),
)

/** Whether oxlint skips a path, given from the folder it runs in; a folder's path ends with `/`. */
type IsIgnored = (path: string) => boolean

/**
 * What oxlint skips in a folder: `.git`, what the presets ignore and what `.gitignore` names, the
 * root's and the folder's own, each read from where it sits.
 */
const createIsIgnored = (project: ProjectPort, prefix: string): IsIgnored => {
  const fromFolder = ignore()
    .add([...baseIgnorePatterns])
    .add(prefix === '' ? '' : (project.readText(`${prefix}${GITIGNORE_PATH}`) ?? ''))
  const fromRoot = ignore().add(project.readText(GITIGNORE_PATH) ?? '')

  return (path) => {
    const name = path.replace(/\/$/, '').split('/').at(-1) ?? ''

    return (
      name === '.git' ||
      (path.endsWith('/') && PRESET_IGNORED_FOLDERS.has(name)) ||
      fromFolder.ignores(path) ||
      fromRoot.ignores(`${prefix}${path}`)
    )
  }
}

/** Whether a folder, given from the folder oxlint runs in, holds TypeScript it lints. */
const holdsLintedTypeScript = (
  project: ProjectPort,
  prefix: string,
  folder: string,
  isIgnored: IsIgnored,
): boolean =>
  project
    .listFiles(`${prefix}${folder}`)
    .some((name) => TYPESCRIPT_FILE.test(name) && !isIgnored(`${folder}/${name}`)) ||
  project
    .listFolders(`${prefix}${folder}`)
    .some(
      (name) =>
        !isIgnored(`${folder}/${name}/`) &&
        holdsLintedTypeScript(project, prefix, `${folder}/${name}`, isIgnored),
    )

/** The part of an include or exclude entry before its first glob: `src/**\/*.ts` is `src`. */
const getBase = (entry: string): string => {
  const segments = entry.replace(/^\.\//, '').replace(/\/$/, '').split('/')
  const globAt = segments.findIndex((segment) => GLOB_SEGMENT.test(segment))

  return (globAt === -1 ? segments : segments.slice(0, globAt)).join('/')
}

const isWithin = (path: string, base: string): boolean =>
  base === path || path.startsWith(`${base}/`)

/** A tsconfig entry reaches the path, holds it, or lies inside it (then the path is the project's). */
const isReached = (path: string, includeBases: Array<string>): boolean =>
  includeBases.some((base) => base === '' || isWithin(path, base) || isWithin(base, path))

const isExcluded = (path: string, excludeBases: Array<string>): boolean =>
  excludeBases.some((base) => base !== '' && isWithin(path, base))

/**
 * The tsconfig.json of a folder (`.`, the project's root, or a monorepo's workspace) with what
 * oxlint lints there and its include leaves out added; none when nothing is. `leftToWorkspaces`
 * names the root's folders its own oxlint leaves to the workspaces' (a monorepo's `packages`).
 */
export const planTsconfig = (
  project: ProjectPort,
  folder = '.',
  leftToWorkspaces: ReadonlyArray<string> = [],
): Array<[string, string]> => {
  const prefix = folder === '.' ? '' : `${folder}/`
  const path = `${prefix}${TSCONFIG_PATH}`
  const tsconfig = project.readText(path)
  const include = tsconfig === undefined ? undefined : findJsoncList(tsconfig, 'include')

  if (tsconfig === undefined || include === undefined) return []
  const includeBases = include.entries.map(getBase)
  const excludeBases = (findJsoncList(tsconfig, 'exclude')?.entries ?? []).map(getBase)
  const isIgnored = createIsIgnored(project, prefix)
  const linted = [
    ...project
      .listFolders(folder)
      .filter(
        (name) =>
          !leftToWorkspaces.includes(name) &&
          !isIgnored(`${name}/`) &&
          holdsLintedTypeScript(project, prefix, name, isIgnored),
      ),
    ...project.listFiles(folder).filter((name) => TYPESCRIPT_FILE.test(name) && !isIgnored(name)),
  ]
  const missing = linted.filter(
    (entry) => !isReached(entry, includeBases) && !isExcluded(entry, excludeBases),
  )

  return missing.length === 0 ? [] : [[path, addToJsoncList(tsconfig, include, missing)]]
}
