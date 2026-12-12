/**
 * The monorepo's own files the setup changes: `pnpm-workspace.yaml`'s catalog, which gives every
 * workspace the tools at one version, and turbo.json's lint tasks, which run each workspace's lint
 * scripts after its dependencies'. A file that already holds them is left as written.
 */
import { isMap, parseDocument } from 'yaml'
import { z } from 'zod'

import type { SetupVersions } from '#/setup/domain/package-json'

/** `pnpm-workspace.yaml` with every tool in its catalog; a tool it lists keeps its version. */
export const addToCatalog = (text: string, versions: SetupVersions): string => {
  const document = parseDocument(text)
  const catalog = document.get('catalog')
  const listed = isMap(catalog) ? catalog : document.createNode({})
  const missing = Object.entries({
    '@commitlint/cli': versions.commitlintCli,
    '@thyi/oxc-config': versions.oxcConfig,
    'lint-staged': versions.lintStaged,
    oxfmt: versions.oxfmt,
    oxlint: versions.oxlint,
    'oxlint-tsgolint': versions.oxlintTsgolint,
    typescript: versions.typescript,
  }).filter(([name]) => !listed.has(name))

  if (missing.length === 0) return text

  for (const [name, version] of missing) listed.set(name, version)
  document.set('catalog', listed)

  return document.toString({ singleQuote: true })
}

const turboSchema = z.looseObject({ tasks: z.record(z.string(), z.unknown()).optional() })

const LINT_TASKS = {
  lint: { dependsOn: ['^lint'] },
  'lint:check': { dependsOn: ['^build', '^lint:check'] },
}

/** turbo.json with the lint tasks; a task it holds keeps its definition. */
export const addLintTasks = (text: string): string => {
  const turbo = turboSchema.parse(JSON.parse(text))
  const tasks = turbo.tasks ?? {}
  const missing = Object.entries(LINT_TASKS).filter(([name]) => tasks[name] === undefined)

  if (missing.length === 0) return text

  return `${JSON.stringify({ ...turbo, tasks: { ...tasks, ...Object.fromEntries(missing) } }, null, 2)}\n`
}
