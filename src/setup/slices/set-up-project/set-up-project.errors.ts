/** Why the setup refuses a project, writing nothing; each says what to change. */
export class NoPackageJsonError extends Error {
  readonly code = "NO_PACKAGE_JSON";

  constructor() {
    super("no package.json: run the setup at the root of a Node project");
  }
}

export class WorkspaceNotSetUpYetError extends Error {
  readonly code = "WORKSPACE_NOT_SET_UP_YET";

  constructor() {
    super(
      "a pnpm workspace (pnpm-workspace.yaml lists packages): the monorepo layout is not set up by this version yet",
    );
  }
}

export type SetUpProjectError = NoPackageJsonError | WorkspaceNotSetUpYetError;
