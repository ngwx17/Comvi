# Synthetic Dataset Design v1
## Glocomp Systems / YEI 3.0 Problem 3 — Day 2 Build Spec

**Purpose:** this file translates every locked decision in `Attribution_Rulebook_v2.md` into a concrete, buildable dataset spec — entities, fields, counts, and named pathologies — so nothing gets lost once you're heads-down generating rows. If a field exists in this doc, it exists because a rulebook section requires it; each table below cites the section.

**Scale (per scoping notes):** ~30 employees across 5 functions, ~150 deals over 8 quarters.

**Build order:** employees → deals → linked-deal pairs → planted pathologies → validation pass (row counts, sum-to-100 spot check, pathology visibility check). Do not write the calculation engine (Day 3) until this dataset validates.

---

## 1. Entity: Employees

~30 rows. Function distribution should roughly mirror a real commercial org — top-heavy in Sales, thin in Consulting.

| Field | Type | Notes |
|---|---|---|
| `employee_id` | string | e.g. `EMP-001` |
| `name` | string | Synthetic, not real people |
| `function` | enum | `Sales`, `Sales Support`, `Product Management`, `Consulting`, `Delivery` |
| `comp_type` | enum | `bonus-based`, `commission-based` — required by the brief (Mission bullet: "Distinguishes between bonus-based and commission or incentive-based employees") |
| `approved_kpi_scheme` | struct | List of (KPI type, weight) pairs — see Section 5, KPI heterogeneity |
| `base_salary` | number (RM, annual) | Fixed cost |
| `benefits_cost` | number (RM, annual) | Fixed cost |
| `training_cost` | number (RM, annual) | Fixed cost |
| `entertainment_allowance` | number (RM, annual) | Fixed cost baseline only. **Actual spend is tracked separately, per quarter — see Section 4.1 pathology 2, `entertainment_spend_actual`.** Don't conflate the allowance (a budgeted fixed cost) with actual spend (a behavioural signal); they're different fields serving different purposes. |
| `department` | enum | Maps to `function` for department-level CRR rollup |
| `manager_id` | string, nullable | Needed for the override-path approver logic (Rulebook §8.1) |

**Suggested headcount split** (30 total): Sales 10, Sales Support 6, Product Management 4, Consulting 5, Delivery 5.
*Rationale:* Sales is always the largest function in a commercial org; Delivery and Consulting need enough headcount that the hours-proportional split (Rulebook §5.1) has more than 2 people to distribute across on the bigger delivery deals.

### 1.1 Entity: Employee-Quarter Metrics (NEW — required for pathology 2)

The static employee table above can't carry a value that varies by quarter. This is a separate, second table: one row per (employee, quarter), Sales function only.

| Field | Type | Notes |
|---|---|---|
| `employee_id` | string | FK to Section 1 |
| `quarter` | string | e.g. `2024-Q3` |
| `entertainment_spend_actual` | number (RM) | Actual spend that quarter — the behavioural signal, distinct from the fixed `entertainment_allowance` baseline |

**Row count:** 10 Sales reps × 8 quarters = 80 rows. Small table, cheap to generate, but don't skip it — pathology 2's Condition A has no data to check against without it.

---

## 2. Entity: Deals

~150 rows, spread across 8 quarters. Every deal belongs to exactly one archetype (Rulebook §2.1).

### 2.1 Core fields (every deal)

| Field | Type | Notes |
|---|---|---|
| `deal_id` | string | e.g. `DEAL-0001` |
| `parent_account_id` | string | Customer account. Shared across linked deals — Rulebook §2.1 |
| `linked_deal_id` | string, nullable | Points to the paired deal if this one is half of a new-logo + delivery pair |
| `archetype` | enum | `new_logo`, `renewal_upsell`, `project_delivery` |
| `close_quarter` | string | e.g. `2024-Q3`. Drives the 8-quarter spread and monthly/quarterly rollup views |
| `revenue` | number (RM) | Recognised at invoice per Rulebook §4.1 (scoping notes) |
| `ngp_margin_pct` | number | **Must differ by revenue type** — hardware/resale thin (~15-20%), services/delivery fat (~40-50%). Scoping notes Day 2 requirement |
| `ngp` | number (RM) | `revenue × ngp_margin_pct` |
| `collection_lag_days` | number | Days between invoice and cash collection — drives the "collected NGP" figure in CRR (Rulebook §1, Scoping §4.5) |
| `collected_flag` | boolean | Whether cash has actually landed as of the dataset's "current date" — needed so CRR can show partially-collected periods realistically |
| `deal_team` | list of `employee_id` | Everyone named on the deal, financial + recognition roles combined |

