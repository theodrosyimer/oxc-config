/**
 * React Web config: web-only React apps (TanStack Start, Vite).
 * Parity source: @thyi/eslint-config v3.0.1 `react-web.js`.
 *
 * The React config without the React Native plugin (./react-native/), its
 * globals, and its Expo allowances; browser globals instead.
 */
import { oxcBase } from "./base.js";
import { oxfmtConfig } from "./oxfmt.js";
import { reactJsPlugins, reactRules } from "./react.js";

/** @typedef {import('oxlint').OxlintConfig} OxlintConfig */

const [lineWrappingSeverity, lineWrappingOptions] =
  reactRules["better-tailwindcss/enforce-consistent-line-wrapping"];

/** @type {OxlintConfig} */
const reactWebConfig = {
  extends: [oxcBase],
  options: {
    typeAware: true,
  },
  plugins: [...(oxcBase.plugins ?? []), "react", "react-perf"],
  jsPlugins: reactJsPlugins,
  env: {
    node: true,
    browser: true,
  },
  rules: {
    ...reactRules,
    // EXPECTS THE OWNER'S DESIGN-TOKEN SYSTEM in every project (owner, 2026-12-10): class
    // names like `px-layout-sm` are the design system's tokens. Both rules rewrite the spacing
    // classes the author wrote: the canonical rule merges classes whose values are equal,
    // renaming semantic tokens (px-layout-sm py-layout-sm became p-component-lg); the shorthand
    // rule folds px-layout-sm py-layout-sm into p-layout-sm, which the canonical rule then
    // renamed. Token names are the design system's, never the linter's.
    "better-tailwindcss/enforce-canonical-classes": "off",
    "better-tailwindcss/enforce-shorthand-classes": "off",
    // Wrapped at Oxfmt's width and in the plugin's formatter-compatible mode; at its own default
    // of 80 it rewraps what Oxfmt then unwraps, and the two never settle.
    "better-tailwindcss/enforce-consistent-line-wrapping": [
      lineWrappingSeverity,
      { ...lineWrappingOptions, printWidth: oxfmtConfig.printWidth, strictness: "loose" },
    ],
    // EXPECTS REACT COMPILER in every web project (owner, 2026-12-10): it memoizes the inline
    // objects, arrays and functions these three flag, so they only report code the compiler
    // already handles. A project without React Compiler must turn them back on.
    "react-perf/jsx-no-new-object-as-prop": "off",
    "react-perf/jsx-no-new-array-as-prop": "off",
    "react-perf/jsx-no-new-function-as-prop": "off",
    // Reports a component React Compiler skips, which would otherwise lose its memoization
    // silently.
    "react/todo": "error",
    "typescript/no-floating-promises": [
      "error",
      {
        allowForKnownSafeCalls: [
          { from: "package", name: "init", package: "i18next" },
          { from: "file", name: "invalidateQueries" },
        ],
      },
    ],
    "typescript/no-require-imports": [
      "error",
      {
        allow: ["@/scripts/*", "tailwindcss-animate", "package.json", "node:", "zod", "dotenv"],
      },
    ],
  },
  overrides: [
    {
      files: ["**/*.tsx", "**/*.jsx"],
      rules: {
        "react/react-in-jsx-scope": "off",
      },
    },
  ],
};

export default reactWebConfig;
