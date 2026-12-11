/**
 * Sets a single-package project up, once, from its root, so it formats with oxfmt and lints with
 * oxlint configured from `@thyi/oxc-config`, and leaves it nothing to do by hand: writes the
 * configurations, moves it off Prettier and its own ESLint, adds the scripts and the exact
 * development dependencies, turns CI's `lint` and `format` into their checks, writes the editor's
 * settings, then installs, lints and formats it.
 */
import { parse } from "yaml";
import { z } from "zod";

import type { Executable } from "#/core/executable";
import {
  CHANGELOG_PATH,
  EDITOR_EXTENSIONS_PATH,
  EDITOR_SETTINGS_PATH,
  ESLINT_CONFIGURATION_PATHS,
  GITIGNORE_PATH,
  LINT_STAGED_CONFIGURATION_PATH,
  OTHER_LINT_STAGED_CONFIGURATION_PATHS,
  OXFMT_CONFIGURATION_PATH,
  OXLINT_CONFIGURATION_PATH,
  PACKAGE_JSON_PATH,
  PRETTIER_CONFIGURATION_PATHS,
  TURBO_PATH,
  WORKFLOWS_FOLDER_PATH,
  WORKSPACE_PATH,
} from "#/setup/contracts/project-layout";
import type { PackageManagerPort, RunOutcome } from "#/setup/domain/package-manager.port";
import type { ProjectPort } from "#/setup/domain/project.port";
import {
  createOxfmtConfiguration,
  createOxlintConfiguration,
  LINT_STAGED_CONFIGURATION,
  readPrettierIgnore,
  type IgnoreLine,
  type Preset,
} from "#/setup/slices/set-up-project/configuration-files";
import {
  addOxcRecommendation,
  addOxcSettings,
  reincludeEditorSettings,
} from "#/setup/slices/set-up-project/editor-settings";
import {
  choosePreset,
  isPrettierIgnoreRead,
  parsePackageJson,
  updatePackageJson,
  type PackageJson,
  type SetupVersions,
} from "#/setup/slices/set-up-project/package-json";
import {
  NoPackageJsonError,
  WorkspaceNotSetUpYetError,
  type SetUpProjectError,
} from "#/setup/slices/set-up-project/set-up-project.errors";
import { useChecks } from "#/setup/slices/set-up-project/workflows";

export type SetUpProjectInput = {
  versions: SetupVersions;
  /** `--lint-staged` (true) or `--no-lint-staged` (false); none keeps what the project chose. */
  lintStaged?: boolean | undefined;
};

/** lint-staged in the project: written by this run, there already, or opted out. */
export type LintStagedOutcome =
  | { _tag: "Written" }
  | { _tag: "InPlace" }
  | { _tag: "OptedOut" }
  | { _tag: "Own"; place: string };

/** One run of the package manager after the files are written. */
export type Run = { name: "install" | "format" | "lint"; outcome: RunOutcome };

export type SetUpProjectAnswer =
  | {
      _tag: "SetUp";
      preset: Preset;
      written: string[];
      removed: string[];
      lintStaged: LintStagedOutcome;
      runs: Run[];
    }
  | { _tag: "Refused"; error: SetUpProjectError };

const oxfmtrcSchema = z.looseObject({ ignorePatterns: z.array(z.string()).optional() });

const workspaceSchema = z.looseObject({ packages: z.array(z.unknown()).optional() }).nullable();

/**
 * Whether `pnpm-workspace.yaml` lists packages: a monorepo, not a single package. A workspace file
 * that holds only settings (note-copies', eslint-config's) is a single package.
 */
const isWorkspace = (text: string | undefined): boolean =>
  text !== undefined && (workspaceSchema.parse(parse(text))?.packages ?? []).length > 0;

export class SetUpProjectHandler implements Executable<SetUpProjectInput, SetUpProjectAnswer> {
  private readonly project: ProjectPort;
  private readonly packageManager: PackageManagerPort;

  constructor(project: ProjectPort, packageManager: PackageManagerPort) {
    this.project = project;
    this.packageManager = packageManager;
  }

