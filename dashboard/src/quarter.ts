// Local re-implementation of engine/src/attribution.ts's private quarterKey —
// that function isn't exported (it's an internal comparison helper), so the
// dashboard needs its own copy for the effective-from quarter picker.

export function quarterKey(quarter: string): number {
  const [year, q] = quarter.split('-Q')
  return Number(year) * 4 + Number(q)
}

export function quarterFromKey(key: number): string {
  const year = Math.floor((key - 1) / 4)
  const q = key - year * 4
  return `${year}-Q${q}`
}

export function nextQuarter(quarter: string): string {
  return quarterFromKey(quarterKey(quarter) + 1)
}

export function maxQuarter(quarters: string[]): string {
  return quarters.reduce((max, q) => (quarterKey(q) > quarterKey(max) ? q : max))
}
