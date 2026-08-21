import { useMemo, useState } from 'react'
import { collectedNgpByEmployee, individualCrr } from '@engine/crr.js'
import type { Dataset, FinancialLedgerRow } from '@engine/types.js'
import { Card } from '../components/Card'
import { Table } from '../components/Table'
import type { Column } from '../components/Table'

interface Row {
  employee_id: string
  name: string
  function: string
  department: string
  crr: number
  collectedNgp: number
  pathology: string | null
}

function fmtMoney(n: number): string {
  return `RM${Math.round(n).toLocaleString()}`
}

export function IndividualView({
  dataset,
  ledger,
  legacyLedger,
}: {
  dataset: Dataset
  ledger: FinancialLedgerRow[]
  legacyLedger: FinancialLedgerRow[]
}) {
  const [sortDesc, setSortDesc] = useState(false)

  const empById = useMemo(() => new Map(dataset.employees.map((e) => [e.employee_id, e])), [dataset])
  const pathologyByEmployee = useMemo(
    () => new Map(dataset.pathologyLookup.map((p) => [p.employee_id, p.pathology])),
    [dataset]
  )

  const rows: Row[] = useMemo(() => {
    const results = individualCrr(dataset, ledger)
    return results
      .map((r) => {
        const emp = empById.get(r.employee_id)
        return {
          employee_id: r.employee_id,
          name: emp?.name ?? r.employee_id,
          function: emp?.function ?? '',
          department: emp?.department ?? '',
          crr: r.crr,
          collectedNgp: r.collectedNgp,
          pathology: pathologyByEmployee.get(r.employee_id) ?? null,
        }
      })
      .sort((a, b) => (sortDesc ? b.crr - a.crr : a.crr - b.crr))
  }, [dataset, ledger, empById, pathologyByEmployee, sortDesc])

  const legacyCollected = useMemo(() => collectedNgpByEmployee(legacyLedger), [legacyLedger])
  const consultantEntry = dataset.pathologyLookup.find((p) => p.pathology === 'consultant')
  const consultantModel = consultantEntry ? (collectedNgpByEmployee(ledger).get(consultantEntry.employee_id) ?? 0) : 0
  const consultantLegacy = consultantEntry ? (legacyCollected.get(consultantEntry.employee_id) ?? 0) : 0
  const consultantDelta = consultantLegacy > 0 ? (consultantModel - consultantLegacy) / consultantLegacy : 0

  const columns: Column<Row>[] = [
    { key: 'name', header: 'Employee', render: (r) => r.name },
    { key: 'function', header: 'Function', render: (r) => r.function },
    { key: 'department', header: 'Department', render: (r) => r.department },
    { key: 'crr', header: 'CRR', align: 'right', render: (r) => `${r.crr.toFixed(2)}x` },
    { key: 'ngp', header: 'Collected NGP', align: 'right', render: (r) => fmtMoney(r.collectedNgp) },
    {
      key: 'pathology',
      header: 'Flag',
      render: (r) => (r.pathology ? <span className={`badge badge-${r.pathology}`}>{r.pathology}</span> : ''),
    },
  ]

  return (
    <div className="view">
      {consultantEntry && (
        <Card title="Uncredited consultant — legacy vs. model">
          <p className="lede">
            <strong>{consultantEntry.name}</strong>: legacy split credits {fmtMoney(consultantLegacy)}; the
            two-ledger model credits {fmtMoney(consultantModel)} — a{' '}
            <strong>{consultantDelta >= 0 ? '+' : ''}
              {(consultantDelta * 100).toFixed(1)}%
            </strong>{' '}
            change once shared contribution stops going uncredited.
          </p>
        </Card>
      )}
      <Card title="Individual CRR">
        <div className="toolbar">
          <button className="link-btn" onClick={() => setSortDesc((v) => !v)}>
            Sort by CRR {sortDesc ? '(high → low)' : '(low → high, pathologies first)'}
          </button>
        </div>
        <Table columns={columns} rows={rows} rowKey={(r) => r.employee_id} />
      </Card>
    </div>
  )
}
