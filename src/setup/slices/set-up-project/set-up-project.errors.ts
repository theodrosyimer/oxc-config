/** Why the setup refuses a project, writing nothing; each says what to change. */
import type { DestructiveSetupError } from '#/setup/domain/lost-content'

export class NoPackageJsonError extends Error {
  readonly code = 'package-json-missing'
  readonly problem = 'the folder holds no package.json'
  readonly fix = "run the setup at the project's root, or pnpm init there first"
  readonly paths: ReadonlyArray<string> = ['package.json']

  constructor() {
    super('no package.json: run the setup at the root of a Node project')
  }
}

/** The caller's fault, never the project's: the command line runs the monorepo slice for one. */
export class WorkspaceNotSetUpYetError extends Error {
  readonly code = 'WORKSPACE_NOT_SET_UP_YET'

  constructor() {
    super(
      'a pnpm workspace (pnpm-workspace.yaml lists packages): the monorepo slice sets it up, which the command line runs for one',
    )
  }
}

export type SetUpProjectError =
  | NoPackageJsonError
  | WorkspaceNotSetUpYetError
  | DestructiveSetupError
