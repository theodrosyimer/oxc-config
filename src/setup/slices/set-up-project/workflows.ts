/**
 * The project's CI workflows: a step that runs `pnpm lint` or `pnpm format` (with or without
 * `run`) comes to run `lint:check` or `format:check`, since CI checks and never rewrites; every
 * other line is kept as written.
 */
const REWRITING_SCRIPT = /(pnpm (?:run )?)(lint|format)(?![\w:-])/g;

export const useChecks = (workflowText: string): string =>
  workflowText
    .split("\n")
    .map((line) => (line.includes("pnpm") ? line.replace(REWRITING_SCRIPT, "$1$2:check") : line))
    .join("\n");
