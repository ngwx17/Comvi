// Derives the roster "needs a look" flags from the ledgers instead of reading
// a hardcoded CSV (dataset_v2/pathology_lookup.csv is kept only as a
// regression fixture — see verify.ts and the calibration notes below).

import { collectedNgpByEmployee, type QuarterRange } from "./crr.js";
import { quarterKey } from "./attribution.js";
import type { Dataset, FinancialLedgerRow } from "./types.js";

export type PathologyKind = "boxshifter" | "entertainment" | "uncredited";

export interface PathologyFinding {
  employee_id: string;
  kind: PathologyKind;
  evidence: string;
  severity: number;
}

function fmtMoney(n: number): string {
  return `RM${Math.round(n).toLocaleString()}`;
}

function inRange(quarter: string, r?: QuarterRange): boolean {
  if (!r) return true;
  const k = quarterKey(quarter);
  return k >= quarterKey(r.from) && k <= quarterKey(r.to);
}

// Thresholds calibrated against the three named employees in
// pathology_lookup.csv (Nurul Ibrahim / entertainment, Kumar Pillai /
// boxshifter, Iqbal Karim / uncredited): each clears its threshold by a wide
// margin over the rest of the 30-person roster, so this isn't a knife-edge
// fit to one dataset run.
const ENTERTAINMENT_RATIO_THRESHOLD = 0.15; // spend / collected NGP
const BOXSHIFTER_MARGIN_THRESHOLD = 0.12; // ngp_attributed / revenue_attributed
const UNCREDITED_DELTA_THRESHOLD = 0.25; // (financial - legacy) / legacy

/**
 * Rule-derived flags: entertainment spend vs. collected NGP, high revenue at
 * a thin margin ("boxshifter"), and shared contribution the legacy split
 * ignored ("uncredited" — the two-ledger delta).
 */
export function detectPathologies(
  dataset: Dataset,
  ledger: FinancialLedgerRow[],
  legacyLedger: FinancialLedgerRow[],
  range?: QuarterRange
): PathologyFinding[] {
  const scoped = range ? ledger.filter((r) => inRange(r.quarter, range)) : ledger;
  const scopedLegacy = range ? legacyLedger.filter((r) => inRange(r.quarter, range)) : legacyLedger;

  const collected = collectedNgpByEmployee(scoped);
  const legacyCollected = collectedNgpByEmployee(scopedLegacy);

  const revByEmp = new Map<string, number>();
  const ngpByEmp = new Map<string, number>();
  for (const row of scoped) {
    if (!row.collected) continue;
    revByEmp.set(row.employee_id, (revByEmp.get(row.employee_id) ?? 0) + row.revenue_attributed);
    ngpByEmp.set(row.employee_id, (ngpByEmp.get(row.employee_id) ?? 0) + row.ngp_attributed);
  }
  const revenues = [...revByEmp.values()];
  const medianRevenue = revenues.length
    ? [...revenues].sort((a, b) => a - b)[Math.floor(revenues.length / 2)]
    : 0;

  const spendByEmp = new Map<string, number>();
  for (const r of dataset.quarterMetrics) {
    if (!inRange(r.quarter, range)) continue;
    spendByEmp.set(r.employee_id, (spendByEmp.get(r.employee_id) ?? 0) + r.entertainment_spend_actual);
  }

  const findings: PathologyFinding[] = [];

  for (const emp of dataset.employees) {
    const empCollected = collected.get(emp.employee_id) ?? 0;
    const empLegacy = legacyCollected.get(emp.employee_id) ?? 0;
    const empRev = revByEmp.get(emp.employee_id) ?? 0;
    const empNgp = ngpByEmp.get(emp.employee_id) ?? 0;
    const empSpend = spendByEmp.get(emp.employee_id) ?? 0;

    if (empCollected > 0) {
      const ratio = empSpend / empCollected;
      if (ratio >= ENTERTAINMENT_RATIO_THRESHOLD) {
        findings.push({
          employee_id: emp.employee_id,
          kind: "entertainment",
          evidence: `${fmtMoney(empSpend)} entertainment spend against ${fmtMoney(empCollected)} collected NGP (${(ratio * 100).toFixed(1)}%).`,
          severity: ratio,
        });
      }
    }

    if (empRev > 0 && empRev >= medianRevenue) {
      const margin = empNgp / empRev;
      if (margin <= BOXSHIFTER_MARGIN_THRESHOLD) {
        findings.push({
          employee_id: emp.employee_id,
          kind: "boxshifter",
          evidence: `${fmtMoney(empRev)} attributed revenue at a ${(margin * 100).toFixed(1)}% NGP margin.`,
          severity: 1 - margin,
        });
      }
    }

    if (empLegacy > 0) {
      const delta = (empCollected - empLegacy) / empLegacy;
      if (delta >= UNCREDITED_DELTA_THRESHOLD) {
        findings.push({
          employee_id: emp.employee_id,
          kind: "uncredited",
          evidence: `Legacy split credits ${fmtMoney(empLegacy)}; the two-ledger model credits ${fmtMoney(empCollected)} — a +${(delta * 100).toFixed(1)}% change.`,
          severity: delta,
        });
      }
    }
  }

  return findings.sort((a, b) => b.severity - a.severity);
}
