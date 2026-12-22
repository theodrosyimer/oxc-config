/** pnpm at the project's root, its output shown on standard error once it ends; a failure keeps what it printed. */
import { spawnSync } from 'node:child_process'

import type { PackageManagerPort, RunOutcome } from '#/setup/domain/package-manager.port'

export class PnpmPackageManager implements PackageManagerPort {
  readonly root: string

  constructor(root: string) {
    this.root = root
  }

  install(): RunOutcome {
    return this.run(['install'])
  }

  runScript(script: string): RunOutcome {
    return this.run(['run', script])
  }

  private run(words: Array<string>): RunOutcome {
    const { status, stdout, stderr } = spawnSync('pnpm', words, {
      cwd: this.root,
      encoding: 'utf8',
    })
    // Standard output is the answer's alone
    process.stderr.write(`${stdout}${stderr}`)

    return status === 0 ? { _tag: 'Ran' } : { _tag: 'Failed', output: `${stdout}${stderr}` }
  }
}
