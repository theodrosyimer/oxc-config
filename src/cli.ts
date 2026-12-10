#!/usr/bin/env node
/**
 * The command line, run at the project's root: the folder it runs in is the project. Its words are
 * `COMMAND_LINE` (`setup/contracts/command-line.ts`), which the contract records. The versions it
 * writes are its own package's: its version, and the tools it is validated with, its own
 * devDependencies.
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { z } from "zod";

import { COMMAND_LINE } from "#/setup/contracts/command-line";
import { PnpmPackageManager } from "#/setup/infrastructure/pnpm/pnpm-package-manager";
import { NodeProject } from "#/setup/infrastructure/project/node-project";
import type { SetupVersions } from "#/setup/slices/set-up-project/package-json";
import {
  SetUpProjectHandler,
  type LintStagedOutcome,
  type Run,
} from "#/setup/slices/set-up-project/set-up-project.handler";

const USAGE = `usage: ${COMMAND_LINE.program} setup ${COMMAND_LINE.commands.setup.arguments}`;

type Outcome = { code: number; lines: string[]; stream: "stdout" | "stderr" };

const USAGE_ERROR = { code: 2, lines: [USAGE], stream: "stderr" } as const satisfies Outcome;

/** This package's own files: `src/cli.ts` and `dist/cli.js` both sit one folder below its root. */
const readOwnFile = (path: string): string =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const ownPackageSchema = z.object({
  version: z.string(),
  devDependencies: z.object({
    oxfmt: z.string(),
    oxlint: z.string(),
    "oxlint-tsgolint": z.string(),
    "lint-staged": z.string(),
    typescript: z.string(),
  }),
});

const readOwnVersions = (): SetupVersions => {
  const { version, devDependencies } = ownPackageSchema.parse(
    JSON.parse(readOwnFile("package.json")),
  );
  return {
    oxfmt: devDependencies.oxfmt,
    oxlint: devDependencies.oxlint,
    oxlintTsgolint: devDependencies["oxlint-tsgolint"],
    lintStaged: devDependencies["lint-staged"],
    oxcConfig: version,
    typescript: devDependencies.typescript,
  };
};

/** The words given, or none when they are no command's. */
const parseWords = (): { lintStaged: boolean | undefined } | undefined => {
  const parsed = (() => {
    try {
      return parseArgs({
        allowPositionals: true,
        allowNegative: true,
        options: { "lint-staged": { type: "boolean" } },
      });
    } catch {
      return undefined;
    }
  })();
  if (parsed === undefined) return undefined;
  const [command, ...extra] = parsed.positionals;
  if (command !== "setup" || extra.length > 0) return undefined;
  return { lintStaged: parsed.values["lint-staged"] };
};

const describeLintStaged = (outcome: LintStagedOutcome): string =>
  outcome._tag === "Own"
    ? `${COMMAND_LINE.lintStaged.Own} ${outcome.place}`
    : COMMAND_LINE.lintStaged[outcome._tag];

const describeRun = ({ name, outcome }: Run): string => {
  if (outcome._tag === "Ran") return `${COMMAND_LINE.runs.Ran} pnpm ${name}`;
  if (name === "lint") return COMMAND_LINE.runs.LintFailed;
  return `pnpm ${name} ${COMMAND_LINE.runs.Failed}\n${outcome.output}`;
};

const run = (): Outcome => {
  const words = parseWords();
  if (words === undefined) return USAGE_ERROR;
  const root = process.cwd();
  const answer = new SetUpProjectHandler(
    new NodeProject(root),
    new PnpmPackageManager(root),
  ).execute({ versions: readOwnVersions(), lintStaged: words.lintStaged });
  if (answer._tag === "Refused")
    return { code: 1, lines: [answer.error.message], stream: "stderr" };
  const changes = [
    ...answer.written.map((path) => `wrote ${path}`),
    ...answer.removed.map((path) => `removed ${path}`),
  ];
  return {
    code: answer.runs.some((step) => step.outcome._tag === "Failed") ? 3 : 0,
    lines: [
      `preset: ${answer.preset}`,
      ...(changes.length > 0 ? changes : [COMMAND_LINE.nothingWritten]),
      describeLintStaged(answer.lintStaged),
      ...answer.runs.map(describeRun),
    ],
    stream: "stdout",
  };
};

// The exit code is set, never forced with process.exit, so the output is written whole first.
const { code, lines, stream } = run();
process[stream].write(lines.map((line) => `${line}\n`).join(""));
process.exitCode = code;