### 2.2 Archetype-specific trigger fields

| Field | Applies to | Type | Notes |
|---|---|---|---|
| `consulting_scoping_involved` | `new_logo` only | boolean | Selects standard vs. consulting-scoped split — Rulebook §3 |
| `renewal_technical_touch_involved` | `renewal_upsell` only | boolean | Selects clean vs. touched split — Rulebook §4 (v2 revision) |
| `logged_hours_by_employee` | `project_delivery` only | dict {employee_id: hours} | Drives the intra-pool delivery split — Rulebook §5.1. Only Delivery-function employees should appear here |
| `has_ongoing_customization` | `project_delivery` only | boolean | Optional flag to justify a PM weight bump via the role-toggle UI in a demo — not required for v1 calc engine, useful for a Day 4 UI demo moment |

### 2.3 Recognition-ledger support fields

| Field | Type | Notes |
|---|---|---|
| `logged_contribution_events` | list of (employee_id, event_type) | Required for the materiality trigger — Rulebook §6.2. Event types: `scoping_workshop`, `demo_delivered`, `rfp_section_authored`, `architecture_doc_produced`, `delivery_hours_booked`, `change_order_handled`, `collection_call_made` |

**Why this field matters more than it looks:** without it, the materiality gate in §6.2 has nothing to check against and recognition credit silently reverts to "everyone named on the deal team," which is exactly the credit-inflation failure mode §6.2 exists to prevent. Every deal needs at least one logged event per role you intend to recognise on it — don't leave this as an afterthought once the percentage fields are filled in.

---

## 3. Deal Count Allocation (150 total, 8 quarters)

| Archetype | Count | Rationale |
|---|---|---|
| New-logo, standard | 45 | Most common motion for a growing commercial team |
| New-logo, consulting-scoped | 20 | Deliberately a minority — makes the pathology (below) mean something; if half of all new-logo deals were scoped, "uncredited scoping" wouldn't read as a real finding |
| Renewal/upsell, clean | 45 | Majority of renewals, consistent with the "predominantly Sales-owned" assumption stated in Rulebook §4 |
| Renewal/upsell, touched | **3–4** | Locked count from the earlier decision — small and deliberate, not a round number |
| Project delivery, linked to a new-logo deal | ~25 | Roughly 40–50% of new-logo deals carry an implementation, per Rulebook §2.1 |
| Project delivery, standalone | ~10 | Delivery work not tied to a new-logo win in this dataset window (e.g. project sold in a prior period, or an expansion-driven implementation) |

**Running total check:** 45 + 20 + 45 + 4 + 25 + 10 = 149 → round to 150 by adding one more standard new-logo deal. Recheck this arithmetic once real generation starts; treat 150 as a target, not a hard constraint that should distort the ratios above.

**Quarter spread:** roughly 18–19 deals per quarter. Don't distribute perfectly evenly — real pipelines are lumpy. A deliberately light quarter and a deliberately heavy quarter (e.g. one quarter with a big project delivery close) gives the quarterly view (a roadmapped feature, Scoping §5) something to show if you ever get to it, and makes the 8-quarter time series look real rather than synthetic-flat.

---

## 4. Planted Pathologies

Three from the scoping notes (Day 2 plan) plus the renewal pathology added during the rulebook stress test. **All four should be independently identifiable in the dashboard** — that's the actual test of whether the model works, not just whether the numbers sum to 100.

| # | Pathology | Mechanism | Source |
|---|---|---|---|
| 1 | Consulting person carrying uncredited deals | Seed several `consulting_scoping_involved = true` deals but record the deal team / historical credit as if the standard split applied — i.e. how Glocomp tracks it today, before your model. Contrast against what the model outputs once the flag is read correctly. | Rulebook §3, Scoping §4.2, §6 |
| 2 | High-entertainment / low-return rep | **Both conditions required, within the Sales function, same rolling 4-quarter window:** (a) Entertainment Spend Ratio ≥ 1.5× the Sales-function peer average for that period; (b) Collected NGP Attributed ≤ 25th percentile within Sales function for that period. Requires a periodic `entertainment_spend_actual` field per Sales employee (quarterly, not just the annual allowance baseline). Plant one rep at ~2× peer spend and bottom ~10% NGP attribution, sustained but not perfectly flat across 4 quarters. | Scoping §4.2 (Day 2 plan) |
| 3 | High-revenue / low-NGP box-shifter | **Both conditions required, within the Sales function, same rolling 4-quarter window:** (a) Revenue ≥ 75th percentile within Sales function; (b) revenue-weighted average `ngp_margin_pct` across the rep's own deals ≤ 25th percentile within Sales function. No new field needed — falls directly out of deal mix. Plant one rep whose deals cluster in low-margin new-logo hardware/resale (revenue top ~10%, margin bottom ~10%). | Scoping §4.2 (Day 2 plan) |
| 4 | Renewal technical touch, uncredited under a flat model | The 3–4 planted `renewal_technical_touch_involved = true` deals (Section 3 above). Demo contrast: run these through the *old* flat-split design (Sales Support/Consulting get paid regardless) vs. the current trigger-based design, to show the same "before our model / after our model" contrast used for pathology #1. | Rulebook §4 v2 revision |

