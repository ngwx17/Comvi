// Attribution mechanics — Rulebook §3, §4, §5, §7.
// Ported from generator_v2/attribution.py and config.py. This module is the
// single source of truth for the calculation engine (Handoff Brief §1); the
// Python generator's copy is reference-only and must not be extended.

import type { Archetype, Role } from "./types.js";

/** Raw weights (Rulebook §7). Stored, never hand-normalised — shares are DERIVED on read. */
export const ATTRIBUTION: Record<string, Partial<Record<Role, number>>> = {
  "new_logo:false": { Sales: 55, "Sales Support": 30, "Product Management": 10, Consulting: 5 },
  "new_logo:true": { Sales: 45, "Sales Support": 20, "Product Management": 10, Consulting: 25 },
  "renewal_upsell:false": { Sales: 85, "Product Management": 15, "Sales Support": 0, Consulting: 0 },
  "renewal_upsell:true": { Sales: 70, "Product Management": 15, "Sales Support": 10, Consulting: 5 },
  "project_delivery:false": {
    Delivery: 50,
    Consulting: 30,
    Sales: 10,
    "Product Management": 5,
    "Sales Support": 5,
  },
};

/** Status-quo counterfactual (Rulebook §3; generate.py build_legacy_ledger). */
export const LEGACY_ATTRIBUTION: Record<Archetype, Partial<Record<Role, number>>> = {
  new_logo: { Sales: 55, "Sales Support": 30, "Product Management": 10, Consulting: 5 },
  renewal_upsell: { Sales: 70, "Product Management": 15, "Sales Support": 10, Consulting: 5 },
  project_delivery: ATTRIBUTION["project_delivery:false"],
};

/** Roles recognised by default per archetype/trigger (Rulebook §6.2). */
export const RECOGNISED_DEFAULT: Record<string, Role[]> = {
  "new_logo:false": ["Sales", "Sales Support", "Product Management"],
  "new_logo:true": ["Sales", "Sales Support", "Product Management", "Consulting"],
  "renewal_upsell:false": ["Sales", "Product Management"],
  "renewal_upsell:true": ["Sales", "Product Management", "Sales Support", "Consulting"],
  "project_delivery:false": ["Delivery", "Consulting", "Sales Support"],
};

/** The trigger flag that selects an archetype's variant, per Rulebook §3/§4. Delivery has one flat variant. */
export function attributionKey(archetype: Archetype, triggerFlag: boolean | null): string {
  if (archetype === "project_delivery") return "project_delivery:false";
  return `${archetype}:${Boolean(triggerFlag)}`;
}

/**
 * Effective-dated attribution config versions (Rulebook §8.3). A deal is
 * stamped with a version ID at close and keeps that stamp forever — later
 * versions apply forward-only, never rewriting a closed deal's weights.
 *
 * `effectiveFrom` is a close_quarter string ("YYYY-QN"); a version applies to
 * every quarter >= effectiveFrom, up to the next version's effectiveFrom.
 * The dataset has only ever had one config, so today there is one entry —
 * adding a governance edit (Section 7/8) means appending a new version here
 * with a later effectiveFrom, never mutating this one or `ATTRIBUTION`.
 */
export interface AttributionConfigVersion {
  id: string;
  effectiveFrom: string;
  table: Record<string, Partial<Record<Role, number>>>;
}

export const ATTRIBUTION_VERSIONS: AttributionConfigVersion[] = [
  { id: "v1_2023Q1", effectiveFrom: "2023-Q1", table: ATTRIBUTION },
];

/** Sortable integer key for a "YYYY-QN" quarter string — year * 4 + quarter number. */
export function quarterKey(quarter: string): number {
  const [year, q] = quarter.split("-Q");
  return Number(year) * 4 + Number(q);
}

export function quarterFromKey(key: number): string {
  const year = Math.floor((key - 1) / 4);
  const q = key - year * 4;
  return `${year}-Q${q}`;
}

export function nextQuarter(quarter: string): string {
  return quarterFromKey(quarterKey(quarter) + 1);
}

export function maxQuarter(quarters: string[]): string {
  return quarters.reduce((max, q) => (quarterKey(q) > quarterKey(max) ? q : max));
}

/** The version in effect for a deal closing in `quarter` — the latest version whose effectiveFrom is <= quarter. */
export function resolveVersionForQuarter(quarter: string): AttributionConfigVersion {
  const q = quarterKey(quarter);
  const candidates = ATTRIBUTION_VERSIONS.filter((v) => quarterKey(v.effectiveFrom) <= q);
  if (candidates.length === 0) {
    throw new Error(`no attribution config version is effective for quarter ${quarter}`);
  }
  return candidates.reduce((latest, v) => (quarterKey(v.effectiveFrom) > quarterKey(latest.effectiveFrom) ? v : latest));
}

