/**
 * Records the setup's public contract in `src/architecture/public-contract.schema.json`, which a
 * test compares with the contract on every run. Run it only for a deliberate change of the
 * contract, and commit the record with that change.
 */
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import { getContractJsonSchemas } from "#/setup/contracts/get-contract-json-schemas";

const record = resolve(import.meta.dirname, "../src/architecture/public-contract.schema.json");
await writeFile(record, `${JSON.stringify(getContractJsonSchemas(), null, 2)}\n`);
process.stdout.write(`recorded ${record}\n`);
