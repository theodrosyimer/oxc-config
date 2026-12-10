/**
 * The base preset on a project's plain JavaScript: a Node script that imports a sibling module,
 * linted through a configuration of the one shape every project has.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const binaries = fileURLToPath(new URL("node_modules/.bin", import.meta.url));
const presets = fileURLToPath(new URL("index.js", import.meta.url));

describe("the base preset on JavaScript", () => {
  let folder = "";

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "oxc-config-base-"));
    writeFileSync(
      join(folder, "oxlint.config.ts"),
      `import { baseIgnorePatterns, baseSettings, defaultConfig } from ${JSON.stringify(presets)};\n` +
        "export default { extends: [defaultConfig], ignorePatterns: baseIgnorePatterns, settings: baseSettings };\n",
    );
    writeFileSync(join(folder, "package.json"), '{ "type": "module" }\n');
    writeFileSync(join(folder, "message.js"), 'export const message = "hello";\n');
    writeFileSync(
      join(folder, "script.js"),
      'import { message } from "./message.js";\n\nconsole.log(message, process.argv.length);\n',
    );
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  it("reads a sibling module and knows Node's globals", () => {
    // The preset turns type-aware linting on: tsgolint is found on the PATH, as a project's
    // package scripts find it.
    const run = spawnSync(
      join(binaries, "oxlint"),
      ["--format", "json", "script.js", "message.js"],
      {
        cwd: folder,
        encoding: "utf8",
        env: { ...process.env, PATH: `${binaries}:${process.env.PATH ?? ""}` },
      },
    );

    expect(JSON.parse(run.stdout).diagnostics).toEqual([]);
  });
});
