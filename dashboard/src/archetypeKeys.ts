// The five attributionKey() values the engine's ATTRIBUTION table is keyed
// by (Rulebook §3, §4, §5) — mirrored here since attributionKey() only maps
// (archetype, triggerFlag) -> key, not the reverse enumeration.
export const ARCHETYPE_KEYS: { key: string; label: string; help: string }[] = [
  { key: 'new_logo:false', label: 'New logo — standard', help: 'A new customer, no consulting scoping before close.' },
  {
    key: 'new_logo:true',
    label: 'New logo — consulting scoped',
    help: 'Consulting scoped the solution before the deal closed.',
  },
  { key: 'renewal_upsell:false', label: 'Renewal or upsell — clean', help: 'An existing customer renews or expands with no technical touch.' },
  {
    key: 'renewal_upsell:true',
    label: 'Renewal or upsell — technical touch',
    help: 'Sales Support or Consulting had a hands-on technical role before close.',
  },
  { key: 'project_delivery:false', label: 'Project delivery', help: 'Delivery-led work, split by logged hours on the delivery pool.' },
]

export const ILLUSTRATIVE_DEAL_AMOUNT = 1_000_000

// All five Role values (types.ts) — the weight editor must enumerate every
// role, not just the ones present as keys in a given archetype's current
// table, or a role absent from the source data (e.g. Delivery on
// new_logo:false) can never be added.
export const ALL_ROLES = ['Sales', 'Sales Support', 'Product Management', 'Consulting', 'Delivery'] as const

