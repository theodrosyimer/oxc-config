/**
 * The lint-staged preset every project's `lint-staged.config.mjs` re-exports: the README's
 * per-file commands, run on the staged files before each commit.
 */
import { describe, expect, it } from "vitest";

import { lintStagedConfig } from "./lint-staged.js";

describe("the lint-staged preset", () => {
  it("lints each staged file, then formats it, so oxlint's fixes are formatted; skips what neither tool reads", () => {
    expect(lintStagedConfig).toEqual({
      "*": [
        "oxlint --fix --no-error-on-unmatched-pattern",
        "oxfmt --no-error-on-unmatched-pattern",
      ],
    });
  });
});
