import { allocateLargestRemainder, normaliseWeights } from '@engine/attribution.js'
import type { Role } from '@engine/types.js'

function fmtMoney(n: number): string {
  return `RM${Math.round(n).toLocaleString()}`
}

/** Live client-side recompute of an illustrative deal's split — no ledger touch, mirrors Rulebook §6.1's worked example. */
export function SplitPreview({ weights, amount }: { weights: Partial<Record<Role, number>>; amount: number }) {
  let split: Partial<Record<Role, number>> | null = null
  let shares: Partial<Record<Role, number>> | null = null
  let error: string | null = null
  try {
    split = allocateLargestRemainder(amount, weights)
    shares = normaliseWeights(weights)
  } catch (e) {
    error = e instanceof Error ? e.message : String(e)
  }

  if (error || !split || !shares) {
    return <p className="error-text">Can't preview: {error ?? 'no active roles'}</p>
  }

  const roles = Object.keys(split) as Role[]
  return (
    <div className="split-preview">
      <p className="split-preview-caption">Illustrative {fmtMoney(amount)} deal, split under the edited weights:</p>
      <table>
        <thead>
          <tr>
            <th>Role</th>
            <th style={{ textAlign: 'right' }}>Share</th>
            <th style={{ textAlign: 'right' }}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {roles.map((role) => (
            <tr key={role}>
              <td>{role}</td>
              <td style={{ textAlign: 'right' }}>{((shares![role] ?? 0) * 100).toFixed(1)}%</td>
              <td style={{ textAlign: 'right' }}>{fmtMoney(split![role] ?? 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
