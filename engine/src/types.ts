// Domain types for the Glocomp Commercial Return Model engine.
// Field names mirror dataset_v2/*.csv columns (Dataset_Design_v1.md).

export type Archetype = "new_logo" | "renewal_upsell" | "project_delivery";

export type Role =
  | "Sales"
  | "Sales Support"
  | "Product Management"
  | "Consulting"
  | "Delivery";

export type KpiType = "revenue" | "ngp" | "collections" | "non_financial";

export interface Employee {
  employee_id: string;
  name: string;
  function: Role;
  department: string;
  comp_type: "bonus-based" | "commission-based";
  base_salary: number;
  benefits_cost: number;
  training_cost: number;
  entertainment_allowance: number;
  manager_id: string | null;
  fixed_cost_annual: number;
}

export interface Deal {
  deal_id: string;
  parent_account_id: string;
  linked_deal_id: string | null;
  archetype: Archetype;
  close_quarter: string;
  revenue: number;
  ngp_margin_pct: number;
  ngp: number;
  collection_lag_days: number;
  collected_flag: boolean;
  consulting_scoping_involved: boolean | null;
  renewal_technical_touch_involved: boolean | null;
  has_ongoing_customization: boolean | null;
  logged_hours_by_employee: Record<string, number>;
  /** Attribution config version stamped at close (Rulebook §8.3) — fixed forever, never re-resolved from "current" config. */
  attribution_version: string;
}

export interface DealTeamRow {
  deal_id: string;
  role: Role;
  employee_id: string;
}

export interface ContributionEvent {
  deal_id: string;
  employee_id: string;
  event_type: string;
}

export interface KpiSchemeRow {
  employee_id: string;
  kpi_type: KpiType;
  weight: number;
}

export interface KpiTargetRow {
  employee_id: string;
  kpi_type: KpiType;
  quarter: string;
  approved_target: number;
}

export interface QuarterMetricRow {
  employee_id: string;
  quarter: string;
  entertainment_spend_actual: number;
  commission_paid: number;
  incentive_paid: number;
}

export interface PathologyLookupRow {
  pathology: "entertainment" | "boxshifter" | "consultant";
  employee_id: string;
  name: string;
}

export interface Dataset {
  employees: Employee[];
  deals: Deal[];
  dealTeam: DealTeamRow[];
  events: ContributionEvent[];
  kpiScheme: KpiSchemeRow[];
  kpiTargets: KpiTargetRow[];
  quarterMetrics: QuarterMetricRow[];
  pathologyLookup: PathologyLookupRow[];
}

/** One row of a financial or legacy ledger — split-crediting, sums to deal value. */
export interface FinancialLedgerRow {
  deal_id: string;
  employee_id: string;
  role: Role;
  ngp_attributed: number;
  revenue_attributed: number;
  quarter: string;
  collected: boolean;
}

/** One row of the recognition ledger — full-value crediting, no sum constraint. */
export interface RecognitionLedgerRow {
  deal_id: string;
  employee_id: string;
  role: Role;
  recognised_revenue: number;
  recognised_ngp: number;
  quarter: string;
}
