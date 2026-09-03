import { useMemo, useState } from 'react'
import { ATTRIBUTION_VERSIONS, nextQuarter, normaliseWeights } from '@engine/attribution.js'
import type { AttributionConfigVersion } from '@engine/attribution.js'
import type { Role } from '@engine/types.js'
import { SplitPreview } from './SplitPreview'
import { ALL_ROLES, ARCHETYPE_KEYS, ILLUSTRATIVE_DEAL_AMOUNT } from '../archetypeKeys'

export interface GovernanceSubmission {
  version: AttributionConfigVersion
  archetypeKeyLabel: string
  approver: string
  reason: string
  decreasedRoles: Role[]
}

interface EffectiveFromCard {
  quarter: string
  title: string
  help: string
}

function buildEffectiveFromCards(minEffectiveFrom: string): EffectiveFromCard[] {
  const plusOne = nextQuarter(minEffectiveFrom)
  const plusTwo = nextQuarter(plusOne)
  return [
    { quarter: minEffectiveFrom, title: `Deals closing from ${minEffectiveFrom}`, help: 'Earliest allowed — the quarter after the last closed deal.' },
    { quarter: plusOne, title: `Deals closing from ${plusOne}`, help: 'Gives department heads a quarter of notice.' },
    { quarter: plusTwo, title: `Deals closing from ${plusTwo}`, help: 'Aligns with the next comp cycle.' },
  ]
}

function nextVersionId(effectiveFrom: string): string {
  const n = ATTRIBUTION_VERSIONS.filter((v) => v.effectiveFrom === effectiveFrom).length + 1
  return `v_${effectiveFrom}_${n}`
}

