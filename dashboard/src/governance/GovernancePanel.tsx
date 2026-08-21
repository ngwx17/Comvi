import { useMemo, useState } from 'react'
import { normaliseWeights } from '@engine/attribution.js'
import type { AttributionConfigVersion } from '@engine/attribution.js'
import type { Role } from '@engine/types.js'
import { Card } from '../components/Card'
import { SplitPreview } from './SplitPreview'
import { ARCHETYPE_KEYS, ILLUSTRATIVE_DEAL_AMOUNT } from '../archetypeKeys'
import { nextQuarter } from '../quarter'

export interface GovernanceSubmission {
  version: AttributionConfigVersion
  archetypeKeyLabel: string
  approver: string
  reason: string
  decreasedRoles: Role[]
}

function candidateQuarters(min: string, count: number): string[] {
  const out = [min]
  for (let i = 1; i < count; i++) out.push(nextQuarter(out[out.length - 1]))
  return out
}

export function GovernancePanel({
  currentVersionId,
  currentTable,
  minEffectiveFrom,
  onSubmit,
}: {
  currentVersionId: string
  currentTable: Record<string, Partial<Record<Role, number>>>
  minEffectiveFrom: string
  onSubmit: (submission: GovernanceSubmission) => void
}) {
  const [selectedKey, setSelectedKey] = useState(ARCHETYPE_KEYS[0].key)
  const originalWeights = currentTable[selectedKey] ?? {}
  const [draftWeights, setDraftWeights] = useState<Partial<Record<Role, number>>>({ ...originalWeights })
  const [approver, setApprover] = useState('')
  const [reason, setReason] = useState('')
  const quarters = useMemo(() => candidateQuarters(minEffectiveFrom, 8), [minEffectiveFrom])
  const [effectiveFrom, setEffectiveFrom] = useState(quarters[0])
  const [confirmation, setConfirmation] = useState<string | null>(null)

  function selectKey(key: string) {
    setSelectedKey(key)
    setDraftWeights({ ...(currentTable[key] ?? {}) })
    setConfirmation(null)
  }

  function setRoleWeight(role: Role, weight: number) {
    setDraftWeights((w) => ({ ...w, [role]: weight }))
    setConfirmation(null)
  }

  const decreasedRoles = useMemo<Role[]>(() => {
    try {
      const before = normaliseWeights(originalWeights)
      const after = normaliseWeights(draftWeights)
      const roles = new Set<Role>([...(Object.keys(before) as Role[]), ...(Object.keys(after) as Role[])])
      return [...roles].filter((r) => (after[r] ?? 0) < (before[r] ?? 0))
    } catch {
      return []
    }
  }, [originalWeights, draftWeights])

  const requiresApprover = decreasedRoles.length > 0
  const previewValid = useMemo(() => {
    try {
      normaliseWeights(draftWeights)
      return true
    } catch {
      return false
    }
  }, [draftWeights])

  const canSubmit = previewValid && reason.trim().length > 0 && (!requiresApprover || approver.trim().length > 0)

  function submit() {
    const versionId = `v_gov_${Date.now()}`
    const version: AttributionConfigVersion = {
      id: versionId,
      effectiveFrom,
      table: { ...currentTable, [selectedKey]: draftWeights },
    }
    const label = ARCHETYPE_KEYS.find((a) => a.key === selectedKey)?.label ?? selectedKey
    onSubmit({ version, archetypeKeyLabel: label, approver, reason, decreasedRoles })
    setConfirmation(`Registered ${versionId}, effective ${effectiveFrom}.`)
    setApprover('')
    setReason('')
  }

  const roles = Object.keys(originalWeights) as Role[]

  return (
    <Card title="Governance edit (Rulebook §7, §8)">
      <p className="lede">
        Currently governed by version <code>{currentVersionId}</code>. Edits below register a new version, forward-
        dated — never rewrites a closed deal's split (§8.3).
      </p>

      <label className="field">
        Archetype / variant
        <select value={selectedKey} onChange={(e) => selectKey(e.target.value)}>
          {ARCHETYPE_KEYS.map((a) => (
            <option key={a.key} value={a.key}>
              {a.label}
            </option>
          ))}
        </select>
      </label>

      <div className="weight-grid">
        {roles.map((role) => (
          <label className="field" key={role}>
            {role}
            <input
              type="number"
              min={0}
              step={1}
              value={draftWeights[role] ?? 0}
              onChange={(e) => setRoleWeight(role, Number(e.target.value))}
            />
          </label>
        ))}
      </div>

      <SplitPreview weights={draftWeights} amount={ILLUSTRATIVE_DEAL_AMOUNT} />

      <label className="field">
        Effective from (forward-only — earliest available: {minEffectiveFrom})
        <select value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)}>
          {quarters.map((q) => (
            <option key={q} value={q}>
              {q}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        Named approver {requiresApprover && <span className="required-note">— required: {decreasedRoles.join(', ')} share decreased</span>}
        <input type="text" value={approver} onChange={(e) => setApprover(e.target.value)} placeholder="Dept head name" />
      </label>

      <label className="field">
        Reason (mandatory, logged — §8.2)
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} />
      </label>

      <button className="primary-btn" disabled={!canSubmit} onClick={submit}>
        Submit governance edit
      </button>
      {confirmation && <p className="confirmation-text">{confirmation}</p>}
    </Card>
  )
}
