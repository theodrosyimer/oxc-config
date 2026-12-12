/**
 * tsconfig.json's `include`, grown to every file oxlint lints: `lint:check`'s `--type-check` reads
 * a file outside the tsconfig with no compiler options, so release-it-config's `scripts/`, which
 * its include left out, failed with no Node types (`TS2591`). The setup adds each folder, and each
 * file at the root, that holds TypeScript oxlint lints and the include leaves out, by editing the
 * text, so the project's comments stay. It adds nothing the project excludes, nothing the presets
 * or `.gitignore` ignore (oxlint skips both: measured on oxlint 1.97.0, which lints hidden folders
 * but not gitignored ones), and nothing to a tsconfig with no `include`: it holds every file, or
 * only the `files` it names (a monorepo root's solution file, `"files": []`), the project's choice.
 */
import { baseIgnorePatterns } from '@thyi/oxc-config'

import { GITIGNORE_PATH, TSCONFIG_PATH } from '#/setup/contracts/project-layout'
import type { ProjectPort } from '#/setup/domain/project.port'

const TYPESCRIPT_FILE = /\.[cm]?tsx?$/
const INCLUDE_LIST = /("include"\s*:\s*\[)([^\]]*?)(\s*\])/
const EXCLUDE_LIST = /"exclude"\s*:\s*\[([^\]]*)\]/
const QUOTED = /"([^"]*)"/g
const GLOB_SEGMENT = /[*?[{]/
const ANY_DEPTH_FOLDER = /^\*\*\/([^*/]+)\/\*\*$/

const escapeForPattern = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** A name pattern of `.gitignore` or the presets (`oxlint.config.*`) as a regular expression. */
const toNamePattern = (glob: string): RegExp =>
  new RegExp(`^${glob.split('*').map(escapeForPattern).join('[^/]*')}$`)

/** The names the presets ignore wherever they are: `**\/dist/**` and `oxlint.config.*`. */
const PRESET_IGNORED_NAMES: Array<RegExp> = baseIgnorePatterns.flatMap((pattern) => {
  const folder = ANY_DEPTH_FOLDER.exec(pattern)?.[1]

  if (folder !== undefined) return [toNamePattern(folder)]

  return pattern.includes('/') ? [] : [toNamePattern(pattern)]
})

/**
 * The names `.gitignore` ignores wherever they are: a line with no slash inside it (`tmp/`,
 * `*.log`); a negated line and a deeper path are left to git.
 */
const readGitignoredNames = (gitignore: string | undefined): Array<RegExp> =>
  (gitignore ?? '')
    .split('\n')
    .map((line) => line.trim().replace(/^\//, '').replace(/\/$/, ''))
    .filter(
      (line) =>
        line !== '' && !line.startsWith('#') && !line.startsWith('!') && !line.includes('/'),
    )
    .map(toNamePattern)

const readQuoted = (list: string | undefined): Array<string> =>
  [...(list ?? '').matchAll(QUOTED)].flatMap(([, entry]) => (entry === undefined ? [] : [entry]))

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

const isIgnored = (name: string, ignored: Array<RegExp>): boolean =>
  name === '.git' || ignored.some((pattern) => pattern.test(name))

/** Whether a folder holds, at any depth, a TypeScript file oxlint lints. */
const holdsLintedTypeScript = (
  project: ProjectPort,
  folder: string,
  ignored: Array<RegExp>,
): boolean =>
  project
    .listFiles(folder)
    .some((name) => TYPESCRIPT_FILE.test(name) && !isIgnored(name, ignored)) ||
  project
    .listFolders(folder)
    .some(
      (name) =>
        !isIgnored(name, ignored) && holdsLintedTypeScript(project, `${folder}/${name}`, ignored),
    )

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
  const includeList = tsconfig === undefined ? undefined : INCLUDE_LIST.exec(tsconfig)

  if (tsconfig === undefined || includeList === null || includeList === undefined) return []
  const includeBases = readQuoted(includeList[2]).map(getBase)
  const excludeBases = readQuoted(EXCLUDE_LIST.exec(tsconfig)?.[1]).map(getBase)
  const ignored = [
    ...PRESET_IGNORED_NAMES,
    ...readGitignoredNames(project.readText(GITIGNORE_PATH)),
    ...(prefix === '' ? [] : readGitignoredNames(project.readText(`${prefix}${GITIGNORE_PATH}`))),
  ]
  const lintedAtRoot = [
    ...project
      .listFolders(folder)
      .filter(
        (name) =>
          !leftToWorkspaces.includes(name) &&
          !isIgnored(name, ignored) &&
          holdsLintedTypeScript(project, `${prefix}${name}`, ignored),
      ),
    ...project
      .listFiles(folder)
      .filter((name) => TYPESCRIPT_FILE.test(name) && !isIgnored(name, ignored)),
  ]
  const missing = lintedAtRoot.filter(
    (entry) => !isReached(entry, includeBases) && !isExcluded(entry, excludeBases),
  )

  if (missing.length === 0) return []
  const added = missing.map((entry) => JSON.stringify(entry)).join(', ')

  return [
    [
      path,
      tsconfig.replace(
        INCLUDE_LIST,
        (_match, opening: string, entries: string, closing: string) =>
          `${opening}${entries}${entries.trim() === '' ? '' : ', '}${added}${closing}`,
      ),
    ],
  ]
}
