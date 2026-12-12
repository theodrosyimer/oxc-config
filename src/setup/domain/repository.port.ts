/** The project's git repository, as the setup reads it. */
export interface RepositoryPort {
  /** Where git's `core.hooksPath` points, none when it is not set or the project has no git. */
  findHooksPath: () => string | undefined
}
