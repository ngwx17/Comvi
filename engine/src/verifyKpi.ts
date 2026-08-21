// Hand-verification of kpi.ts (Rulebook §6.3) — the KPI attainment / gross-up
// factor was flagged in Status_Log.md as implemented but never independently
// checked against a traced example, unlike the six CRR numbers in verify.ts.
//
// Method: rebuild the recognition ledger from raw CSVs (buildRecognitionLedger
// is already independently verified in verify.ts's §3.1 wiring check), then
// RE-IMPLEMENT the gross-up factor and attainment arithmetic here from
// scratch — without calling grossUpFactors()/attainment() from kpi.ts — and
// assert the two agree. Prints every deal that feeds the traced employee's
// credit and the traced role's gross-up factor so the numbers can be checked
// by hand against dataset_v2/*.csv. Run with `npm run verify:kpi`.

import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { loadDataset } from "./loadDataset.js";
import { buildRecognitionLedger } from "./ledgers.js";
import { attainment, grossUpFactors } from "./kpi.js";
import type { Role } from "./types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATASET_DIR = join(__dirname, "..", "..", "dataset_v2");

const EMPLOYEE_ID = "EMP-001";
const KPI_TYPE = "ngp" as const;
const QUARTER = "2024-Q1";

const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function main() {
  const dataset = loadDataset(DATASET_DIR);
  const rec = buildRecognitionLedger(dataset.deals, dataset.dealTeam, dataset.events);
  const emp = dataset.employees.find((e) => e.employee_id === EMPLOYEE_ID)!;
  const role = emp.function;
  let ok = true;
  const check = (label: string, pass: boolean) => {
    console.log(`  [${pass ? "PASS" : "FAIL"}] ${label}`);
    if (!pass) ok = false;
  };

  console.log(`Tracing: ${EMPLOYEE_ID} (${emp.name}, function=${role}), kpi_type=${KPI_TYPE}, quarter=${QUARTER}\n`);

  // --- Step 1: hand-trace the credit numerator -----------------------------
  // Every recognition-ledger row for this employee in this quarter, on the
  // ngp field, full-value-credited per Rulebook §6.1 (never split).
  const creditRows = rec.filter((r) => r.employee_id === EMPLOYEE_ID && r.quarter === QUARTER);
  console.log(`Step 1 — deals crediting ${EMPLOYEE_ID} in ${QUARTER} (recognition ledger, full deal NGP each):`);
  let handCredit = 0;
  for (const row of creditRows) {
    console.log(`  ${row.deal_id}  role=${row.role}  recognised_ngp=RM${fmt(row.recognised_ngp)}`);
    handCredit += row.recognised_ngp;
  }
  console.log(`  Sum (hand): RM${fmt(handCredit)}\n`);

  // --- Step 2: hand-trace the gross-up factor denominator/numerator --------
  // Historical average number of roles recognised per deal, over deals where
  // `role` appears in the recognition ledger (Rulebook §6.3) — reimplemented
  // directly from the ledger rows, not by calling grossUpFactors().
  const rolesByDeal = new Map<string, Set<Role>>();
  for (const row of rec) {
    if (!rolesByDeal.has(row.deal_id)) rolesByDeal.set(row.deal_id, new Set());
    rolesByDeal.get(row.deal_id)!.add(row.role);
  }
  let roleDealCount = 0;
  let roleCountSum = 0;
  console.log(`Step 2 — deals where role="${role}" appears in the recognition ledger (first 10 shown):`);
  let shown = 0;
  for (const [dealId, roles] of rolesByDeal) {
    if (!roles.has(role)) continue;
    roleDealCount++;
    roleCountSum += roles.size;
    if (shown < 10) {
      console.log(`  ${dealId}  roles recognised=${roles.size} {${[...roles].join(", ")}}`);
      shown++;
    }
  }
  if (roleDealCount > 10) console.log(`  ... (${roleDealCount - 10} more deals)`);
  const handFactor = roleCountSum / roleDealCount;
  console.log(
    `  Sum of roles-recognised across ${roleDealCount} deals = ${roleCountSum}  =>  factor (hand) = ${roleCountSum}/${roleDealCount} = ${handFactor.toFixed(6)}\n`
  );

  // --- Step 3: hand-trace the target and final attainment ------------------
  const target = dataset.kpiTargets.find(
    (t) => t.employee_id === EMPLOYEE_ID && t.kpi_type === KPI_TYPE && t.quarter === QUARTER
  )!;
  const handGrossedTarget = target.approved_target * handFactor;
  const handAttainment = handCredit / handGrossedTarget;
  console.log(`Step 3 — attainment:`);
  console.log(`  approved_target = RM${fmt(target.approved_target)}`);
  console.log(`  grossed-up target = target * factor = RM${fmt(target.approved_target)} * ${handFactor.toFixed(6)} = RM${fmt(handGrossedTarget)}`);
  console.log(`  attainment (hand) = credit / grossed-up target = RM${fmt(handCredit)} / RM${fmt(handGrossedTarget)} = ${handAttainment.toFixed(6)}\n`);

  // --- Step 4: compare against kpi.ts's own functions -----------------------
  const engineFactors = grossUpFactors(rec);
  const engineFactor = engineFactors[role]!;
  const engineAttainment = attainment(dataset, rec, EMPLOYEE_ID, KPI_TYPE, QUARTER)!;

  console.log("=== Comparison: hand-trace vs kpi.ts ===");
  check(`gross-up factor for ${role} matches (hand ${handFactor.toFixed(6)} vs engine ${engineFactor.toFixed(6)})`, Math.abs(handFactor - engineFactor) < 1e-9);
  check(
    `attainment matches (hand ${handAttainment.toFixed(6)} vs engine ${engineAttainment.toFixed(6)})`,
    Math.abs(handAttainment - engineAttainment) < 1e-9
  );

  // --- Step 5: sanity checks on the mechanism itself ------------------------
  // Recognition credit must never be split — every crediting row for this
  // employee/quarter equals the full deal NGP, never a fraction of it.
  const allFullValue = creditRows.every((row) => {
    const deal = dataset.deals.find((d) => d.deal_id === row.deal_id)!;
    return Math.abs(row.recognised_ngp - deal.ngp) < 0.005;
  });
  check("every credited row is the FULL deal NGP, not a split (Rulebook §6.1)", allFullValue);

  // Gross-up factor must be >= 1 whenever any deal recognises more than one
  // role — a factor < 1 would mean targets get easier under sharing, which
  // contradicts the point of grossing up.
  check(`gross-up factor >= 1 (${handFactor.toFixed(6)})`, handFactor >= 1);

  console.log(`\n${ok ? "ALL CHECKS PASSED" : "SOME CHECKS FAILED"}`);
  if (!ok) process.exitCode = 1;
}

main();
