/**
 * The contract in a form any language reads: the command line's words and where the setup reads
 * and writes in a project, as plain data. The contract reference is generated from this record
 * alone (claude-code's rules/package-contract-and-its-reference.md).
 */
import { COMMAND_LINE } from "#/setup/contracts/command-line";
import { PROJECT_LAYOUT } from "#/setup/contracts/project-layout";

export const getContractJsonSchemas = () => ({
  commandLine: COMMAND_LINE,
  projectLayout: PROJECT_LAYOUT,
});
