/**
 * Shared Oxfmt options.
 * Parity source: prettier config (arrowParens/bracketSpacing/embeddedLanguageFormatting/
 * endOfLine/printWidth are Oxfmt defaults but kept explicit to preserve intent).
 *
 * Differences from the Prettier setup, on purpose:
 * - `experimentalTernaries: false` dropped — it was Prettier's default (a
 *   no-op) and Oxfmt has no such option.
 * - `prettier-plugin-pkg` replaced by native `sortPackageJson` (Oxfmt default:
 *   enabled). The key order differs from the Prettier plugin -> expect a
 *   one-time churn diff in every package.json.
 * - `sortImports` replaces eslint `import/order` (which oxc will not
 *   implement): same groups, `newlinesBetween` + case-insensitive `asc`
 *   ordering are Oxfmt defaults. `internalPattern` extends the default
 *   `["~/", "@/", "#"]` with the two extra pathGroups from the ESLint config.
 * - The global `~/.prettierrc` `proseWrap: "always"` trick has no Oxfmt
 *   equivalent (config resolution is per-project), so the preset sets
 *   `proseWrap` itself, Markdown kept as written (below).
 *
 * Docs: https://oxc.rs/docs/guide/usage/formatter/config-file-reference
 */

/** @typedef {import('oxfmt').OxfmtConfig} OxfmtConfig */

/** @type {OxfmtConfig} */
export const oxfmtConfig = {
  arrowParens: 'always',
  bracketSpacing: true,
  embeddedLanguageFormatting: 'auto',
  endOfLine: 'lf',
  jsxSingleQuote: true,
  // An object is laid out from what fits, never from a line break in the source. With the default,
  // `preserve`, an object stays multi-line when the source breaks the line after its `{`, so one
  // pass was not final: the first broke a long `z.enum([…]).meta({ description })` chain, the
  // break it put after `.meta({` made the second lay the chain out again, and a file lint-staged
  // or the setup had just formatted failed `format:check` (measured on oxfmt 0.82.0, 2026-12-12;
  // `collapse` settles in one pass).
  objectWrap: 'collapse',
  printWidth: 100,
  semi: false,
  singleAttributePerLine: false,
  singleQuote: true,
  trailingComma: 'all',
  sortImports: { internalPattern: ['~/', '@/', '#', '@docker/', '@scripts/'] },
  sortPackageJson: true,
  // Prose wraps at `printWidth`, except Markdown, which keeps its line breaks as written so
  // a long table row is never folded into a paragraph (taken from edec, 2026-12-10).
  // Measured with oxfmt 0.64.0: `.md` files, nested ones included, stay as written; `.mdx`
  // wraps at 100; YAML is not touched by either.
  proseWrap: 'always',
  overrides: [{ files: ['*.md'], options: { proseWrap: 'preserve' } }],
  // fitness's copy of its functions, which its own repository checks: the setup of `@thyi/fitness`
  // writes it into every project, a single package included, where the root's format check reads
  // it. A project's own list spreads this one (the setup writes it so). TanStack Router's route
  // tree, generated on every build and dev start, in the router's own layout
  ignorePatterns: ['packages/fitness/**', '**/routeTree.gen.ts'],
}

export default oxfmtConfig
