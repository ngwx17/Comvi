import { companyCrr, departmentCrr } from '@engine/crr.js'
import type { QuarterRange } from '@engine/crr.js'
import { quarterKey } from '@engine/attribution.js'
import type { Dataset, FinancialLedgerRow } from '@engine/types.js'
import { Card } from '../components/Card'
import { SCALE_CEILING, TARGET_CRR, toneFor } from '../constants'

function fmtMoney(n: number): string {
  return `RM${(n / 1_000_000).toFixed(2)}M`
}

function fmtMoneyPerYear(n: number): string {
  return `RM${(n / 1_000_000).toFixed(2)}M/yr`
}

function inRange(quarter: string, r: QuarterRange): boolean {
  const k = quarterKey(quarter)
  return k >= quarterKey(r.from) && k <= quarterKey(r.to)
}

export function DepartmentView({
  dataset,
  ledger,
  range,
  onSelectDepartment,
}: {
  dataset: Dataset
  ledger: FinancialLedgerRow[]
  range: QuarterRange
  onSelectDepartment: (dept: string) => void
}) {
  const byDept = [...departmentCrr(dataset, ledger, range).entries()].sort((a, b) => b[1] - a[1])
  const companyAvg = companyCrr(dataset, ledger, range)

  const empByDept = new Map<string, typeof dataset.employees>()
  for (const e of dataset.employees) {
    if (!empByDept.has(e.department)) empByDept.set(e.department, [])
    empByDept.get(e.department)!.push(e)
  }

  const ngpByDept = new Map<string, number>()
  for (const row of ledger) {
    if (!row.collected || !inRange(row.quarter, range)) continue
    const emp = dataset.employees.find((e) => e.employee_id === row.employee_id)
    if (!emp) continue
    ngpByDept.set(emp.department, (ngpByDept.get(emp.department) ?? 0) + row.ngp_attributed)
  }

  const breakEvenPct = (1 / SCALE_CEILING) * 100
  const targetPct = (TARGET_CRR / SCALE_CEILING) * 100

  return (
    <div className="view">
      <Card>
        <div className="dept-header-row">
          <div className="eyebrow">CRR by department · {range.from === range.to ? range.from : `${range.from} – ${range.to}`}</div>
          <div className="dept-header-avg">Company average {companyAvg.toFixed(2)}x</div>
        </div>
        <p className="lede">
          Each department's collected NGP over its own fixed cost. Rolled up before dividing, so it isn't an average of individual ratios.
        </p>

        <div className="dept-table">
          <div className="dept-table-head">
            <span>Department</span>
            <span>CRR against {SCALE_CEILING.toFixed(1)}x scale</span>
            <span className="is-numeric-head">CRR</span>
            <span className="is-numeric-head">Collected NGP</span>
            <span className="is-numeric-head">People</span>
          </div>
          {byDept.map(([dept, crr]) => {
            const people = empByDept.get(dept) ?? []
            const cost = people.reduce((s, e) => s + e.fixed_cost_annual, 0)
            const tone = toneFor(crr)
            return (
              <button className="dept-table-row" key={dept} onClick={() => onSelectDepartment(dept)}>
                <span className="dept-table-name">
                  {dept}
                  <span className="dept-table-sub">
                    {people.length} people · {fmtMoneyPerYear(cost)} cost
                  </span>
                </span>
                <span className="dept-table-bar">
                  <span className="dept-table-track">
                    <span className={`dept-table-fill tone-fill-${tone}`} style={{ width: `${Math.min(100, (crr / SCALE_CEILING) * 100)}%` }} />
                    <span className="dept-table-marker" style={{ left: `${breakEvenPct}%` }} />
                    <span className="dept-table-marker dept-table-marker-target" style={{ left: `${targetPct}%` }} />
                  </span>
                </span>
                <span className={`is-numeric dept-table-crr tone-${tone}`}>{crr.toFixed(2)}x</span>
                <span className="is-numeric dept-table-ngp">{fmtMoney(ngpByDept.get(dept) ?? 0)}</span>
                <span className="dept-table-people">{people.length} →</span>
              </button>
            )
          })}
        </div>

        <div className="dept-legend">
          <span>│ 1.0x break-even</span>
          <span className="dept-legend-target">│ {TARGET_CRR.toFixed(1)}x target</span>
          <span>Click a row to see its people</span>
        </div>
      </Card>
    </div>
  )
}
