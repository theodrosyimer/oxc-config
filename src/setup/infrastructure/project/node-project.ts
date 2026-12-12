/** The project on the disk: every path from its root, the folder the setup runs in. */
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'

import type { ProjectPort } from '#/setup/domain/project.port'

export class NodeProject implements ProjectPort {
  readonly root: string

  constructor(root: string) {
    this.root = root
  }

  readText(path: string): string | undefined {
    const file = join(this.root, path)

    return existsSync(file) ? readFileSync(file, 'utf8') : undefined
  }

  writeText(path: string, text: string, options?: { executable: boolean }): void {
    const file = join(this.root, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, text)

    if (options?.executable === true) chmodSync(file, 0o755)
  }

  removePath(path: string): void {
    rmSync(join(this.root, path), { recursive: true, force: true })
  }

  listFiles(folder: string): Array<string> {
    return this.listEntries(folder, 'file')
  }

  listFolders(folder: string): Array<string> {
    return this.listEntries(folder, 'folder')
  }

  /** A folder's entries of one kind, by name, in code-unit order; none when it does not exist. */
  listEntries(folder: string, kind: 'file' | 'folder'): Array<string> {
    const path = join(this.root, folder)

    if (!existsSync(path)) return []

    return readdirSync(path, { withFileTypes: true })
      .filter((entry) => (kind === 'file' ? entry.isFile() : entry.isDirectory()))
      .map((entry) => entry.name)
      .sort()
  }
}
