/** What a run of the package manager answered: done, or failed with its output. */
export type RunOutcome = { _tag: 'Ran' } | { _tag: 'Failed'; output: string }

/** The project's package manager, pnpm, as the setup runs it at the project's root. */
export interface PackageManagerPort {
  /** `pnpm install`: the development dependencies the setup wrote. */
  install: () => RunOutcome
  /** `pnpm run <script>`. */
  runScript: (script: string) => RunOutcome
}
