/**
 * A project in a scratch folder, its files given by path: what a scenario's Given holds. Each test
 * makes its own and removes it.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { NodeProject } from "#/setup/infrastructure/project/node-project";

export type ScratchProject = {
  root: string;
  project: NodeProject;
  remove(): void;
};

export const createScratchProjectFixture = (files: Record<string, string>): ScratchProject => {
  const root = mkdtempSync(join(tmpdir(), "oxc-config-"));
  const project = new NodeProject(root);
  for (const [path, text] of Object.entries(files)) project.writeText(path, text);
  return { root, project, remove: () => rmSync(root, { recursive: true, force: true }) };
};

/** A project's `package.json`, holding its name, version and the fields given. */
export const createPackageJsonFixture = (fields: Record<string, unknown> = {}): string =>
  `${JSON.stringify({ name: "@acme/tool", version: "1.2.0", type: "module", ...fields }, null, 2)}\n`;
