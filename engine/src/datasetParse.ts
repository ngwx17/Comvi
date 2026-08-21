// Pure CSV-text -> Dataset parsing. No Node imports, so this half of
// loadDataset.ts can run in the browser dashboard too (Handoff Brief §1: one
// engine, no forked "dashboard version"). loadDataset.ts wraps this with disk
// reads for the Node verify scripts.
import { parseCsv, toBool, toNullableBool, toNullableString, toNumber } from "./csv.js";
import { resolveVersionForQuarter } from "./attribution.js";
import type {
  ContributionEvent,
  Dataset,
  Deal,
  DealTeamRow,
  Employee,
  KpiSchemeRow,
  KpiTargetRow,
  PathologyLookupRow,
  QuarterMetricRow,
} from "./types.js";

/** Raw CSV text per table name (no ".csv" suffix, no directory), e.g. `{ employees: "...", deals: "..." }`. */
export function datasetFromCsvTexts(files: Record<string, string>): Dataset {
  const read = (name: string) => parseCsv(files[name] ?? "");

  const employees: Employee[] = read("employees").map((r) => ({
    employee_id: r.employee_id,
    name: r.name,
    function: r.function as Employee["function"],
    department: r.department,
    comp_type: r.comp_type as Employee["comp_type"],
    base_salary: toNumber(r.base_salary),
    benefits_cost: toNumber(r.benefits_cost),
    training_cost: toNumber(r.training_cost),
    entertainment_allowance: toNumber(r.entertainment_allowance),
    manager_id: toNullableString(r.manager_id),
    fixed_cost_annual: toNumber(r.fixed_cost_annual),
  }));

  const deals: Deal[] = read("deals").map((r) => ({
    deal_id: r.deal_id,
    parent_account_id: r.parent_account_id,
    linked_deal_id: toNullableString(r.linked_deal_id),
    archetype: r.archetype as Deal["archetype"],
    close_quarter: r.close_quarter,
    revenue: toNumber(r.revenue),
    ngp_margin_pct: toNumber(r.ngp_margin_pct),
    ngp: toNumber(r.ngp),
    collection_lag_days: toNumber(r.collection_lag_days),
    collected_flag: toBool(r.collected_flag),
    consulting_scoping_involved: toNullableBool(r.consulting_scoping_involved),
    renewal_technical_touch_involved: toNullableBool(r.renewal_technical_touch_involved),
    has_ongoing_customization: toNullableBool(r.has_ongoing_customization),
    logged_hours_by_employee: r.logged_hours_by_employee ? JSON.parse(r.logged_hours_by_employee) : {},
    // Stamped at close (Rulebook §8.3). The dataset has never had a second
    // config version, so this backfills the same stamp every real close
    // event would have received; future governance edits (Section 8) append
    // a new ATTRIBUTION_VERSIONS entry instead of mutating this resolution.
    attribution_version: resolveVersionForQuarter(r.close_quarter).id,
  }));

  const dealTeam: DealTeamRow[] = read("deal_team").map((r) => ({
    deal_id: r.deal_id,
    role: r.role as DealTeamRow["role"],
    employee_id: r.employee_id,
  }));

  const events: ContributionEvent[] = read("logged_contribution_events").map((r) => ({
    deal_id: r.deal_id,
    employee_id: r.employee_id,
    event_type: r.event_type,
  }));

  const kpiScheme: KpiSchemeRow[] = read("employee_kpi_scheme").map((r) => ({
    employee_id: r.employee_id,
    kpi_type: r.kpi_type as KpiSchemeRow["kpi_type"],
    weight: toNumber(r.weight),
  }));

  const kpiTargets: KpiTargetRow[] = read("employee_kpi_target").map((r) => ({
    employee_id: r.employee_id,
    kpi_type: r.kpi_type as KpiTargetRow["kpi_type"],
    quarter: r.quarter,
    approved_target: toNumber(r.approved_target),
  }));

  const quarterMetrics: QuarterMetricRow[] = read("employee_quarter_metrics").map((r) => ({
    employee_id: r.employee_id,
    quarter: r.quarter,
    entertainment_spend_actual: toNumber(r.entertainment_spend_actual),
    commission_paid: toNumber(r.commission_paid),
    incentive_paid: toNumber(r.incentive_paid),
  }));

  const pathologyLookup: PathologyLookupRow[] = read("pathology_lookup").map((r) => ({
    pathology: r.pathology as PathologyLookupRow["pathology"],
    employee_id: r.employee_id,
    name: r.name,
  }));

  return { employees, deals, dealTeam, events, kpiScheme, kpiTargets, quarterMetrics, pathologyLookup };
}
