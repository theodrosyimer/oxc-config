/**
 * A project in a scratch folder, its files given by path: what a scenario's Given holds. Each test
 * makes its own and removes it.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { stripRepositoryVariables } from '#/setup/infrastructure/git/strip-repository-variables'
import { NodeProject } from '#/setup/infrastructure/project/node-project'

export type ScratchProject = {
  root: string
  project: NodeProject
  /** Points git at the hooks folder given, in a repository made when the folder has none. */
  setHooksPath: (path: string) => void
  remove: () => void
}

export const createScratchProjectFixture = (files: Record<string, string>): ScratchProject => {
  const root = mkdtempSync(join(tmpdir(), 'oxc-config-'))
  const project = new NodeProject(root)

  const git = (words: Array<string>): void => {
    execFileSync('git', words, {
      cwd: root,
      stdio: 'ignore',
      env: stripRepositoryVariables(process.env),
    })
  }

  for (const [path, text] of Object.entries(files)) project.writeText(path, text)

  return {
    root,
    project,
    setHooksPath: (path) => {
      if (!existsSync(join(root, '.git'))) git(['init', '--quiet'])
      git(['config', 'core.hooksPath', path])
    },
    remove: () => rmSync(root, { recursive: true, force: true }),
  }
}

/** A project's `package.json`, holding its name, version and the fields given. */
export const createPackageJsonFixture = (fields: Record<string, unknown> = {}): string =>
  `${JSON.stringify({ name: '@acme/tool', version: '1.2.0', type: 'module', ...fields }, null, 2)}\n`
