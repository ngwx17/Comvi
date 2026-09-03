// Commercial Return Ratio — collected NGP attributed ÷ (fixed cost × years).
// CRR reads the FINANCIAL ledger only (Rulebook §1; Dataset Design §5.2) —
// never the recognition ledger. See kpi.ts for the recognition-ledger side.

import { quarterKey } from "./attribution.js";
import type { Dataset, FinancialLedgerRow } from "./types.js";

/** An inclusive "YYYY-QN" quarter span, e.g. the period switcher's selected range. */
export interface QuarterRange {
  from: string;
  to: string;
}

/** Number of quarters spanned by a range, inclusive of both ends. */
export function quartersInRange(r: QuarterRange): number {
  return quarterKey(r.to) - quarterKey(r.from) + 1;
}

function inRange(quarter: string, r?: QuarterRange): boolean {
  if (!r) return true;
  const k = quarterKey(quarter);
  return k >= quarterKey(r.from) && k <= quarterKey(r.to);
}

/** Dataset time span in years, derived from the distinct quarters actually present (not hardcoded). */
export function datasetYears(dataset: Dataset): number {
  const quarters = new Set(dataset.quarterMetrics.map((r) => r.quarter));
  return quarters.size / 4;
}

/** Years to prorate cost over: the given range if present, else the dataset's full span. */
function yearsFor(dataset: Dataset, range?: QuarterRange): number {
  return range ? quartersInRange(range) / 4 : datasetYears(dataset);
}

export interface CrrResult {
  employee_id: string;
  collectedNgp: number;
  fixedCostAnnual: number;
  crr: number;
}

/** Collected NGP attributed per employee, financial ledger only. */
export function collectedNgpByEmployee(ledger: FinancialLedgerRow[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const row of ledger) {
    if (!row.collected) continue;
    out.set(row.employee_id, (out.get(row.employee_id) ?? 0) + row.ngp_attributed);
  }
  return out;
}

/**
 * Individual CRR for every employee on the roster, not just those with an
 * attributed deal — a cost-efficiency dashboard should show the zero-NGP
 * case at 0.00x rather than omit the person entirely.
 */
export function individualCrr(dataset: Dataset, ledger: FinancialLedgerRow[], range?: QuarterRange): CrrResult[] {
  const years = yearsFor(dataset, range);
  const scoped = range ? ledger.filter((r) => inRange(r.quarter, range)) : ledger;
  const collected = collectedNgpByEmployee(scoped);

  const results: CrrResult[] = [];
  for (const emp of dataset.employees) {
    const collectedNgp = collected.get(emp.employee_id) ?? 0;
    const fixedCostAnnual = emp.fixed_cost_annual;
    results.push({ employee_id: emp.employee_id, collectedNgp, fixedCostAnnual, crr: collectedNgp / (fixedCostAnnual * years) });
  }
  return results;
}

/** Company CRR — total collected NGP attributed ÷ total fixed cost × years, across every employee (Handoff §2). */
export function companyCrr(dataset: Dataset, ledger: FinancialLedgerRow[], range?: QuarterRange): number {
  const years = yearsFor(dataset, range);
  const scoped = range ? ledger.filter((r) => inRange(r.quarter, range)) : ledger;
  const totalCollectedNgp = scoped.filter((r) => r.collected).reduce((s, r) => s + r.ngp_attributed, 0);
  const totalFixedCost = dataset.employees.reduce((s, e) => s + e.fixed_cost_annual, 0);
  return totalCollectedNgp / (totalFixedCost * years);
}

/** Department CRR rollup — sums collected NGP and fixed cost within each department before dividing (not an average of individual CRRs). */
export function departmentCrr(dataset: Dataset, ledger: FinancialLedgerRow[], range?: QuarterRange): Map<string, number> {
  const years = yearsFor(dataset, range);
  const scoped = range ? ledger.filter((r) => inRange(r.quarter, range)) : ledger;
  const empById = new Map(dataset.employees.map((e) => [e.employee_id, e]));
  const ngpByDept = new Map<string, number>();
  const costByDept = new Map<string, number>();

  for (const row of scoped) {
    if (!row.collected) continue;
    const emp = empById.get(row.employee_id);
    if (!emp) continue;
    ngpByDept.set(emp.department, (ngpByDept.get(emp.department) ?? 0) + row.ngp_attributed);
  }
  for (const emp of dataset.employees) {
    costByDept.set(emp.department, (costByDept.get(emp.department) ?? 0) + emp.fixed_cost_annual);
  }

  const out = new Map<string, number>();
  for (const dept of costByDept.keys()) {
    out.set(dept, (ngpByDept.get(dept) ?? 0) / (costByDept.get(dept)! * years));
  }
  return out;
}