  execute({ versions, lintStaged: lintStagedChoice }: SetUpProjectInput): SetUpProjectAnswer {
    const packageJsonText = this.project.readText(PACKAGE_JSON_PATH);
    if (packageJsonText === undefined) return { _tag: "Refused", error: new NoPackageJsonError() };
    if (isWorkspace(this.project.readText(WORKSPACE_PATH)))
      return { _tag: "Refused", error: new WorkspaceNotSetUpYetError() };

    const projectPackageJson = parsePackageJson(packageJsonText);
    const packageJson = projectPackageJson.fields;
    const preset = choosePreset(packageJson);
    const lintStaged = lintStagedChoice ?? packageJson["oxc-config"]?.lintStaged !== false;
    const hadLintStaged = this.project.readText(LINT_STAGED_CONFIGURATION_PATH) !== undefined;
    const ownLintStaged = this.findOwnLintStaged(packageJson);
    const writesLintStaged = lintStaged && ownLintStaged === undefined;

    const removing = [...PRETTIER_CONFIGURATION_PATHS, ...ESLINT_CONFIGURATION_PATHS].filter(
      (path) => this.project.readText(path) !== undefined,
    );
    // Only an ESLint configuration means the project lints itself with ESLint; an ignore file or
    // a tsconfig for ESLint alone does not (eslint-config's legacy .eslintignore, its eslint run
    // by rules:check).
    const removesEslint = removing.some(
      (path) => path.startsWith("eslint.config.") || path.startsWith(".eslintrc"),
    );

    const files = new Map<string, string>([
      [
        OXLINT_CONFIGURATION_PATH,
        createOxlintConfiguration(preset, this.project.readText(TURBO_PATH) !== undefined),
      ],
      [OXFMT_CONFIGURATION_PATH, this.planOxfmtConfiguration(packageJson)],
      ...(writesLintStaged
        ? [[LINT_STAGED_CONFIGURATION_PATH, LINT_STAGED_CONFIGURATION] as const]
        : []),
      [
        PACKAGE_JSON_PATH,
        updatePackageJson(projectPackageJson, versions, {
          removesEslint,
          lintStaged: writesLintStaged,
          optOutRecord: !lintStaged ? "set" : lintStagedChoice === true ? "remove" : "keep",
        }),
      ],
      [EDITOR_SETTINGS_PATH, addOxcSettings(this.project.readText(EDITOR_SETTINGS_PATH))],
      [EDITOR_EXTENSIONS_PATH, addOxcRecommendation(this.project.readText(EDITOR_EXTENSIONS_PATH))],
      [GITIGNORE_PATH, reincludeEditorSettings(this.project.readText(GITIGNORE_PATH))],
      ...this.planWorkflows(),
    ]);

    const written = [...files].flatMap(([path, text]) => {
      if (this.project.readText(path) === text) return [];
      this.project.writeText(path, text);
      return [path];
    });
    for (const path of removing) this.project.removeFile(path);

    return {
      _tag: "SetUp",
      preset,
      written,
      removed: removing,
      lintStaged: !lintStaged
        ? { _tag: "OptedOut" }
        : ownLintStaged !== undefined
          ? { _tag: "Own", place: ownLintStaged }
          : hadLintStaged
            ? { _tag: "InPlace" }
            : { _tag: "Written" },
      runs: this.runAll(),
    };
  }

  /**
   * Where the project's own lint-staged configuration is, none when it has none or has the one
   * the setup writes: claude-code's runs its own gates, and is the project's to keep.
   */
  findOwnLintStaged(packageJson: PackageJson): string | undefined {
    const written = this.project.readText(LINT_STAGED_CONFIGURATION_PATH);
    if (written !== undefined && written !== LINT_STAGED_CONFIGURATION)
      return LINT_STAGED_CONFIGURATION_PATH;
    const other = OTHER_LINT_STAGED_CONFIGURATION_PATHS.find(
      (path) => this.project.readText(path) !== undefined,
    );
    if (other !== undefined) return other;
    return packageJson["lint-staged"] === undefined ? undefined : "package.json's lint-staged";
  }

  /**
   * oxfmt.config.ts: kept when the project has it, so its own ignore list stays; else the preset
   * with the ignore list carried over from `.prettierignore` (when Prettier read it) and
   * `.oxfmtrc.json`, and CHANGELOG.md in a project released by release-it.
   */
  planOxfmtConfiguration(packageJson: PackageJson): string {
    const current = this.project.readText(OXFMT_CONFIGURATION_PATH);
    if (current !== undefined) return current;
    const prettierIgnore = isPrettierIgnoreRead(packageJson)
      ? this.project.readText(".prettierignore")
      : undefined;
    const oxfmtrc = this.project.readText(".oxfmtrc.json");
    const fromOxfmtrc = (
      oxfmtrc === undefined ? [] : (oxfmtrcSchema.parse(JSON.parse(oxfmtrc)).ignorePatterns ?? [])
    ).map((pattern): IgnoreLine => ({ _tag: "Entry", pattern }));
    const fromPrettierIgnore =
      prettierIgnore === undefined ? [] : readPrettierIgnore(prettierIgnore);
    // Before the first release too: the changelog that release writes would fail the next check.
    const releasedByReleaseIt = packageJson.devDependencies?.["release-it"] !== undefined;
    const fromRelease: IgnoreLine[] = releasedByReleaseIt
      ? [{ _tag: "Entry", pattern: CHANGELOG_PATH }]
      : [];
    const carried = [...fromPrettierIgnore, ...fromOxfmtrc, ...fromRelease].filter(
      (line, index, lines) =>
        line._tag !== "Entry" ||
        lines.findIndex((other) => other._tag === "Entry" && other.pattern === line.pattern) ===
          index,
    );
    return createOxfmtConfiguration(carried);
  }

  planWorkflows(): [string, string][] {
    return this.project
      .listFiles(WORKFLOWS_FOLDER_PATH)
      .filter((name) => name.endsWith(".yml") || name.endsWith(".yaml"))
      .flatMap((name): [string, string][] => {
        const path = `${WORKFLOWS_FOLDER_PATH}/${name}`;
        const text = this.project.readText(path);
        return text === undefined ? [] : [[path, useChecks(text)]];
      });
  }

  /** Installs what package.json now names, then lints and formats, so the fixes oxlint writes are formatted; stops at a failed install. */
  runAll(): Run[] {
    const install = this.packageManager.install();
    if (install._tag === "Failed") return [{ name: "install", outcome: install }];
    return [
      { name: "install", outcome: install },
      { name: "lint", outcome: this.packageManager.runScript("lint") },
      { name: "format", outcome: this.packageManager.runScript("format") },
    ];
  }
}
