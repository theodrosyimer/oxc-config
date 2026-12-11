/** The package manager in a test: what it was asked to run, and the scripts made to fail. */
import type { PackageManagerPort, RunOutcome } from '#/setup/domain/package-manager.port'

export class PackageManagerFake implements PackageManagerPort {
  calls: Array<string> = []
  failingScripts: Array<string> = []

  install(): RunOutcome {
    this.calls.push('install')

    return { _tag: 'Ran' }
  }

  runScript(script: string): RunOutcome {
    this.calls.push(script)

    return this.failingScripts.includes(script)
      ? { _tag: 'Failed', output: `${script} failed` }
      : { _tag: 'Ran' }
  }
}
