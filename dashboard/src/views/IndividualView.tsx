import { useMemo, useState } from 'react'
import { individualCrr } from '@engine/crr.js'
import type { QuarterRange } from '@engine/crr.js'
import type { PathologyFinding } from '@engine/pathology.js'
import type { Dataset, FinancialLedgerRow } from '@engine/types.js'
import { Card } from '../components/Card'
import { toneFor } from '../constants'
import type { FlagFilter } from '../App'

interface Row {
  employee_id: string
  name: string
  function: string
  department: string
  crr: number
  collectedNgp: number
  finding: PathologyFinding | null
}

type SortKey = 'name' | 'func' | 'dept' | 'crr' | 'ngp' | 'flag'

const SORT_COLUMNS: { key: SortKey; header: string }[] = [
  { key: 'name', header: 'Employee' },
  { key: 'func', header: 'Function' },
  { key: 'dept', header: 'Department' },
  { key: 'crr', header: 'CRR' },
  { key: 'ngp', header: 'Collected NGP' },
  { key: 'flag', header: 'Flag' },
]

const CHIPS: { id: FlagFilter; label: string }[] = [
  { id: 'all', label: 'Everyone' },
  { id: 'flagged', label: 'Flagged only' },
  { id: 'boxshifter', label: 'Boxshifter' },
  { id: 'entertainment', label: 'Entertainment' },
  { id: 'uncredited', label: 'Uncredited' },
]

function fmtMoney(n: number): string {
  return `RM${Math.round(n).toLocaleString()}`
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase()
}

export function IndividualView({
  dataset,
  ledger,
  range,
  pathologies,
  deptFilter,
  flagFilter,
  onFlagFilterChange,
}: {
  dataset: Dataset
  ledger: FinancialLedgerRow[]
  range: QuarterRange
  pathologies: PathologyFinding[]
  deptFilter: string | null
  flagFilter: FlagFilter
  onFlagFilterChange: (f: FlagFilter) => void
}) {
  const [query, setQuery] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('crr')
  const [sortDesc, setSortDesc] = useState(true)

  const empById = useMemo(() => new Map(dataset.employees.map((e) => [e.employee_id, e])), [dataset])
  const findingByEmployee = useMemo(() => {
    const map = new Map<string, PathologyFinding>()
    for (const f of pathologies) if (!map.has(f.employee_id)) map.set(f.employee_id, f)
    return map
  }, [pathologies])

  const allRows: Row[] = useMemo(() => {
    return individualCrr(dataset, ledger, range).map((r) => {
      const emp = empById.get(r.employee_id)
      return {
        employee_id: r.employee_id,
        name: emp?.name ?? r.employee_id,
        function: emp?.function ?? '',
        department: emp?.department ?? '',
        crr: r.crr,
        collectedNgp: r.collectedNgp,
        finding: findingByEmployee.get(r.employee_id) ?? null,
      }
    })
  }, [dataset, ledger, range, empById, findingByEmployee])

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    let filtered = allRows.filter((r) => {
      if (deptFilter && r.department !== deptFilter) return false
      if (flagFilter === 'flagged' && !r.finding) return false
      if (flagFilter !== 'all' && flagFilter !== 'flagged' && r.finding?.kind !== flagFilter) return false
      if (q && !`${r.name} ${r.function} ${r.department}`.toLowerCase().includes(q)) return false
      return true
    })
    filtered = [...filtered].sort((a, b) => {
      let cmp = 0
      switch (sortKey) {
        case 'name':
          cmp = a.name.localeCompare(b.name)
          break
        case 'func':
          cmp = a.function.localeCompare(b.function)
          break
        case 'dept':
          cmp = a.department.localeCompare(b.department)
          break
        case 'crr':
          cmp = a.crr - b.crr
          break
        case 'ngp':
          cmp = a.collectedNgp - b.collectedNgp
          break
        case 'flag':
          cmp = (a.finding?.kind ?? '').localeCompare(b.finding?.kind ?? '')
          break
      }
      return sortDesc ? -cmp : cmp
    })
    return filtered
  }, [allRows, deptFilter, flagFilter, query, sortKey, sortDesc])

  function clickSort(key: SortKey) {
    if (key === sortKey) {
      setSortDesc((d) => !d)
    } else {
      setSortKey(key)
      setSortDesc(true)
    }
  }

  return (
    <div className="view">
      <Card>
        <div className="individual-toolbar">
          <input
            className="search-input"
            type="text"
            placeholder="Search name, function or department"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="filter-chips">
            {CHIPS.map((c) => (
              <button
                key={c.id}
                className={c.id === flagFilter ? 'filter-chip-btn filter-chip-btn-active' : 'filter-chip-btn'}
                onClick={() => onFlagFilterChange(c.id)}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="individual-table-wrap">
          <div className="individual-table" style={{ minWidth: 720 }}>
            <div className="individual-table-head">
              {SORT_COLUMNS.map((c) => (
                <button key={c.key} className="sort-header" onClick={() => clickSort(c.key)}>
                  {c.header}
                  {sortKey === c.key && <span className="sort-arrow">{sortDesc ? '▼' : '▲'}</span>}
                </button>
              ))}
            </div>
            {rows.length === 0 && (
              <div className="individual-empty">
                No one matches {query.trim() ? `"${query.trim()}"` : 'this filter'}
                {deptFilter ? ` in ${deptFilter}` : ''}. Try a broader search or clear a filter.
              </div>
            )}
            {rows.map((r) => {
              const tone = toneFor(r.crr)
              return (
                <div className="individual-row" key={r.employee_id}>
                  <div className="individual-cell-employee">
                    <span className="avatar">{initials(r.name)}</span>
                    <span className="individual-name">{r.name}</span>
                  </div>
                  <div className="individual-cell-dim">{r.function}</div>
                  <div className="individual-cell-dim">{r.department}</div>
                  <div className="individual-cell-crr">
                    <span className={`is-numeric tone-${tone}`}>{r.crr.toFixed(2)}x</span>
                    <div className="individual-micro-track">
                      <div className={`individual-micro-fill tone-fill-${tone}`} style={{ width: `${Math.min(100, (r.crr / 4) * 100)}%` }} />
                    </div>
                  </div>
                  <div className="individual-cell-ngp is-numeric">{fmtMoney(r.collectedNgp)}</div>
                  <div>{r.finding && <span className={`badge badge-${r.finding.kind}`}>{r.finding.kind}</span>}</div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="individual-footer">
          <span>
            Showing {rows.length} of {allRows.length} people with attributed deals
          </span>
          <span>
            Sorted by {SORT_COLUMNS.find((c) => c.key === sortKey)?.header} — {sortDesc ? 'high to low' : 'low to high'}
          </span>
        </div>
      </Card>

      <div className="flag-legend">
        <div className="working-heading">What the flags mean</div>
        <div className="flag-legend-grid">
          <div className="flag-legend-entry">
            <span className="badge badge-boxshifter">boxshifter</span>
            <p>Moves plenty of revenue, but at margins that barely cover their own cost.</p>
          </div>
          <div className="flag-legend-entry">
            <span className="badge badge-entertainment">entertainment</span>
            <p>Entertainment spend is high relative to the gross profit it brought in.</p>
          </div>
          <div className="flag-legend-entry">
            <span className="badge badge-uncredited">uncredited</span>
            <p>Shared contribution the legacy split ignored — the two-ledger model credits it.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
