import { useEffect, useMemo, useRef, useState } from 'react'
import { buildFinancialLedger, buildLegacyLedger } from '@engine/ledgers.js'
import { addAttributionVersion, currentVersion } from '@engine/attribution.js'
import { datasetFromCsvTexts } from '@engine/datasetParse.js'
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
import { maxQuarter, nextQuarter, quarterKey } from './quarter'

type ViewId = 'company' | 'department' | 'individual'

export default function App() {
  const [files, setFiles] = useState<Record<string, string> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [datasetVersion, setDatasetVersion] = useState(0)
  const [view, setView] = useState<ViewId>('company')
  const [showGovernance, setShowGovernance] = useState(false)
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

  const minEffectiveFrom = useMemo(() => {
    if (!dataset || dataset.deals.length === 0) return '2023-Q1'
    return nextQuarter(maxQuarter(dataset.deals.map((d) => d.close_quarter)))
  }, [dataset])

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const activeVersion = useMemo(() => currentVersion(), [datasetVersion])

  function handleGovernanceSubmit(submission: GovernanceSubmission) {
    if (!dataset) return
    const prevStamps = new Map(dataset.deals.map((d) => [d.deal_id, d.attribution_version]))
    addAttributionVersion(submission.version)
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
  }

  if (error) return <div className="app-status error-text">Failed to load dataset: {error}</div>
  if (!dataset) return <div className="app-status">Loading dataset…</div>

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-header-title">
          <div>
            <span className="app-header-eyebrow">Glocomp · Problem 3</span>
            <h1>Commercial Return Model</h1>
          </div>
        </div>
        <button className="secondary-btn" onClick={() => setShowGovernance((v) => !v)}>
          {showGovernance ? 'Hide governance' : 'Governance edit'}
        </button>
      </header>

      <Tabs
        value={view}
        onChange={setView}
        options={[
          { id: 'company', label: 'Company' },
          { id: 'department', label: 'Department' },
          { id: 'individual', label: 'Individual' },
        ]}
      />

      <main className="app-main">
        <div className="app-content">
          {view === 'company' && <CompanyView dataset={dataset} ledger={financialLedger} />}
          {view === 'department' && <DepartmentView dataset={dataset} ledger={financialLedger} />}
          {view === 'individual' && (
            <IndividualView dataset={dataset} ledger={financialLedger} legacyLedger={legacyLedger} />
          )}
          <VersionHistory entries={history} />
        </div>

        {showGovernance && (
          <aside className="app-sidebar">
            <GovernancePanel
              currentVersionId={activeVersion.id}
              currentTable={activeVersion.table}
              minEffectiveFrom={
                quarterKey(minEffectiveFrom) > quarterKey(activeVersion.effectiveFrom)
                  ? minEffectiveFrom
                  : nextQuarter(activeVersion.effectiveFrom)
              }
              onSubmit={handleGovernanceSubmit}
            />
          </aside>
        )}
      </main>
    </div>
  )
}
