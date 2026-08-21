// Ledger construction — Rulebook §1, §6. Re-derives both ledgers from raw
// deal/team/event tables (does not trust any precomputed ngp_attributed
// column — Handoff Brief §2: "matching a pre-existing column proves nothing").

import {
  LEGACY_ATTRIBUTION,
  RECOGNISED_DEFAULT,
  allocateLargestRemainder,
  attributionKey,
  splitPoolByHours,
  versionById,
} from "./attribution.js";
import type {
  ContributionEvent,
  Deal,
  DealTeamRow,
  FinancialLedgerRow,
  RecognitionLedgerRow,
  Role,
} from "./types.js";

function teamByDeal(dealTeam: DealTeamRow[]): Map<string, Partial<Record<Role, string>>> {
  const map = new Map<string, Partial<Record<Role, string>>>();
  for (const row of dealTeam) {
    if (!map.has(row.deal_id)) map.set(row.deal_id, {});
    map.get(row.deal_id)![row.role] = row.employee_id;
  }
  return map;
}

/** Financial ledger — split crediting, sums to exactly the deal's NGP/revenue (Rulebook §1). */
export function buildFinancialLedger(deals: Deal[], dealTeam: DealTeamRow[]): FinancialLedgerRow[] {
  const teams = teamByDeal(dealTeam);
  const rows: FinancialLedgerRow[] = [];

  for (const d of deals) {
    const team = teams.get(d.deal_id) ?? {};
    const triggerFlag =
      d.archetype === "renewal_upsell" ? d.renewal_technical_touch_involved : d.consulting_scoping_involved;
    // Weights come from the version STAMPED on the deal at close (Rulebook
    // §8.3), never from "whatever ATTRIBUTION_VERSIONS currently ends with" —
    // a later governance edit must not reach back and change this deal's split.
    const weights = versionById(d.attribution_version).table[attributionKey(d.archetype, triggerFlag)];
    const ngpByRole = allocateLargestRemainder(d.ngp, weights);
    const revByRole = allocateLargestRemainder(d.revenue, weights);

    for (const role of Object.keys(ngpByRole) as Role[]) {
      const ngpAmt = ngpByRole[role]!;
      const revAmt = revByRole[role]!;
      if (role === "Delivery") {
        const perNgp = splitPoolByHours(ngpAmt, d.logged_hours_by_employee);
        const perRev = splitPoolByHours(revAmt, d.logged_hours_by_employee);
        for (const eid of Object.keys(perNgp)) {
          rows.push({
            deal_id: d.deal_id,
            employee_id: eid,
            role,
            ngp_attributed: perNgp[eid],
            revenue_attributed: perRev[eid],
            quarter: d.close_quarter,
            collected: d.collected_flag,
          });
        }
      } else {
        const eid = team[role];
        if (!eid) continue;
        rows.push({
          deal_id: d.deal_id,
          employee_id: eid,
          role,
          ngp_attributed: ngpAmt,
          revenue_attributed: revAmt,
          quarter: d.close_quarter,
          collected: d.collected_flag,
        });
      }
    }
  }
  return rows;
}

/** Status-quo counterfactual ledger (Rulebook §3) — ignores the trigger flags entirely. */
export function buildLegacyLedger(deals: Deal[], dealTeam: DealTeamRow[]): FinancialLedgerRow[] {
  const teams = teamByDeal(dealTeam);
  const rows: FinancialLedgerRow[] = [];

  for (const d of deals) {
    const team = teams.get(d.deal_id) ?? {};
    const weights = LEGACY_ATTRIBUTION[d.archetype];
    const ngpByRole = allocateLargestRemainder(d.ngp, weights);

    for (const role of Object.keys(ngpByRole) as Role[]) {
      const ngpAmt = ngpByRole[role]!;
      if (role === "Delivery") {
        const perNgp = splitPoolByHours(ngpAmt, d.logged_hours_by_employee);
        for (const eid of Object.keys(perNgp)) {
          rows.push({
            deal_id: d.deal_id,
            employee_id: eid,
            role,
            ngp_attributed: perNgp[eid],
            revenue_attributed: NaN, // legacy ledger tracks NGP only (Dataset Design)
            quarter: d.close_quarter,
            collected: d.collected_flag,
          });
        }
      } else {
        const eid = team[role];
        if (!eid) continue;
        rows.push({
          deal_id: d.deal_id,
          employee_id: eid,
          role,
          ngp_attributed: ngpAmt,
          revenue_attributed: NaN,
          quarter: d.close_quarter,
          collected: d.collected_flag,
        });
      }
    }
  }
  return rows;
}

/**
 * Recognition ledger — full-value crediting with a materiality gate (Rulebook
 * §6.1, §6.2). Reads the raw `events` table for the gate; never reads the
 * financial ledger (Dataset Design §5.2 — the wiring risk this guards against).
 */
export function buildRecognitionLedger(
  deals: Deal[],
  dealTeam: DealTeamRow[],
  events: ContributionEvent[]
): RecognitionLedgerRow[] {
  const teams = teamByDeal(dealTeam);
  const eventsByDeal = new Map<string, Set<string>>();
  for (const e of events) {
    if (!eventsByDeal.has(e.deal_id)) eventsByDeal.set(e.deal_id, new Set());
    eventsByDeal.get(e.deal_id)!.add(e.employee_id);
  }

  const rows: RecognitionLedgerRow[] = [];
  for (const d of deals) {
    const team = teams.get(d.deal_id) ?? {};
    const triggerFlag =
      d.archetype === "renewal_upsell" ? d.renewal_technical_touch_involved : d.consulting_scoping_involved;
    const key = attributionKey(d.archetype, triggerFlag);
    const recognised: Role[] = [...RECOGNISED_DEFAULT[key]];

    const eventEmployees = eventsByDeal.get(d.deal_id) ?? new Set<string>();
    // Sales / Product Management on project_delivery are materiality-gated
    // (Rulebook §6.2 v2 revision): named on the team AND a logged event.
    if (d.archetype === "project_delivery") {
      for (const role of ["Sales", "Product Management"] as Role[]) {
        const eid = team[role];
        if (eid && eventEmployees.has(eid)) recognised.push(role);
      }
    }

    for (const role of recognised) {
      if (role === "Delivery") {
        for (const eid of Object.keys(d.logged_hours_by_employee)) {
          rows.push({
            deal_id: d.deal_id,
            employee_id: eid,
            role,
            recognised_revenue: d.revenue,
            recognised_ngp: d.ngp,
            quarter: d.close_quarter,
          });
        }
      } else {
        const eid = team[role];
        if (!eid) continue;
        rows.push({
          deal_id: d.deal_id,
          employee_id: eid,
          role,
          recognised_revenue: d.revenue,
          recognised_ngp: d.ngp,
          quarter: d.close_quarter,
        });
      }
    }
  }
  return rows;
}
