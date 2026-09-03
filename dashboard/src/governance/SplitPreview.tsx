import { allocateLargestRemainder } from '@engine/attribution.js'
import type { Role } from '@engine/types.js'
import { ALL_ROLES } from '../archetypeKeys'

function fmtMoney(n: number): string {
  return `RM${Math.round(n).toLocaleString()}`
}

/** Before/after diff of an illustrative deal's split — current version vs. the edited draft. */
export function SplitPreview({
  currentWeights,
  draftWeights,
  amount,
}: {
  currentWeights: Partial<Record<Role, number>>
  draftWeights: Partial<Record<Role, number>>
  amount: number
}) {
  let draftSplit: Partial<Record<Role, number>> | null = null
  let error: string | null = null
  try {
    draftSplit = allocateLargestRemainder(amount, draftWeights)
  } catch (e) {
    error = e instanceof Error ? e.message : String(e)
  }

  let currentSplit: Partial<Record<Role, number>> = {}
  try {
    currentSplit = allocateLargestRemainder(amount, currentWeights)
  } catch {
    currentSplit = {}
  }

  if (error || !draftSplit) {
    return <p className="error-text">Can't preview: {error ?? 'no active roles'}</p>
  }

  return (
    <div className="split-preview">
      <p className="split-preview-caption">On an illustrative {fmtMoney(amount)} deal</p>
      {ALL_ROLES.map((role) => {
        const before = currentSplit[role] ?? 0
        const after = draftSplit![role] ?? 0
        const delta = after - before
        const tone = delta > 0.5 ? 'good' : delta < -0.5 ? 'bad' : 'dim'
        return (
          <div className="split-preview-row" key={role}>
            <span className="split-preview-role">{role}</span>
            <span className="is-numeric">{fmtMoney(after)}</span>
            <span className={`is-numeric split-preview-delta split-preview-delta-${tone}`}>
              {delta > 0.5 ? '↑ +' : delta < -0.5 ? '↓ ' : ''}
              {Math.abs(delta) > 0.5 ? fmtMoney(delta) : '—'}
            </span>
          </div>
        )
      })}
    </div>
  )
}
