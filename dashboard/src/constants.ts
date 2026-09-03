// Shared display constants — the target ratio and scale ceiling are business
// decisions, not magic literals scattered through the views (github.md
// "Design tokens" §Tone colouring).
import type { QuarterRange } from '@engine/crr.js'
import { maxQuarter, quarterKey } from '@engine/attribution.js'

export const TARGET_CRR = 2.5
export const SCALE_CEILING = 4.0

export type Tone = 'good' | 'accent' | 'bad'

/** at/above target -> good, at/above 1.0x -> accent-bright, below 1.0x -> bad. */
export function toneFor(crr: number): Tone {
  if (crr >= TARGET_CRR) return 'good'
  if (crr >= 1) return 'accent'
  return 'bad'
}

export type PeriodId = 'q' | 'h' | 'fy' | 'all'

export interface PeriodOption {
  id: PeriodId
  label: string
  range: QuarterRange
}

function prevQuarter(quarter: string): string {
  const [year, qn] = quarter.split('-Q').map(Number)
  return qn === 1 ? `${year - 1}-Q4` : `${year}-Q${qn - 1}`
}

function rangeOfSpan(latest: string, span: number): QuarterRange {
  let from = latest
  for (let i = 1; i < span; i++) from = prevQuarter(from)
  return { from, to: latest }
}

/**
 * Builds the four period options against the quarters actually present in
 * the dataset — the spec's illustrative labels ("2025-Q4") assume data this
 * dataset doesn't have, so labels are derived from the real latest quarter.
 */
export function buildPeriodOptions(quartersPresent: string[]): PeriodOption[] {
  if (quartersPresent.length === 0) return []
  const latest = maxQuarter(quartersPresent)
  const earliest = quartersPresent.reduce((min, q) => (quarterKey(q) < quarterKey(min) ? q : min))
  const [latestYear, latestQ] = latest.split('-Q').map(Number)
  const half = latestQ <= 2 ? 1 : 2

  return [
    { id: 'all', label: 'All time', range: { from: earliest, to: latest } },
    { id: 'q', label: latest, range: rangeOfSpan(latest, 1) },
    { id: 'h', label: `H${half} ${latestYear}`, range: rangeOfSpan(latest, 2) },
    { id: 'fy', label: `FY${latestYear}`, range: rangeOfSpan(latest, 4) },
  ]
}

/** The preceding range of equal length — for the "vs prior period" delta chip. */
export function priorRange(range: QuarterRange): QuarterRange {
  const span = quarterKey(range.to) - quarterKey(range.from) + 1
  const to = prevQuarter(range.from)
  let from = to
  for (let i = 1; i < span; i++) from = prevQuarter(from)
  return { from, to }
}
