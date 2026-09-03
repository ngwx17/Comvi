import { useMemo } from 'react'
import { companyCrr, departmentCrr, quartersInRange } from '@engine/crr.js'
import type { QuarterRange } from '@engine/crr.js'
import { quarterKey } from '@engine/attribution.js'
import type { PathologyFinding } from '@engine/pathology.js'
import type { Dataset, FinancialLedgerRow } from '@engine/types.js'
import { Card } from '../components/Card'
import { SCALE_CEILING, TARGET_CRR, priorRange, toneFor } from '../constants'

function fmtMoney(n: number): string {
  return `RM${(n / 1_000_000).toFixed(2)}M`
}

function inRange(quarter: string, r: QuarterRange): boolean {
  const k = quarterKey(quarter)
  return k >= quarterKey(r.from) && k <= quarterKey(r.to)
}

export function CompanyView({
  dataset,
  ledger,
  range,
  periodLabel,
  pathologies,
  onSelectDepartment,
  onReviewFlagged,
}: {
  dataset: Dataset
  ledger: FinancialLedgerRow[]
  range: QuarterRange
  periodLabel: string
  pathologies: PathologyFinding[]
  onSelectDepartment: (dept: string) => void
  onReviewFlagged: () => void
}) {
  const crr = companyCrr(dataset, ledger, range)
  const prior = priorRange(range)
  const priorCrr = companyCrr(dataset, ledger, prior)
  const delta = priorCrr > 0 ? (crr - priorCrr) / priorCrr : 0

  const years = quartersInRange(range) / 4
  const totalFixedCost = dataset.employees.reduce((s, e) => s + e.fixed_cost_annual, 0)
  const collectedNgp = ledger.filter((r) => r.collected && inRange(r.quarter, range)).reduce((s, r) => s + r.ngp_attributed, 0)

  const byDept = useMemo(() => [...departmentCrr(dataset, ledger, range).entries()].sort((a, b) => b[1] - a[1]), [dataset, ledger, range])

  const trend = useMemo(() => {
    const quarters = [...new Set(dataset.quarterMetrics.map((r) => r.quarter))].sort((a, b) => quarterKey(a) - quarterKey(b))
    return quarters.map((q) => ({ quarter: q, crr: companyCrr(dataset, ledger, { from: q, to: q }) }))
  }, [dataset, ledger])
  const maxTrendCrr = Math.max(...trend.map((t) => t.crr), TARGET_CRR)

  const tone = toneFor(crr)
  const scalePct = Math.min(100, (crr / SCALE_CEILING) * 100)
  const breakEvenPct = (1 / SCALE_CEILING) * 100
  const targetPct = (TARGET_CRR / SCALE_CEILING) * 100

  const needsALook = pathologies.slice(0, 4)
  const empById = new Map(dataset.employees.map((e) => [e.employee_id, e]))

  return (
    <div className="view">
      <Card>
        <div className="hero-card-row">
          <div className="hero-card-left">
            <div className="eyebrow">Commercial return ratio · {periodLabel}</div>
            <div className={`hero-value tone-${tone}`}>{crr.toFixed(2)}x</div>
            <div className="delta-chip-row">
              <span className={delta >= 0 ? 'delta-chip delta-chip-good' : 'delta-chip delta-chip-bad'}>
                {delta >= 0 ? '+' : ''}
                {(delta * 100).toFixed(1)}%<span className="delta-chip-label"> vs prior period</span>
              </span>
            </div>
            <p className="lede">
              Every <strong>RM1</strong> of commercial fixed cost returned <strong>RM{crr.toFixed(2)}</strong> of collected gross profit.
            </p>
          </div>
          <div className="hero-card-right">
            <div className="working-heading">How it's calculated</div>
            <div className="working-row">
              <span>Collected NGP attributed</span>
              <span className="is-numeric">{fmtMoney(collectedNgp)}</span>
            </div>
            <div className="working-row working-row-border">
              <span>Fixed cost × {years.toFixed(2)} yr</span>
              <span className="is-numeric">{fmtMoney(totalFixedCost * years)}</span>
            </div>
            <div className="working-row">
              <span>CRR</span>
              <span className="is-numeric working-result">{crr.toFixed(2)}x</span>
            </div>
            <div className="working-footnote">
              Financial ledger only — split-credited, sums to deal value. Period figures are prorated.
              {collectedNgp === 0 && (
                <>
                  {' '}
                  No deals closing in this period have finished their collection lag yet — try a wider period to see
                  their contribution.
                </>
              )}
            </div>
          </div>
        </div>

        <div className="scale-bar">
          <div className="scale-bar-track">
            <div className="scale-bar-fill" style={{ width: `${scalePct}%` }} />
            <div className="scale-bar-marker scale-bar-marker-breakeven" style={{ left: `${breakEvenPct}%` }} />
            <div className="scale-bar-marker scale-bar-marker-target" style={{ left: `${targetPct}%` }} />
          </div>
          <div className="scale-bar-labels">
            <span style={{ left: '0%' }}>0x</span>
            <span style={{ left: `${breakEvenPct}%` }}>1.0x break-even</span>
            <span style={{ left: `${targetPct}%` }}>{TARGET_CRR.toFixed(1)}x target</span>
            <span style={{ left: '100%' }}>{SCALE_CEILING.toFixed(1)}x</span>
          </div>
        </div>
      </Card>

      <Card>
        <div className="trend-card-header">
          <div className="eyebrow">CRR trend</div>
          <div className="trend-card-legend">Green line = {TARGET_CRR.toFixed(1)}x target</div>
        </div>
        <div className="trend-chart">
          <div className="trend-target-line" style={{ bottom: `${(TARGET_CRR / maxTrendCrr) * 150 + 20}px` }} />
          {trend.map((t) => (
            <div className="trend-col" key={t.quarter}>
              <span className={`trend-value tone-${toneFor(t.crr)}`}>{t.crr.toFixed(2)}x</span>
              <div className={t.crr >= TARGET_CRR ? 'trend-bar trend-bar-good' : 'trend-bar'} style={{ height: `${(t.crr / maxTrendCrr) * 150}px` }} />
              <span className="trend-label">{t.quarter}</span>
            </div>
          ))}
        </div>
      </Card>

      <div className="two-col-grid">
        <Card title="Where the return comes from">
          <div className="dept-mini-list">
            {byDept.map(([dept, deptCrr]) => (
              <button className="dept-mini-row" key={dept} onClick={() => onSelectDepartment(dept)}>
                <div className="dept-mini-top">
                  <span>{dept}</span>
                  <span className={`is-numeric tone-${toneFor(deptCrr)}`}>{deptCrr.toFixed(2)}x</span>
                </div>
                <div className="dept-mini-track">
                  <div className={`dept-mini-fill tone-fill-${toneFor(deptCrr)}`} style={{ width: `${Math.min(100, (deptCrr / SCALE_CEILING) * 100)}%` }} />
                </div>
              </button>
            ))}
          </div>
        </Card>

        <Card title="Needs a look">
          {needsALook.length === 0 && <p className="lede">No flagged patterns this period.</p>}
          <div className="flag-finding-list">
            {needsALook.map((f) => {
              const emp = empById.get(f.employee_id)
              return (
                <div className="flag-finding-row" key={`${f.employee_id}-${f.kind}`}>
                  <span className={`badge badge-${f.kind}`}>{f.kind}</span>
                  <div>
                    <div className="flag-finding-name">
                      {emp?.name ?? f.employee_id} · {emp?.department}
                    </div>
                    <div className="flag-finding-evidence">{f.evidence}</div>
                  </div>
                </div>
              )
            })}
          </div>
          {pathologies.length > 0 && (
            <button className="link-btn footer-link" onClick={onReviewFlagged}>
              Review all flagged people →
            </button>
          )}
        </Card>
      </div>
    </div>
  )
}