**Recommended framing for the pitch:** pathologies 1 and 4 are structurally the same demo move (trigger correctly read vs. ignored) applied to two different archetypes. Pathologies 2 and 3 are both "why revenue-only measurement misidentifies good performers" — one via cost, one via margin. Presenting them as two pairs, not four unrelated anecdotes, will read as more designed and less like a scavenger hunt of edge cases.

### 4.1 Threshold design principle (pathologies 2 and 3)

Both thresholds are **percentile-based within the Sales function, not fixed absolute values.** Same principle as the §6.3 gross-up factor: a derived number survives "why this figure?" in a way an asserted one doesn't. "RM50,000 of entertainment spend is too much" invites a defensible counter-question; "1.5× what your peers spent, sustained across four quarters" doesn't.

Both pathologies require **two conditions simultaneously, over the same rolling 4-quarter window**, not a single-period spike:

| Pathology | Condition A | Condition B |
|---|---|---|
| 2 — entertainment/return | Entertainment Spend Ratio ≥ 1.5× Sales-function peer average | Collected NGP Attributed ≤ 25th percentile within Sales function |
| 3 — revenue/NGP | Revenue ≥ 75th percentile within Sales function | Revenue-weighted avg. `ngp_margin_pct` ≤ 25th percentile within Sales function |

**Why percentile rank over standard deviation:** with only ~10 Sales reps in this dataset, a stdev-based threshold is unstable at that sample size. Percentile rank degrades more gracefully and is honest about the dataset being small and synthetic rather than statistically rigorous — don't overclaim rigor the sample size can't support.

**Why the 4-quarter window:** guards against a single bad quarter (one large client dinner, one thin-margin deal) triggering a false flag. If a judge asks "what if it was just a one-off," the model already has an answer.

---

## 5. KPI Heterogeneity Support

