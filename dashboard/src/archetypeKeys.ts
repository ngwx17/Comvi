// The five attributionKey() values the engine's ATTRIBUTION table is keyed
// by (Rulebook §3, §4, §5) — mirrored here since attributionKey() only maps
// (archetype, triggerFlag) -> key, not the reverse enumeration.
export const ARCHETYPE_KEYS: { key: string; label: string }[] = [
  { key: 'new_logo:false', label: 'New-logo (standard)' },
  { key: 'new_logo:true', label: 'New-logo (consulting-scoped)' },
  { key: 'renewal_upsell:false', label: 'Renewal / upsell (clean)' },
  { key: 'renewal_upsell:true', label: 'Renewal / upsell (touched)' },
  { key: 'project_delivery:false', label: 'Project delivery' },
]

export const ILLUSTRATIVE_DEAL_AMOUNT = 1_000_000
