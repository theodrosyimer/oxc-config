/** The project's git repository, read with the git command line from the project's root. */
import { spawnSync } from 'node:child_process'

import type { RepositoryPort } from '#/setup/domain/repository.port'
import { stripRepositoryVariables } from '#/setup/infrastructure/git/strip-repository-variables'

export class GitCliRepository implements RepositoryPort {
  readonly root: string

  constructor(root: string) {
    this.root = root
  }

  findHooksPath(): string | undefined {
    const { status, stdout } = spawnSync('git', ['config', '--get', 'core.hooksPath'], {
      cwd: this.root,
      encoding: 'utf8',
      env: stripRepositoryVariables(process.env),
    })
    const path = stdout.trim()

    return status !== 0 || path.length === 0 ? undefined : path
  }
}
