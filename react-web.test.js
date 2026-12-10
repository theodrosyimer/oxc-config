/**
 * The web React preset's choices that depend on how the owner's projects are built: React
 * Compiler installed, the owner's design-token classes, Tailwind lines wrapped where oxfmt wraps.
 */
import { describe, expect, it } from "vitest";

import { oxfmtConfig } from "./oxfmt.js";
import reactWebConfig from "./react-web.js";

const { rules } = reactWebConfig;

describe("the web React preset", () => {
  it("leaves to React Compiler what it memoizes, and reports a component it skips", () => {
    expect({
      object: rules["react-perf/jsx-no-new-object-as-prop"],
      array: rules["react-perf/jsx-no-new-array-as-prop"],
      function: rules["react-perf/jsx-no-new-function-as-prop"],
      todo: rules["react/todo"],
    }).toEqual({ object: "off", array: "off", function: "off", todo: "error" });
  });

  it("never rewrites the design system's token classes", () => {
    expect([
      rules["better-tailwindcss/enforce-canonical-classes"],
      rules["better-tailwindcss/enforce-shorthand-classes"],
    ]).toEqual(["off", "off"]);
  });

  it("wraps Tailwind class lines at oxfmt's width, in the formatter-compatible mode", () => {
    expect(rules["better-tailwindcss/enforce-consistent-line-wrapping"]).toEqual([
      "warn",
      expect.objectContaining({ printWidth: oxfmtConfig.printWidth, strictness: "loose" }),
    ]);
  });
});
