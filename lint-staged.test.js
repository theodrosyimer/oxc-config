/**
 * The lint-staged preset every project's `lint-staged.config.mjs` re-exports: the README's
 * per-file commands, run on the staged files before each commit.
 */
import { describe, expect, it } from "vitest";

import { lintStagedConfig } from "./lint-staged.js";

describe("the lint-staged preset", () => {
  it("formats every staged file and lints the staged code, skipping what neither tool reads", () => {
    expect(lintStagedConfig).toEqual({
      "*": "oxfmt --no-error-on-unmatched-pattern",
      "*.{ts,tsx,js,jsx,mjs,cjs,mts,cts}": "oxlint --fix --no-error-on-unmatched-pattern",
    });
  });
});
