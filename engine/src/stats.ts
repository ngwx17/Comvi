// Percentile-rank helpers — Dataset Design §4.1: thresholds are percentile
// rank within the Sales function, not fixed absolute values or stdev
// (unstable at ~10-person sample size).

/** Fraction of `values` strictly less than `value` (0..1). Matches pandas' `(series < x).mean()` used by run.py's own checks. */
export function percentileRankBelow(values: number[], value: number): number {
  if (values.length === 0) return 0;
  const below = values.filter((v) => v < value).length;
  return below / values.length;
}

/** Linear-interpolated quantile, matching pandas' default `Series.quantile`. */
export function quantile(values: number[], q: number): number {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/** 0-indexed rank (0 = lowest) among ascending-sorted values, ties broken by first occurrence. */
export function ascendingRank(values: number[], value: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.indexOf(value);
}
