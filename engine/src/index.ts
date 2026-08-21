// Public API — imported by both the Node verification script and the React
// dashboard (Handoff Brief §1: one engine, no forked "dashboard version").

export * from "./types.js";
export * from "./attribution.js";
export * from "./ledgers.js";
export * from "./crr.js";
export * from "./kpi.js";
export * from "./stats.js";
export { loadDataset } from "./loadDataset.js";
export { datasetFromCsvTexts } from "./datasetParse.js";
