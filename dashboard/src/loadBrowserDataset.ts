import { datasetFromCsvTexts } from '@engine/datasetParse.js'
import type { Dataset } from '@engine/types.js'

export const DATASET_TABLES = [
  'employees',
  'deals',
  'deal_team',
  'logged_contribution_events',
  'employee_kpi_scheme',
  'employee_kpi_target',
  'employee_quarter_metrics',
  'pathology_lookup',
]

/** Fetches dataset_v2/*.csv from /dataset_v2 (see scripts/copy-dataset.mjs) as raw text, keyed by table name. */
export async function fetchDatasetFiles(): Promise<Record<string, string>> {
  const entries = await Promise.all(
    DATASET_TABLES.map(async (name) => {
      const res = await fetch(`/dataset_v2/${name}.csv`)
      if (!res.ok) throw new Error(`failed to fetch ${name}.csv: ${res.status}`)
      return [name, await res.text()] as const
    })
  )
  return Object.fromEntries(entries)
}

/** Fetches and parses the dataset in one step, via the shared engine parsing logic. */
export async function loadBrowserDataset(): Promise<Dataset> {
  return datasetFromCsvTexts(await fetchDatasetFiles())
}