Required for the Attainment Index (Scoping §4.4: `Actual ÷ Approved Target`, weighted per employee's approved scheme) and the recognition-ledger gross-up (Rulebook §6.3).

### 5.1 Two tables, not one

`weight` and `approved_target` don't vary on the same axis, so they can't share a table. This is the same shape problem as §1.1, one dimension deeper — KPI data is **(employee, kpi_type, quarter)**.

**Table A — `employee_kpi_scheme`** (static, set annually as part of the approved scheme):

| Field | Type | Notes |
|---|---|---|
| `employee_id` | string | FK to Section 1 |
| `kpi_type` | enum | `revenue`, `ngp`, `collections`, `non_financial` — see §5.3 on EBITDA |
| `weight` | number | Sums to 100% per employee |

Row count: ~30 employees × 2–3 KPIs ≈ 75 rows.

**Table B — `employee_kpi_target`** (periodic):

| Field | Type | Notes |
|---|---|---|
| `employee_id` | string | FK |
| `kpi_type` | enum | FK, must exist in that employee's scheme |
| `quarter` | string | e.g. `2024-Q3` |
| `approved_target` | number | The raw, pre-gross-up target |

Row count: ~75 × 8 quarters ≈ 600 rows. Trivial to generate, but too many to eyeball — factor this into the Day 3 hand-verification step (verify 3 employees fully, not 3 random rows).

`actual` is **not stored** — it is derived at rollup. See §5.2, which is the part most likely to go wrong.

### 5.2 Which ledger feeds `actual` — pin this before Day 3

**Rule: KPI attainment reads the recognition ledger. CRR reads the financial ledger.** (Rulebook §1.)

So for `revenue` and `ngp` KPIs:

```
attainment_i = recognition_credited_value_i / (approved_target_i × gross_up_factor)
```

**Why this needs to be written down rather than assumed:** on Day 3 the financial-ledger figure will already be computed and sitting there. Wiring attainment to it is the path of least resistance, produces entirely plausible-looking output, and silently collapses the two-ledger distinction that the whole pitch rests on — while the documentation still describes it correctly. This is the single highest-risk wiring decision in the build, precisely because the failure is invisible.

**Verification step for Day 3:** pick one deal with 4 credited roles. Confirm the financial ledger sums to the deal value exactly once, and that the four attainment figures each reference the full deal value against grossed-up targets. If the four attainment numerators sum to the deal value, the wiring is wrong.

For `collections`: actual = collected amount attributed, using `collected_flag` and `collection_lag_days`. For `non_financial`: sourced from the proxy fields in §5.4, no ledger involved.

### 5.3 EBITDA is deliberately not an individual KPI

Dropped from the individual KPI enum. Individual-level EBITDA requires allocating overhead per head, which is a contested accounting question with no defensible general answer — and Reasoning Principle #4 says a number without a sayable rationale isn't ready.

**EBITDA is reported at department and company level only.** The individual-level equivalent is already CRR, which is better defined and is the metric you're leading with anyway.

**Say this deliberately in the proposal rather than hiding the omission:** "we kept EBITDA above the individual line because per-head overhead allocation isn't defensible" is a credibility gain with a finance judge. A fudged per-person EBITDA figure is a credibility loss with exactly the same person.

### 5.4 Non-financial KPI

The brief explicitly lists this as a KPI type. Don't skip it because it's harder to synthesize — a simple proxy (`training_completion_pct`, `internal_nps_score`) is enough to make the Attainment Index credible across all five functions, and its absence is a visible gap if a judge asks about the non-financial measures the brief mentions.

### 5.5 Target phasing — avoid manufactured noise

Section 3 deliberately specifies lumpy quarterly deal distribution (realistic pipelines aren't flat). If targets are set as annual ÷ 4, the Attainment Index will swing hard quarter to quarter as an artifact of that generation choice, not as signal.

Pick one: phase quarterly targets to match expected lumpiness (Q4-heavy is the typical pattern in tech sales), **or** present attainment on a rolling 4-quarter basis, consistent with how the §4.1 pathology thresholds already work. The rolling-window option is cheaper and already consistent with the rest of the model — prefer it unless quarterly phasing gives the dashboard something visibly better to show.

### 5.6 Gross-up factor

Compute from the dataset once deals exist — average number of roles recognised per deal, by archetype (Rulebook §6.3). Don't hardcode it; derive it, consistent with every other defensible-number pattern in this build.

---

## 6. Validation Checklist (run before Day 3 engine work starts)

- [ ] Every deal's financial ledger sums to exactly 100% by construction (should be guaranteed by using the normalize-on-read mechanism from the start, per Rulebook §7 — don't hand-enter percentages per deal)
- [ ] Every `project_delivery` deal's `logged_hours_by_employee` contains only Delivery-function employees, and hours are non-trivial (no deal with a single employee logging 1 hour)
- [ ] Every deal with a nonzero recognition claim has at least one matching entry in `logged_contribution_events` for that role (materiality gate has something to check)
- [ ] Linked-deal pairs share a `parent_account_id` and reference each other via `linked_deal_id`; no deal references a `linked_deal_id` that doesn't exist
- [ ] All 4 planted pathologies are traceable to specific `deal_id`s — keep a short lookup list side-by-side so you can find them instantly during Day 6 video scripting
- [ ] `ngp_margin_pct` is visibly bimodal (thin hardware, fat services) when plotted, not a flat average
- [ ] Renewal touch-deal count is exactly 3–4, not accidentally regenerated to a round number like 10
- [ ] Row counts: ~30 employees, ~150 deals, deal archetype counts matching Section 3 (±1 for the rounding note)
- [ ] `employee_quarter_metrics` has 80 rows (10 Sales × 8 quarters); `employee_kpi_scheme` weights sum to 100% per employee; every `employee_kpi_target` row references a `kpi_type` that exists in that employee's scheme
- [ ] **Ledger wiring check (§5.2)** — on one 4-role deal, confirm the financial ledger sums to deal value exactly once, and that the four attainment numerators each equal the *full* deal value. If they sum to deal value instead, attainment is wrongly wired to the financial ledger and the two-ledger model is broken in the numbers
- [ ] No `ebitda_contribution` rows exist at individual level (§5.3) — EBITDA appears only in department/company rollups

---

## 7. Explicitly Out of Scope for This Dataset

Per Scoping §5 (roadmap-only items) — do not build synthetic support for these, even if it seems easy while you're already generating data:

- Forecasting / pipeline (unclosed deals)
- User roles / permissions data
- Integration source fields (SAP IDs, SharePoint references, etc.)
- Monthly-level granularity below quarter (unless close_quarter dates are just naturally spread across months, which is fine — don't build a separate monthly aggregation layer)
