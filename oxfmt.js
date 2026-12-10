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
  arrowParens: "always",
  bracketSpacing: true,
  embeddedLanguageFormatting: "auto",
  endOfLine: "lf",
  jsxSingleQuote: true,
  printWidth: 100,
  semi: false,
  singleAttributePerLine: false,
  singleQuote: true,
  trailingComma: "all",
  sortImports: {
    internalPattern: ["~/", "@/", "#", "@docker/", "@scripts/"],
  },
  sortPackageJson: true,
  // Prose wraps at `printWidth`, except Markdown, which keeps its line breaks as written so
  // a long table row is never folded into a paragraph (taken from edec, 2026-12-10).
  // Measured with oxfmt 0.64.0: `.md` files, nested ones included, stay as written; `.mdx`
  // wraps at 100; YAML is not touched by either.
  proseWrap: "always",
  overrides: [{ files: ["*.md"], options: { proseWrap: "preserve" } }],
};

export default oxfmtConfig;
