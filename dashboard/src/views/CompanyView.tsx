import { companyCrr } from '@engine/crr.js'
import type { Dataset, FinancialLedgerRow } from '@engine/types.js'
import { Card } from '../components/Card'
import { Stat } from '../components/Stat'

function fmtMoney(n: number): string {
  return `RM${(n / 1_000_000).toFixed(2)}M`
}

export function CompanyView({ dataset, ledger }: { dataset: Dataset; ledger: FinancialLedgerRow[] }) {
  const crr = companyCrr(dataset, ledger)
  const totalNgp = ledger.reduce((s, r) => s + r.ngp_attributed, 0)
  const collectedNgp = ledger.filter((r) => r.collected).reduce((s, r) => s + r.ngp_attributed, 0)
  const collectedShare = totalNgp > 0 ? collectedNgp / totalNgp : 0

  return (
    <div className="view">
      <Card title="Commercial Return Ratio">
        <p className="lede">
          For every ringgit spent on the commercial team's fixed cost, the company collects{' '}
          <strong>{crr.toFixed(2)}x</strong> in gross profit.
        </p>
        <div className="stat-row">
          <Stat label="Company CRR" value={`${crr.toFixed(2)}x`} />
          <Stat label="Total attributed NGP" value={fmtMoney(totalNgp)} />
          <Stat label="Collected share of NGP" value={`${(collectedShare * 100).toFixed(1)}%`} />
        </div>
      </Card>
    </div>
  )
}
