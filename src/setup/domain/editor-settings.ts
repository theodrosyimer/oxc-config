/**
 * The editor's settings, as edec has them: the Oxc extension formats on save and fixes what oxlint
 * can; the project's other settings and recommendations are kept. `.gitignore` re-includes
 * `.vscode`, which the owner's global git excludes ignore (edec's `.gitignore`, 2026-12-10).
 */
import { isDeepStrictEqual } from 'node:util'

import { z } from 'zod'

const OXC_EXTENSION = 'oxc.oxc-vscode'

const settingsSchema = z.record(z.string(), z.unknown())

const extensionsSchema = z.looseObject({ recommendations: z.array(z.string()).optional() })

const OXC_SETTINGS = {
  'editor.defaultFormatter': OXC_EXTENSION,
  'editor.formatOnSave': true,
  'editor.codeActionsOnSave': { 'source.fixAll.oxc': 'explicit' },
}

const toText = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`

/**
 * The settings with the Oxc extension's; the text as written when it holds them already, so a run
 * after oxfmt formatted the file writes nothing.
 */
export const addOxcSettings = (text: string | undefined): string => {
  const settings = text === undefined ? {} : settingsSchema.parse(JSON.parse(text))
  const actions = z.record(z.string(), z.unknown()).safeParse(settings['editor.codeActionsOnSave'])
  const updated = {
    ...settings,
    ...OXC_SETTINGS,
    'editor.codeActionsOnSave': {
      ...(actions.success ? actions.data : {}),
      ...OXC_SETTINGS['editor.codeActionsOnSave'],
    },
  }

  return text !== undefined && isDeepStrictEqual(updated, settings) ? text : toText(updated)
}

/** The recommendations with the Oxc extension; the text as written when it recommends it already. */
export const addOxcRecommendation = (text: string | undefined): string => {
  const extensions = text === undefined ? {} : extensionsSchema.parse(JSON.parse(text))
  const recommendations = extensions.recommendations ?? []

  if (text !== undefined && recommendations.includes(OXC_EXTENSION)) return text

  return toText({ ...extensions, recommendations: [...recommendations, OXC_EXTENSION] })
}

const REINCLUDE_EDITOR = [
  "# The editor's settings are the project's: re-included, since the owner's global git excludes",
  '# ignore .vscode.',
  '!.vscode/',
  '!.vscode/**',
]

export const reincludeEditorSettings = (text: string | undefined): string => {
  const current = text ?? ''

  if (current.split('\n').some((line) => line.trim() === '!.vscode/')) return current
  const separator = current.length === 0 || current.endsWith('\n') ? '' : '\n'
  const blank = current.length === 0 ? '' : '\n'

  return `${current}${separator}${blank}${REINCLUDE_EDITOR.join('\n')}\n`
}
