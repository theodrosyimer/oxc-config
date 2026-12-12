/**
 * A format script of the project's own under another name (release-it-config's `fmt` and
 * `fmt:check`, running oxfmt): beside the setup's `format` and `format:check` it would be a second
 * name for one script, and a Prettier one would run a formatter the setup removes. It goes, and
 * every call of it comes to run the setup's script, so no caller is left on a name that is gone.
 */
import { COMMAND_LINE } from '#/setup/contracts/command-line'

type FormatScript = 'format' | 'format:check'

/** Each script that goes, by name, with the setup's script its callers come to run. */
export type FormatScriptRenames = ReadonlyMap<string, FormatScript>

const FORMATTER_RUN = /^(?:oxfmt|prettier)(?=\s|$)/
const CHECKING_OPTION = /(?:^|\s)(?:--check|-c|--list-different|-l)(?=\s|$)/

/** The project's scripts that run a formatter under a name of their own. */
export const findFormatScriptRenames = (
  scripts: Record<string, string> | undefined,
): FormatScriptRenames =>
  new Map(
    Object.entries(scripts ?? {})
      .filter(
        ([name, command]) =>
          !Object.hasOwn(COMMAND_LINE.packageScripts, name) && FORMATTER_RUN.test(command.trim()),
      )
      .map(([name, command]): [string, FormatScript] => [
        name,
        CHECKING_OPTION.test(command) ? 'format:check' : 'format',
      ]),
  )

const escapeForPattern = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** A text whose `pnpm <name>` and `pnpm run <name>` calls run the setup's script instead. */
export const renameFormatScriptCalls = (text: string, renames: FormatScriptRenames): string =>
  [...renames].reduce(
    (renamed, [from, to]) =>
      renamed.replace(
        new RegExp(`(pnpm (?:run )?)${escapeForPattern(from)}(?![\\w:-])`, 'g'),
        `$1${to}`,
      ),
    text,
  )

/** The scripts without the renamed ones, each call of them in the others moved. */
export const withoutRenamedScripts = (
  scripts: Record<string, string>,
  renames: FormatScriptRenames,
): Record<string, string> =>
  Object.fromEntries(
    Object.entries(scripts)
      .filter(([name]) => !renames.has(name))
      .map(([name, command]) => [name, renameFormatScriptCalls(command, renames)]),
  )
