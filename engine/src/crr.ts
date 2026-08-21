// Commercial Return Ratio — collected NGP attributed ÷ (fixed cost × years).
// CRR reads the FINANCIAL ledger only (Rulebook §1; Dataset Design §5.2) —
// never the recognition ledger. See kpi.ts for the recognition-ledger side.

import type { Dataset, Employee, FinancialLedgerRow } from "./types.js";

/** Dataset time span in years, derived from the distinct quarters actually present (not hardcoded). */
export function datasetYears(dataset: Dataset): number {
  const quarters = new Set(dataset.quarterMetrics.map((r) => r.quarter));
  return quarters.size / 4;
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

/** Individual CRR for every employee with at least one attributed deal. */
export function individualCrr(dataset: Dataset, ledger: FinancialLedgerRow[]): CrrResult[] {
  const years = datasetYears(dataset);
  const collected = collectedNgpByEmployee(ledger);
  const empById = new Map(dataset.employees.map((e) => [e.employee_id, e]));

  const results: CrrResult[] = [];
  for (const [employee_id, collectedNgp] of collected) {
    const emp = empById.get(employee_id);
    if (!emp) continue;
    const fixedCostAnnual = emp.fixed_cost_annual;
    results.push({ employee_id, collectedNgp, fixedCostAnnual, crr: collectedNgp / (fixedCostAnnual * years) });
  }
  return results;
}

/** Company CRR — total collected NGP attributed ÷ total fixed cost × years, across every employee (Handoff §2). */
export function companyCrr(dataset: Dataset, ledger: FinancialLedgerRow[]): number {
  const years = datasetYears(dataset);
  const totalCollectedNgp = ledger.filter((r) => r.collected).reduce((s, r) => s + r.ngp_attributed, 0);
  const totalFixedCost = dataset.employees.reduce((s, e) => s + e.fixed_cost_annual, 0);
  return totalCollectedNgp / (totalFixedCost * years);
}

/** Department CRR rollup — sums collected NGP and fixed cost within each department before dividing (not an average of individual CRRs). */
export function departmentCrr(dataset: Dataset, ledger: FinancialLedgerRow[]): Map<string, number> {
  const years = datasetYears(dataset);
  const empById = new Map(dataset.employees.map((e) => [e.employee_id, e]));
  const ngpByDept = new Map<string, number>();
  const costByDept = new Map<string, number>();

  for (const row of ledger) {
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

export function fixedCostAnnual(emp: Employee): number {
  return emp.base_salary + emp.benefits_cost + emp.training_cost + emp.entertainment_allowance;
}
