import { Card } from '../components/Card'

export interface HistoryEntry {
  versionId: string
  archetypeKeyLabel: string
  effectiveFrom: string
  approver: string
  reason: string
  submittedAt: string
  restampedDealCount: number
}

export function VersionHistory({ entries }: { entries: HistoryEntry[] }) {
  if (entries.length === 0) return null
  return (
    <Card title="Governance edit history">
      <ul className="history-list">
        {entries.map((e) => (
          <li key={e.versionId} className="history-item">
            <div className="history-head">
              <strong>{e.archetypeKeyLabel}</strong> — effective {e.effectiveFrom}
            </div>
            <div className="history-meta">
              Approved by {e.approver} · {e.submittedAt}
            </div>
            <div className="history-reason">"{e.reason}"</div>
            <div className="history-restamp">
              {e.restampedDealCount === 0
                ? '0 historical deals restamped — forward-only guarantee holds (Rulebook §8.3).'
                : `${e.restampedDealCount} deal(s) closing at/after ${e.effectiveFrom} now use this version.`}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}
