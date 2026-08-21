import { departmentCrr } from '@engine/crr.js'
import type { Dataset, FinancialLedgerRow } from '@engine/types.js'
import { Card } from '../components/Card'

export function DepartmentView({ dataset, ledger }: { dataset: Dataset; ledger: FinancialLedgerRow[] }) {
  const byDept = [...departmentCrr(dataset, ledger).entries()].sort((a, b) => b[1] - a[1])
  const max = Math.max(...byDept.map(([, crr]) => crr), 0.01)

  return (
    <div className="view">
      <Card title="CRR by department">
        <div className="bar-chart">
          {byDept.map(([dept, crr]) => (
            <div className="bar-row" key={dept}>
              <div className="bar-label">{dept}</div>
              <div className="bar-track">
                <div className="bar-fill" style={{ width: `${(crr / max) * 100}%` }} />
              </div>
              <div className="bar-value">{crr.toFixed(2)}x</div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