/** Look up a stamped version by ID (the version recorded on a Deal at close) — never falls back to "current". */
export function versionById(id: string): AttributionConfigVersion {
  const v = ATTRIBUTION_VERSIONS.find((v) => v.id === id);
  if (!v) throw new Error(`unknown attribution config version: ${id}`);
  return v;
}

/** The latest registered version by effectiveFrom — the live default a governance edit form seeds from. */
export function currentVersion(): AttributionConfigVersion {
  return ATTRIBUTION_VERSIONS.reduce((latest, v) =>
    quarterKey(v.effectiveFrom) > quarterKey(latest.effectiveFrom) ? v : latest
  );
}

/**
 * Register a new governance-edited config version (Rulebook §8.3). Forward-
 * only is enforced structurally here, not just by UI convention: a version
 * whose effectiveFrom does not strictly follow every existing version is
 * rejected, so it is impossible to register something that would reach back
 * and change a closed deal's stamp resolution.
 */
export function addAttributionVersion(v: AttributionConfigVersion): void {
  if (ATTRIBUTION_VERSIONS.some((existing) => existing.id === v.id)) {
    throw new Error(`attribution config version id already exists: ${v.id}`);
  }
  const latest = currentVersion();
  if (quarterKey(v.effectiveFrom) <= quarterKey(latest.effectiveFrom)) {
    throw new Error(
      `new attribution config version must be effective strictly after ${latest.effectiveFrom} (forward-only, Rulebook §8.3), got ${v.effectiveFrom}`
    );
  }
  ATTRIBUTION_VERSIONS.push(v);
}

/** Raw weights -> effective shares summing to exactly 1.0. Weight-0 (or absent) roles drop out — this is how the role-toggle (Rulebook §7) works for free. */
export function normaliseWeights(weights: Partial<Record<Role, number>>): Partial<Record<Role, number>> {
  const active = Object.entries(weights).filter(([, w]) => (w ?? 0) > 0) as [Role, number][];
  const total = active.reduce((s, [, w]) => s + w, 0);
  if (total <= 0) throw new Error("attribution weights sum to zero");
  const out: Partial<Record<Role, number>> = {};
  for (const [role, w] of active) out[role] = w / total;
  return out;
}

/**
 * Split `amount` across roles so the parts sum to `amount` EXACTLY (to the
 * cent). Round every share down, then hand leftover cents to the roles with
 * the largest fractional remainders — standard largest-remainder apportionment.
 * Ported from attribution.py's Decimal-based implementation; integer cents
 * substitute for Decimal to avoid a bignum dependency while keeping exact
 * cent arithmetic (float amount * 100 rounded to nearest int).
 */
export function allocateLargestRemainder(
  amount: number,
  weights: Partial<Record<Role, number>>
): Partial<Record<Role, number>> {
  const shares = normaliseWeights(weights);
  const totalCents = Math.round(amount * 100);

  const exactCents: [Role, number][] = Object.entries(shares).map(([role, s]) => [
    role as Role,
    totalCents * (s as number),
  ]);
  const flooredCents: Record<Role, number> = {} as Record<Role, number>;
  for (const [role, exact] of exactCents) flooredCents[role] = Math.floor(exact);

  const allocated = Object.values(flooredCents).reduce((a, b) => a + b, 0);
  let leftover = totalCents - allocated;

  const order = [...exactCents]
    .map(([role, exact]) => ({ role, remainder: exact - flooredCents[role] }))
    .sort((a, b) => b.remainder - a.remainder || (a.role < b.role ? -1 : 1));

  const outCents: Record<Role, number> = { ...flooredCents };
  for (let i = 0; leftover > 0; i++, leftover--) {
    outCents[order[i % order.length].role] += 1;
  }

  const out: Partial<Record<Role, number>> = {};
  for (const role of Object.keys(outCents) as Role[]) out[role] = outCents[role] / 100;

  const sumOut = Object.values(out).reduce((a, b) => (a ?? 0) + (b ?? 0), 0);
  if (Math.abs((sumOut ?? 0) - totalCents / 100) > 0.005) {
    throw new Error(`allocation did not close: ${sumOut} vs ${totalCents / 100}`);
  }
  return out;
}

/** Delivery pool split by logged hours (Rulebook §5.1) — attribute by measurement where effort is observable. */
export function splitPoolByHours(
  poolAmount: number,
  hoursByEmployee: Record<string, number>
): Record<string, number> {
  const total = Object.values(hoursByEmployee).reduce((a, b) => a + b, 0);
  if (!hoursByEmployee || Object.keys(hoursByEmployee).length === 0 || total <= 0) {
    throw new Error("delivery deal has no logged hours");
  }
  // Reuse the same largest-remainder machinery, keyed by employee_id instead of Role.
  const weights = hoursByEmployee as unknown as Partial<Record<Role, number>>;
  return allocateLargestRemainder(poolAmount, weights) as unknown as Record<string, number>;
}
