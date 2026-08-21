// KPI attainment index — Rulebook §6.3, Dataset Design §5.
// attainment reads the RECOGNITION ledger; CRR (crr.ts) reads the financial
// ledger. These must never cross-wire (Dataset Design §5.2 — the highest-risk
// wiring decision in the build, because the failure is invisible).

import type { Dataset, KpiType, RecognitionLedgerRow, Role } from "./types.js";

/**
 * Gross-up factor per role (Rulebook §6.3) — the historical average number of
 * roles recognised per deal, computed over deals where that role appears in
 * the recognition ledger. Derived from the dataset, never hardcoded.
 */
export function grossUpFactors(recognitionLedger: RecognitionLedgerRow[]): Partial<Record<Role, number>> {
  const rolesByDeal = new Map<string, Set<Role>>();
  for (const row of recognitionLedger) {
    if (!rolesByDeal.has(row.deal_id)) rolesByDeal.set(row.deal_id, new Set());
    rolesByDeal.get(row.deal_id)!.add(row.role);
  }

  const sumByRole = new Map<Role, number>();
  const countByRole = new Map<Role, number>();
  for (const roles of rolesByDeal.values()) {
    for (const role of roles) {
      sumByRole.set(role, (sumByRole.get(role) ?? 0) + roles.size);
      countByRole.set(role, (countByRole.get(role) ?? 0) + 1);
    }
  }

  const out: Partial<Record<Role, number>> = {};
  for (const role of sumByRole.keys()) {
    out[role] = sumByRole.get(role)! / countByRole.get(role)!;
  }
  return out;
}

/** Recognised value (revenue or ngp) credited to one employee in one quarter, financial-KPI only. */
export function recognisedCreditByEmployeeQuarter(
  recognitionLedger: RecognitionLedgerRow[],
  kpiType: Extract<KpiType, "revenue" | "ngp">
): Map<string, number> {
  const field = kpiType === "revenue" ? "recognised_revenue" : "recognised_ngp";
  const out = new Map<string, number>();
  for (const row of recognitionLedger) {
    const key = `${row.employee_id}|${row.quarter}`;
    out.set(key, (out.get(key) ?? 0) + (row[field] as number));
  }
  return out;
}

/**
 * Attainment for one (employee, kpi_type, quarter). Only `revenue`/`ngp` are
 * gross-up-adjusted recognition-ledger figures (Rulebook §6.3); `collections`
 * and `non_financial` are out of scope here — see Dataset Design §5.2/§5.4.
 */
export function attainment(
  dataset: Dataset,
  recognitionLedger: RecognitionLedgerRow[],
  employeeId: string,
  kpiType: "revenue" | "ngp",
  quarter: string
): number | null {
  const emp = dataset.employees.find((e) => e.employee_id === employeeId);
  if (!emp) return null;
  const target = dataset.kpiTargets.find(
    (t) => t.employee_id === employeeId && t.kpi_type === kpiType && t.quarter === quarter
  );
  if (!target) return null;

  const factors = grossUpFactors(recognitionLedger);
  const factor = factors[emp.function] ?? 1;
  const credit = recognisedCreditByEmployeeQuarter(recognitionLedger, kpiType).get(`${employeeId}|${quarter}`) ?? 0;

  return credit / (target.approved_target * factor);
}