export function GovernancePanel({
  currentVersionId,
  currentTable,
  minEffectiveFrom,
  totalDeals,
  onSubmit,
  onClose,
}: {
  currentVersionId: string
  currentTable: Record<string, Partial<Record<Role, number>>>
  minEffectiveFrom: string
  totalDeals: number
  onSubmit: (submission: GovernanceSubmission) => { restampedDealCount: number }
  onClose: () => void
}) {
  const [selectedKey, setSelectedKey] = useState(ARCHETYPE_KEYS[0].key)
  const originalWeights = useMemo(() => currentTable[selectedKey] ?? {}, [currentTable, selectedKey])
  const [draftWeights, setDraftWeights] = useState<Partial<Record<Role, number>>>({ ...originalWeights })
  const [approver, setApprover] = useState('')
  const [reason, setReason] = useState('')
  const effectiveFromCards = useMemo(() => buildEffectiveFromCards(minEffectiveFrom), [minEffectiveFrom])
  const [effectiveFrom, setEffectiveFrom] = useState(effectiveFromCards[0].quarter)
  const [confirmation, setConfirmation] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const selectedArchetype = ARCHETYPE_KEYS.find((a) => a.key === selectedKey)!

  function selectKey(key: string) {
    setSelectedKey(key)
    setDraftWeights({ ...(currentTable[key] ?? {}) })
    setConfirmation(null)
    setSubmitError(null)
  }

  function setRoleWeight(role: Role, weight: number) {
    setDraftWeights((w) => ({ ...w, [role]: weight }))
    setConfirmation(null)
    setSubmitError(null)
  }

  const beforeShares = useMemo(() => {
    try {
      return normaliseWeights(originalWeights)
    } catch {
      return {}
    }
  }, [originalWeights])

  const afterShares = useMemo(() => {
    try {
      return normaliseWeights(draftWeights)
    } catch {
      return null
    }
  }, [draftWeights])

  const decreasedRoles = useMemo<Role[]>(() => {
    if (!afterShares) return []
    const roles = new Set<Role>([...(Object.keys(beforeShares) as Role[]), ...(Object.keys(afterShares) as Role[])])
    return [...roles].filter((r) => (afterShares[r] ?? 0) < (beforeShares[r] ?? 0))
  }, [beforeShares, afterShares])

  const requiresApprover = decreasedRoles.length > 0
  const weightsValid = afterShares !== null
  const reasonDone = reason.trim().length > 0
  const approverDone = !requiresApprover || approver.trim().length > 0
  const canSubmit = weightsValid && reasonDone && approverDone

  function submit() {
    setSubmitError(null)
    try {
      const versionId = nextVersionId(effectiveFrom)
      const version: AttributionConfigVersion = {
        id: versionId,
        effectiveFrom,
        table: { ...currentTable, [selectedKey]: draftWeights },
      }
      const { restampedDealCount } = onSubmit({
        version,
        archetypeKeyLabel: selectedArchetype.label,
        approver,
        reason,
        decreasedRoles,
      })
      const unaffected = totalDeals - restampedDealCount
      setConfirmation(
        `Registered. From ${effectiveFrom}, ${selectedArchetype.label.toLowerCase()} deals split under the new weights. ${unaffected} closed deal${unaffected === 1 ? '' : 's'} keep their original split.`
      )
      setApprover('')
      setReason('')
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <div className="drawer-overlay" onClick={onClose}>
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div>
            <div className="drawer-title">Change how deals are split</div>
            <div className="drawer-sub">
              Registers a new attribution version (simulation — in-memory only, resets on reload). Deals already closed keep the split
              they were stamped with.
            </div>
          </div>
          <button className="drawer-close" onClick={onClose} aria-label="Close governance drawer">
            ×
          </button>
        </div>

        <div className="drawer-body">
          <p className="lede">
            Currently governed by version <code>{currentVersionId}</code>. Edits below register a new version, forward-dated — never
            rewrites a closed deal's split (Rulebook §8.3).
          </p>

          <div className="drawer-step">
            <div className="drawer-step-head">
              <span className="drawer-step-number">1</span>
              <span className="drawer-step-label">Which kind of deal</span>
            </div>
            <label className="field">
              <select value={selectedKey} onChange={(e) => selectKey(e.target.value)}>
                {ARCHETYPE_KEYS.map((a) => (
                  <option key={a.key} value={a.key}>
                    {a.label}
                  </option>
                ))}
              </select>
            </label>
            <p className="drawer-help">{selectedArchetype.help}</p>
          </div>

          <div className="drawer-step">
            <div className="drawer-step-head">
              <span className="drawer-step-number">2</span>
              <span className="drawer-step-label">Adjust the weights</span>
            </div>
            <p className="drawer-help">Weights are relative — the share column is what actually gets paid out.</p>

            <div className="weight-table">
              <div className="weight-table-head">
                <span>Role</span>
                <span>Weight</span>
                <span>Share of deal</span>
              </div>
              {ALL_ROLES.map((role) => {
                const before = beforeShares[role] ?? 0
                const after = afterShares?.[role] ?? 0
                const delta = after - before
                const arrow = delta > 0.005 ? '↑' : delta < -0.005 ? '↓' : ''
                const tone = delta > 0.005 ? 'good' : delta < -0.005 ? 'bad' : 'dim'
                return (
                  <div className="weight-table-row" key={role}>
                    <span>{role}</span>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={draftWeights[role] ?? 0}
                      onChange={(e) => setRoleWeight(role, Number(e.target.value))}
                    />
                    <span className="weight-share-cell">
                      <span className="weight-share-track">
                        <span className="weight-share-fill" style={{ width: `${after * 100}%` }} />
                      </span>
                      <span className={`is-numeric weight-share-pct tone-${tone === 'dim' ? 'accent' : tone}`}>
                        {(after * 100).toFixed(1)}%{arrow && <span className={`weight-share-arrow weight-share-arrow-${tone}`}> {arrow}</span>}
                      </span>
                    </span>
                  </div>
                )
              })}
            </div>

            <SplitPreview currentWeights={originalWeights} draftWeights={draftWeights} amount={ILLUSTRATIVE_DEAL_AMOUNT} />
          </div>

          <div className="drawer-step">
            <div className="drawer-step-head">
              <span className="drawer-step-number">3</span>
              <span className="drawer-step-label">When it starts</span>
            </div>
            <div className="radio-cards">
              {effectiveFromCards.map((c) => (
                <button
                  key={c.quarter}
                  className={c.quarter === effectiveFrom ? 'radio-card radio-card-active' : 'radio-card'}
                  onClick={() => setEffectiveFrom(c.quarter)}
                >
                  <span className={c.quarter === effectiveFrom ? 'radio-dot radio-dot-active' : 'radio-dot'} />
                  <span>
                    <span className="radio-card-title">{c.title}</span>
                    <span className="radio-card-help">{c.help}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="drawer-step">
            <div className="drawer-step-head">
              <span className="drawer-step-number">4</span>
              <span className="drawer-step-label">Why</span>
            </div>
            <label className="field">
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                placeholder="Logged against the version — e.g. Consulting now scopes every new-logo deal."
              />
            </label>
          </div>

          {requiresApprover && (
            <div className="warning-panel">
              <div className="warning-panel-title">A department head has to sign this off</div>
              <p>{decreasedRoles.join(' and ')} lose share under these weights.</p>
              <label className="field">
                <input type="text" value={approver} onChange={(e) => setApprover(e.target.value)} placeholder="Dept head name" />
              </label>
            </div>
          )}
        </div>

        <div className="drawer-footer">
          <ul className="checklist">
            <li className={weightsValid ? 'checklist-item checklist-item-done' : 'checklist-item'}>
              <span>{weightsValid ? '✓' : '○'}</span> Weights add up to something splittable
            </li>
            <li className={reasonDone ? 'checklist-item checklist-item-done' : 'checklist-item'}>
              <span>{reasonDone ? '✓' : '○'}</span> Reason for the change
            </li>
            <li className={approverDone ? 'checklist-item checklist-item-done' : 'checklist-item'}>
              <span>{approverDone ? '✓' : '○'}</span>{' '}
              {requiresApprover ? 'Named approver (required — a role loses share)' : 'No approval needed — nobody loses share'}
            </li>
          </ul>

          <button className="primary-btn primary-btn-full" disabled={!canSubmit} onClick={submit}>
            {canSubmit ? `Register version · effective ${effectiveFrom}` : 'Finish the checklist to register'}
          </button>

          {submitError && <p className="error-text">{submitError}</p>}
          {confirmation && <p className="confirmation-panel">{confirmation}</p>}
        </div>
      </aside>
    </div>
  )
}
