/**
 * An oxlint configuration the project holds, read against the shapes the setup writes it in: a
 * single package's (or a preset's in `packages/config`), a monorepo root's and a workspace's. Its
 * ignore list may hold entries of the project's own, which the setup carries; anything else it adds
 * makes the file the project's.
 */

/** What a configuration in one of the setup's shapes holds of the project's own. */
export type SetupShape = {
  /** The ignore list as the project wrote it, when it adds to the setup's; none otherwise. */
  ownIgnorePatterns: string | undefined
}

const PACKAGE_SHAPE =
  /^import \{[\w,\s]+\} from '@thyi\/oxc-config'\nimport \{ defineConfig \} from 'oxlint'\n\nexport default defineConfig\(\{\n {2}extends: \[(?:defaultConfig|reactConfig|reactWebConfig)(?:, turboAddon)?\],\n {2}ignorePatterns: (?:baseIgnorePatterns|(\[\s*\.\.\.baseIgnorePatterns,[\s\S]*\])),\n {2}settings: (?:baseSettings|createBaseSettings\(\{\s*customConditions: \[[^\]]*\],?\s*\}\)),\n\}\)\n$/

const ROOT_SHAPE =
  /^import node from '[^']+\/config\/oxlint\/node'\nimport \{ defineConfig \} from 'oxlint'\n\n\/\/ The root lints its own tooling: every workspace lints with its own configuration, through\n\/\/ turbo\.\nexport default defineConfig\(\{\n {2}\.\.\.node,\n {2}ignorePatterns: (\[\s*\.\.\.\(node\.ignorePatterns \?\? \[\]\),[\s\S]*\]),\n\}\)\n$/

const WORKSPACE_SHAPE = /^export \{ default \} from '[^']+\/config\/oxlint\/[\w-]+'\n$/

/** The folders a root's list always holds, with their quotes, as the setup writes them. */
const holdsEveryFolder = (list: string, folders: ReadonlyArray<string>): boolean =>
  folders.every((folder) => list.includes(`'${folder}/'`))

/** Whether a root's list holds an entry beside the node configuration's and the folders. */
const holdsMore = (list: string, folders: ReadonlyArray<string>): boolean =>
  folders
    .reduce((rest, folder) => rest.replace(`'${folder}/'`, ''), list)
    .replace('...(node.ignorePatterns ?? [])', '')
    .replace(/[[\],\s]/g, '').length > 0

/**
 * Reads a configuration against the setup's shapes.
 *
 * @param text - The configuration as the project holds it.
 * @param rootFolders - The folders a monorepo root's own oxlint leaves to its workspaces.
 * @returns What it holds of the project's own; none when it is in no shape the setup writes.
 */
export const readSetupShape = (
  text: string,
  rootFolders: ReadonlyArray<string>,
): SetupShape | undefined => {
  if (WORKSPACE_SHAPE.test(text)) return { ownIgnorePatterns: undefined }
  const ofPackage = PACKAGE_SHAPE.exec(text)

  if (ofPackage !== null) return { ownIgnorePatterns: ofPackage[1] }
  const list = ROOT_SHAPE.exec(text)?.[1]

  if (list === undefined || !holdsEveryFolder(list, rootFolders)) return undefined

  return { ownIgnorePatterns: holdsMore(list, rootFolders) ? list : undefined }
}
