import { useEffect, useMemo, useRef, useState } from 'react'
import { buildFinancialLedger, buildLegacyLedger } from '@engine/ledgers.js'
import { addAttributionVersion, currentVersion, maxQuarter, nextQuarter, quarterKey, resolveVersionForQuarter } from '@engine/attribution.js'
import { datasetFromCsvTexts } from '@engine/datasetParse.js'
import { detectPathologies } from '@engine/pathology.js'
import type { PathologyKind } from '@engine/pathology.js'
import type { Dataset } from '@engine/types.js'
import { Tabs } from './components/Tabs'
import { CompanyView } from './views/CompanyView'
import { DepartmentView } from './views/DepartmentView'
import { IndividualView } from './views/IndividualView'
import { GovernancePanel } from './governance/GovernancePanel'
import type { GovernanceSubmission } from './governance/GovernancePanel'
import { VersionHistory } from './governance/VersionHistory'
import type { HistoryEntry } from './governance/VersionHistory'
import { fetchDatasetFiles } from './loadBrowserDataset'
import { buildPeriodOptions } from './constants'
import type { PeriodId } from './constants'

type ScreenId = 'company' | 'department' | 'individual'
export type FlagFilter = 'all' | 'flagged' | PathologyKind

export default function App() {
  const [files, setFiles] = useState<Record<string, string> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [datasetVersion, setDatasetVersion] = useState(0)
  const [screen, setScreen] = useState<ScreenId>('company')
  // Defaults to all-time, not the latest single quarter: the newest quarter's
  // deals are still inside their collection lag (0 of 21 collected as of this
  // dataset's cutoff — github.md's documented "Collection timing" caveat), so
  // 'q' is structurally the emptiest period option for this dataset.
  const [period, setPeriod] = useState<PeriodId>('all')
  const [deptFilter, setDeptFilter] = useState<string | null>(null)
  const [flagFilter, setFlagFilter] = useState<FlagFilter>('all')
  const [govOpen, setGovOpen] = useState(false)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const pendingSubmission = useRef<{ prevStamps: Map<string, string>; entry: Omit<HistoryEntry, 'restampedDealCount'> } | null>(
    null
  )

  useEffect(() => {
    fetchDatasetFiles()
      .then(setFiles)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
  }, [])

  const dataset: Dataset | null = useMemo(() => {
    if (!files) return null
    return datasetFromCsvTexts(files)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files, datasetVersion])

  useEffect(() => {
    if (!dataset || !pendingSubmission.current) return
    const { prevStamps, entry } = pendingSubmission.current
    const restampedDealCount = dataset.deals.filter((d) => prevStamps.get(d.deal_id) !== d.attribution_version).length
    setHistory((h) => [...h, { ...entry, restampedDealCount }])
    pendingSubmission.current = null
  }, [dataset])

  const financialLedger = useMemo(() => (dataset ? buildFinancialLedger(dataset.deals, dataset.dealTeam) : []), [dataset])
  const legacyLedger = useMemo(() => (dataset ? buildLegacyLedger(dataset.deals, dataset.dealTeam) : []), [dataset])

  const periodOptions = useMemo(() => {
    if (!dataset) return []
    return buildPeriodOptions([...new Set(dataset.quarterMetrics.map((r) => r.quarter))])
  }, [dataset])
  const activeRange = periodOptions.find((o) => o.id === period)?.range ?? periodOptions[0]?.range

  const pathologies = useMemo(
    () => (dataset ? detectPathologies(dataset, financialLedger, legacyLedger, activeRange) : []),
    [dataset, financialLedger, legacyLedger, activeRange]
  )

  const departments = useMemo(() => [...new Set((dataset?.employees ?? []).map((e) => e.department))].sort(), [dataset])
  const quartersClosed = useMemo(() => {
    if (!dataset || !activeRange) return 0
    const set = new Set(
      dataset.deals
        .filter((d) => quarterKey(d.close_quarter) >= quarterKey(activeRange.from) && quarterKey(d.close_quarter) <= quarterKey(activeRange.to))
        .map((d) => d.close_quarter)
    )
    return set.size
  }, [dataset, activeRange])

  const minEffectiveFrom = useMemo(() => {
    if (!dataset || dataset.deals.length === 0) return '2023-Q1'
    return nextQuarter(maxQuarter(dataset.deals.map((d) => d.close_quarter)))
  }, [dataset])

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const activeVersion = useMemo(() => currentVersion(), [datasetVersion])

  function goToIndividual(opts: { dept?: string | null; flag?: FlagFilter } = {}) {
    if ('dept' in opts) setDeptFilter(opts.dept ?? null)
    if ('flag' in opts) setFlagFilter(opts.flag ?? 'all')
    setScreen('individual')
  }

  function handleGovernanceSubmit(submission: GovernanceSubmission): { restampedDealCount: number } {
    if (!dataset) return { restampedDealCount: 0 }
    const prevStamps = new Map(dataset.deals.map((d) => [d.deal_id, d.attribution_version]))
    addAttributionVersion(submission.version)
    const restampedDealCount = dataset.deals.filter(
      (d) => resolveVersionForQuarter(d.close_quarter).id !== prevStamps.get(d.deal_id)
    ).length
    pendingSubmission.current = {
      prevStamps,
      entry: {
        versionId: submission.version.id,
        archetypeKeyLabel: submission.archetypeKeyLabel,
        effectiveFrom: submission.version.effectiveFrom,
        approver: submission.approver || '(no approval required)',
        reason: submission.reason,
        submittedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      },
    }
    setDatasetVersion((v) => v + 1)
    return { restampedDealCount }
  }

  if (error) return <div className="app-status error-text">Failed to load dataset: {error}</div>
  if (!dataset || !activeRange)
    return (
      <div className="app-status-loading">
        <div className="skeleton-hero">
          <div className="skeleton-line" style={{ width: '30%' }} />
          <div className="skeleton-line" style={{ width: '18%', height: 48 }} />
          <div className="skeleton-line" style={{ width: '60%' }} />
        </div>
      </div>
    )

  return (
    <div className="app">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="app-shell-header">
        <div className="app-shell-header-inner">
          <div className="brand-group">
            <span className="brand-dot" />
            <span className="brand-name">Comvi</span>
            <span className="brand-sep">/</span>
            <span className="brand-sub">Commercial Return Model</span>
          </div>

          <div className="period-switcher-group">
            <span className="period-label">Period</span>
            <div className="segmented">
              {periodOptions.map((o) => (
                <button
                  key={o.id}
                  className={o.id === period ? 'segmented-btn segmented-btn-active' : 'segmented-btn'}
                  onClick={() => setPeriod(o.id)}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>

          <div className="version-pill">
            <span className="version-pill-dot" />
            <span className="version-pill-label">Attribution</span>
            <span className="version-pill-id">{activeVersion.id}</span>
          </div>

          <button className="secondary-btn" onClick={() => setGovOpen(true)}>
            Governance edit
          </button>
        </div>
      </header>

      <nav className="level-nav" aria-label="Report level">
        <Tabs
          value={screen}
          onChange={setScreen}
          options={[
            { id: 'company', label: 'Company', count: 1 },
            { id: 'department', label: 'Department', count: departments.length },
            { id: 'individual', label: 'Individual', count: dataset.employees.length },
          ]}
        />
        {deptFilter && (
          <span className="filter-chip">
            Filtered to {deptFilter}
            <button className="filter-chip-clear" onClick={() => setDeptFilter(null)} aria-label="Clear department filter">
              ×
            </button>
          </span>
        )}
        <span className="scope-line">
          {dataset.employees.length} people · {departments.length} departments · {quartersClosed} quarter{quartersClosed === 1 ? '' : 's'} of
          closed deals
        </span>
      </nav>

      <main className="app-main" id="main-content">
        <div className="app-content">
          {screen === 'company' && (
            <CompanyView
              dataset={dataset}
              ledger={financialLedger}
              range={activeRange}
              periodLabel={periodOptions.find((o) => o.id === period)?.label ?? ''}
              pathologies={pathologies}
              onSelectDepartment={(dept) => goToIndividual({ dept })}
              onReviewFlagged={() => goToIndividual({ dept: null, flag: 'flagged' })}
            />
          )}
          {screen === 'department' && (
            <DepartmentView
              dataset={dataset}
              ledger={financialLedger}
              range={activeRange}
              onSelectDepartment={(dept) => goToIndividual({ dept })}
            />
          )}
          {screen === 'individual' && (
            <IndividualView
              dataset={dataset}
              ledger={financialLedger}
              range={activeRange}
              pathologies={pathologies}
              deptFilter={deptFilter}
              flagFilter={flagFilter}
              onFlagFilterChange={setFlagFilter}
            />
          )}
          <VersionHistory entries={history} />
        </div>
      </main>

      {govOpen && (
        <GovernancePanel
          currentVersionId={activeVersion.id}
          currentTable={activeVersion.table}
          minEffectiveFrom={
            quarterKey(minEffectiveFrom) > quarterKey(activeVersion.effectiveFrom) ? minEffectiveFrom : nextQuarter(activeVersion.effectiveFrom)
          }
          totalDeals={dataset.deals.length}
          onSubmit={handleGovernanceSubmit}
          onClose={() => setGovOpen(false)}
        />
      )}
    </div>
  )
}
