// Verification entry point — Handoff Brief §2 and §3.1.
// Reads dataset_v2/*.csv from scratch and re-derives everything independently
// (never sums a precomputed ngp_attributed/recognised_ngp column from the
// CSVs — those exist for the Python generator's own validation, not this
// engine's). Run with `npm run verify`.

import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { loadDataset } from "./loadDataset.js";
import { buildFinancialLedger, buildLegacyLedger, buildRecognitionLedger } from "./ledgers.js";
import { companyCrr, individualCrr } from "./crr.js";
import { percentileRankBelow } from "./stats.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATASET_DIR = join(__dirname, "..", "..", "dataset_v2");

const fmt = (n: number, digits = 2) => n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const pct = (n: number) => `${(n * 100).toFixed(0)}%`;

function main() {
  const dataset = loadDataset(DATASET_DIR);
  const fin = buildFinancialLedger(dataset.deals, dataset.dealTeam);
  const legacy = buildLegacyLedger(dataset.deals, dataset.dealTeam);
  const rec = buildRecognitionLedger(dataset.deals, dataset.dealTeam, dataset.events);

  console.log("=== Structural checks ===");

  // Financial ledger sums to deal NGP exactly, on every deal.
  const ngpByDeal = new Map<string, number>();
  for (const row of fin) ngpByDeal.set(row.deal_id, (ngpByDeal.get(row.deal_id) ?? 0) + row.ngp_attributed);
  let maxDrift = 0;
  for (const d of dataset.deals) {
    const drift = Math.abs((ngpByDeal.get(d.deal_id) ?? 0) - d.ngp);
    if (drift > maxDrift) maxDrift = drift;
  }
  console.log(`  [${maxDrift < 0.005 ? "PASS" : "FAIL"}] financial ledger sums to deal NGP exactly (max drift RM${maxDrift.toFixed(4)})`);

  // Legacy ledger also closes and totals identically to the financial ledger.
  const legacyByDeal = new Map<string, number>();
  for (const row of legacy) legacyByDeal.set(row.deal_id, (legacyByDeal.get(row.deal_id) ?? 0) + row.ngp_attributed);
  let legacyDrift = 0;
  for (const d of dataset.deals) legacyDrift = Math.max(legacyDrift, Math.abs((legacyByDeal.get(d.deal_id) ?? 0) - d.ngp));
  console.log(`  [${legacyDrift < 0.005 ? "PASS" : "FAIL"}] legacy ledger sums to deal NGP exactly (max drift RM${legacyDrift.toFixed(4)})`);

  const finTotal = fin.reduce((s, r) => s + r.ngp_attributed, 0);
  const legacyTotal = legacy.reduce((s, r) => s + r.ngp_attributed, 0);
  console.log(
    `  [${Math.abs(finTotal - legacyTotal) < 0.05 ? "PASS" : "FAIL"}] both ledgers total identically (RM${fmt(finTotal)} vs RM${fmt(legacyTotal)})`
  );

  // §3.1 — recognition ledger vs financial ledger wiring check.
  const countByDeal = new Map<string, number>();
  for (const row of fin) countByDeal.set(row.deal_id, (countByDeal.get(row.deal_id) ?? 0) + 1);
  const probeId = [...countByDeal.entries()].sort((a, b) => b[1] - a[1]).find(([, c]) => c >= 4)?.[0];
  if (probeId) {
    const probeDeal = dataset.deals.find((d) => d.deal_id === probeId)!;
    const finRows = fin.filter((r) => r.deal_id === probeId);
    const recRows = rec.filter((r) => r.deal_id === probeId);
    const finSum = finRows.reduce((s, r) => s + r.ngp_attributed, 0);
    const allFullValue = recRows.every((r) => Math.abs(r.recognised_ngp - probeDeal.ngp) < 0.01);
    console.log(
      `  [${Math.abs(finSum - probeDeal.ngp) < 0.01 ? "PASS" : "FAIL"}] financial ledger counts deal NGP once (${probeId}, ${finRows.length} roles)`
    );
    console.log(
      `  [${allFullValue && recRows.length >= 3 ? "PASS" : "FAIL"}] recognition credits FULL deal value per role, not a split (${recRows.length} roles × RM${fmt(probeDeal.ngp)})`
    );
  }

  console.log("\n=== §2 Verification targets (vs Status_Log.md Day 3 baseline) ===");

  const crr = companyCrr(dataset, fin);
  const totalAttributedNgp = fin.reduce((s, r) => s + r.ngp_attributed, 0);
  const collectedNgp = fin.filter((r) => r.collected).reduce((s, r) => s + r.ngp_attributed, 0);
  const collectedShare = collectedNgp / totalAttributedNgp;

  console.log(`  Company CRR: ${crr.toFixed(2)}x   (baseline 1.94x)`);
  console.log(`  Total attributed NGP: RM${(totalAttributedNgp / 1_000_000).toFixed(2)}M   (baseline RM17.93M)`);
  console.log(`  Collected share of NGP: ${pct(collectedShare)}   (baseline 87.3%)`);

  const salesIds = dataset.employees.filter((e) => e.function === "Sales").map((e) => e.employee_id);
  const indiv = individualCrr(dataset, fin);
  const crrBySalesId = new Map(indiv.filter((r) => salesIds.includes(r.employee_id)).map((r) => [r.employee_id, r.crr]));
  const salesCrrValues = salesIds.map((id) => crrBySalesId.get(id) ?? 0);

  const pathologyRow = (key: "boxshifter" | "entertainment" | "consultant") =>
    dataset.pathologyLookup.find((p) => p.pathology === key)!;

  for (const key of ["boxshifter", "entertainment"] as const) {
    const emp = pathologyRow(key);
    const c = crrBySalesId.get(emp.employee_id) ?? 0;
    const rank = percentileRankBelow(salesCrrValues, c);
    console.log(
      `  ${key === "boxshifter" ? "Box-shifter" : "Entertainment rep"} CRR: ${c.toFixed(2)}x, ${(rank * 100).toFixed(0)}th percentile among Sales   (baseline ${key === "boxshifter" ? "1.26x, 20th pct" : "0.82x, 0th pct"})`
    );
  }

  // Uncredited consultant — legacy vs model, this deal's key role.
  const consultant = pathologyRow("consultant");
  const legacyConsultantTotal = legacy.filter((r) => r.employee_id === consultant.employee_id).reduce((s, r) => s + r.ngp_attributed, 0);
  const modelConsultantTotal = fin.filter((r) => r.employee_id === consultant.employee_id).reduce((s, r) => s + r.ngp_attributed, 0);
  const delta = (modelConsultantTotal - legacyConsultantTotal) / legacyConsultantTotal;
  console.log(
    `  Uncredited consultant: RM${(legacyConsultantTotal / 1000).toFixed(0)}k -> RM${(modelConsultantTotal / 1000).toFixed(0)}k (+${(delta * 100).toFixed(1)}%)   (baseline RM638k -> RM1,018k (+59.6%))`
  );

  console.log("\nNote: exact match to the baseline table is not expected to the decimal — see");
  console.log("Status_Log.md ('any control-flow change reshuffles the shared RNG stream').");
  console.log("What must hold: structural agreement — same sign, same order of magnitude, both");
  console.log("pathologies in the bottom tier of Sales CRR, consultant delta positive and large.");
}

main();
