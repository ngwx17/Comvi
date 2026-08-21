import { readFileSync } from "node:fs";
import { join } from "node:path";
import { datasetFromCsvTexts } from "./datasetParse.js";
import type { Dataset } from "./types.js";

const TABLES = [
  "employees",
  "deals",
  "deal_team",
  "logged_contribution_events",
  "employee_kpi_scheme",
  "employee_kpi_target",
  "employee_quarter_metrics",
  "pathology_lookup",
];

// Node-only convenience loader (reads from disk). The rest of the engine is
// pure and takes a Dataset value directly, so the browser dashboard fetches
// the same CSVs over HTTP and calls datasetFromCsvTexts directly instead.
export function loadDataset(datasetDir: string): Dataset {
  const files: Record<string, string> = {};
  for (const name of TABLES) {
    files[name] = readFileSync(join(datasetDir, `${name}.csv`), "utf-8");
  }
  return datasetFromCsvTexts(files);
}
