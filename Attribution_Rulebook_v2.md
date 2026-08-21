# Attribution Rulebook v2
## Glocomp Systems / YEI 3.0 Problem 3

**Status:** All three archetypes drafted. Recognition ledger rules drafted. Enforcement mechanism and override path specified. Hand stress-test complete (3 cases) — two design gaps found and fixed. Rulebook is now ready for dataset design.

**Changes from v1 WIP:**
- Added Section 2.1 (linked-deal rule) — resolves cross-archetype double counting
- Added Section 5 (project delivery archetype, full)
- Added Section 6 (recognition ledger rules, per archetype)
- Added Section 7 (sum-to-100 enforcement mechanism)
- Added Section 8 (override path)

**Changes from first v2 draft, made after stress-testing (see Section 10a):**
- Renewal / upsell (Section 4) converted from a flat split to a trigger-based variant (`renewal_technical_touch_involved`), mirroring new-logo — the flat design was paying financial credit to Sales Support/Consulting on renewals with zero logged activity, violating Reasoning Principle #1.
- Project delivery recognition defaults (Section 6.2) changed from blanket-excluding Sales and Product Management to materiality-gating them, consistent with how every other conditional role in the rulebook is treated.

Companion files: `Problem3_Glocomp_Scoping_Notes.md`, `Attribution_Rulebook_v1_WIP.md`

---

## 1. Core Mechanism (locked, unchanged from v1)

| Ledger | Constraint | Purpose |
|---|---|---|
| **Financial ledger** | Sums to **exactly 100%** per deal | Drives all money math — NGP, EBITDA, CRR. No double counting. |
| **Recognition ledger** | Full-value crediting, no sum constraint | KPI attainment and coaching visibility. Credits support functions without inflating company-level NGP. |

Mapped to established sales-compensation practice:
- Financial ledger = **split crediting**
- Recognition ledger = **double / multiple crediting** with quota gross-up

Source basis: WorldatWork sales compensation research on crediting practices; presales literature on cross-functional deal teams.

---

## 2. Archetypes — Locked at Three

1. New-logo sale *(two trigger-based variants)*
2. Renewal / upsell *(flat)*
3. Project delivery *(flat, role-toggle handles variation)*

### 2.1 Linked-deal rule (NEW — resolves cross-archetype double counting)

**Problem this closes:** a new-logo win that includes an implementation could be read as belonging to both archetype 1 and archetype 3. If both splits applied to the same revenue, the financial ledger would sum to 200% on that deal — the exact failure the two-ledger model claims to prevent.

**Rule:** Every ringgit of revenue sits in exactly one deal. Every deal carries exactly one archetype.

A new-logo win with an attached implementation project is recorded as **two linked deals** sharing a `parent_account_id`:

| Deal | Archetype | Revenue content |
|---|---|---|
| Deal A | New-logo sale | Product / hardware / software resale, licences |
| Deal B | Project delivery | Professional services, implementation SOW |

**Why this is the right resolution, not a workaround:** systems integrators genuinely book these separately — separate purchase orders, materially different NGP margins (hardware thin, services fat, per scoping notes Day 2), and different revenue-recognition timing. The model matches the accounting rather than fighting it.

**Consequence for the dataset:** add `parent_account_id` and `linked_deal_id` fields. Roughly 40–50% of new-logo deals should carry a linked delivery deal; the rest are pure resale.

**Consequence for the pitch:** gives a one-sentence answer to the hardest question a finance judge can ask. *"Revenue is never attributed twice because each ringgit sits in exactly one deal, and each deal has exactly one archetype."*

**Alternative considered and rejected — nested pools.** Split each deal first between a sell-side and a deliver-side pool, then apply role splits within each pool. Mathematically sound, but introduces a second layer of percentages with no literature to anchor them, and doubles the configuration surface in the Day 4 UI. Hold this in Q&A prep as the considered alternative.

### Terminology note
**"New logo"** = a deal with a customer not previously held. Structural difference driving the archetype split: new-logo deals carry higher discovery/scoping burden (unfamiliar client, longer cycle, higher origination risk); renewals start from an established relationship and proven technical fit.

---

## 3. Archetype 1 — New-Logo Sale (unchanged from v1)

Two trigger-based variants, selected mechanically by the boolean flag `consulting_scoping_involved` per deal.

| Role | Standard | Consulting-scoped |
|---|---|---|
| Sales | 55% | 45% |
| Sales Support | 30% | 20% |
| Product Management | 10% | 10% |
| Consulting | 5% | 25% |
| **Total** | **100%** | **100%** |

### Rationale per role

- **Sales (55/45)** — owns the client relationship, negotiates commercial terms, carries close risk. Largest single share in both variants, never a majority alone: the win was not solo. Compresses under the scoped variant because a scoped deal is a longer, higher-touch cycle where Sales leans on Consulting to de-risk the client's decision.
- **Sales Support (30/20)** — technical discovery, solution design, demos, RFP response. Often decisive in competitive deals, but doesn't own the commercial relationship or carry quota risk. **Compresses the most (–10pts)** under the scoped variant: Consulting's pre-close scoping *substitutes for* part of Sales Support's technical-validation function. Weight comes out of the displaced role, not spread proportionally.
- **Product Management (10/10)** — consulted for fit and roadmap alignment. Advisory rather than deal-critical. Unchanged across variants because scoping involvement doesn't alter the product-fit question.
- **Consulting (5/25)** — near-zero when uninvolved pre-close; substantial when running scoping workshops or feasibility reads before signature. Common pattern at systems integrators where clients need feasibility assessment before committing.

### Planted pathology (demo moment)
Seed deals where `consulting_scoping_involved = true` but credit was recorded under the standard split — i.e. how most companies actually track it today. Contrast status quo vs. model output.

*Pitch line: "Here's what the current system misses. Here's what ours catches."*

---

## 4. Archetype 2 — Renewal / Upsell (REVISED — trigger variant added)

**Two trigger-based variants, mirroring the new-logo mechanism.** v2 revision: the flat single-split design failed its own stress test (Section 10a, Case B) — it paid financial credit to Sales Support and Consulting on every renewal, including ones with zero logged technical activity, which directly violates Reasoning Principle #1 ("substitution, not addition — the weight comes out of the displaced role"). New-logo already resolves the equivalent problem with a boolean trigger; renewal now uses the same mechanism instead of a separate design.

**Trigger:** boolean flag `renewal_technical_touch_involved` per deal in the synthetic dataset, set true only when a logged Sales Support or Consulting event exists on that renewal (re-demo, technical re-validation, scope-expansion review).

| Role | Clean renewal | Touched renewal |
|---|---|---|
| Sales | 85% | 70% |
| Product Management | 15% | 15% |
| Sales Support | 0% | 10% |
| Consulting | 0% | 5% |
| **Total** | **100%** | **100%** |

### Rationale per role

- **Sales (85/70)** — owns account relationship end-to-end; drives renewal and upsell conversation and negotiation. On a clean renewal this is effectively the entire job, hence 85%. Compresses on a touched renewal for the same reason Sales compresses in the new-logo scoped variant: real technical work by another role displaces some of Sales' share.
- **Product Management (15/15)** — unchanged across variants, matching the new-logo pattern for PM. "Upsell" implies scope expansion into new modules/use cases, which needs a fit and roadmap check regardless of whether Sales Support or Consulting also engaged. This is a product-fit question, not a technical-validation question, so it doesn't move with the trigger.
- **Sales Support (0/10)** — zero by default because the stated assumption is that renewals are predominantly Sales-owned; a role with no logged activity on a deal should not carry financial credit on it. Rises to 10% only when a logged technical touch exists — the same evidentiary bar the recognition ledger already applies (Section 6.2), now applied to money as well.
- **Consulting (0/5)** — same logic as Sales Support, lower weight reflecting rarer and lighter involvement.

**Stated assumption (declare explicitly in the proposal PDF):** Sales Support and Consulting do not meaningfully re-engage on renewals at Glocomp *by default*, but the model does not assert this is always true — it conditions the split on evidence per deal rather than asserting a blanket rule. This is a stronger claim than v1's flat split, not a weaker one: "we pay credit only where we can show activity" survives scrutiny that "we assume they never touch it, except when they get paid anyway" does not.

**Dataset requirement (Day 2):** plant **3–4 renewal deals** (out of the full renewal set) with `renewal_technical_touch_involved = true` and a logged Sales Support or Consulting event — e.g. a re-demo, a technical re-validation ahead of a larger upsell. This justifies the nonzero default with actual data and produces a second small demo moment (paralleling the new-logo `consulting_scoping_involved` pathology) at near-zero extra build cost. The remaining renewal deals should show no technical involvement and use the clean-renewal split, so the "rarely, not never" pattern is visible in the data, not just asserted.

**Interaction with the linked-deal rule:** a large upsell that pulls an implementation project behind it splits into two linked deals per Section 2.1. The upsell portion uses this archetype (clean or touched variant); the implementation uses archetype 3.

---

## 5. Archetype 3 — Project Delivery (NEW)

**Single flat split.** Structurally inverted from archetypes 1 and 2 — this is post-close work, so role weighting flips and the delivery function carries the largest share for the first time.

### Note on the v1 directional guidance
The v1 draft proposed Consulting + backend at 60–70% combined and Sales + Sales Support at 10–15% combined. Those ranges do not sum to 100 — they leave 15–30 points unallocated. The residual roles do not genuinely consume that much, so the delivery side runs above the stated range. Deviation is deliberate and recorded here.

### Financial ledger defaults

| Role | Default % | Rationale (one line, sayable to a CFO) |
|---|---|---|
| Delivery / backend engineering | 50% | Performs the work the customer is paying for. Largest share in any archetype — this inversion is the reason the archetype exists as a separate construct. |
| Consulting | 30% | Solution architecture, delivery governance, client-side decision management. Fewer hours than engineering, disproportionate influence on whether the project lands to spec. |
| Sales | 10% | Not a courtesy share. Owns commercial escalation, change orders, and **collection** on milestone invoices — collections is an explicit requirement in the brief. |
| Product Management | 5% | Vendor escalation, licensing, support entitlement. Low by default; raised via the role-toggle where the project carries ongoing customization. |
| Sales Support | 5% | Handoff continuity only. See Section 5.2. |
| **Total** | **100%** | |

### 5.1 Intra-pool split by logged hours (recommended)

**The objection this pre-empts:** *"You have timesheets. Why are you guessing at delivery splits?"* This is fair and it is specific to archetype 3. Pre-close contribution is unobservable; post-close effort is billed by the hour.

**Rule:** the 50% delivery pool is split among individual delivery staff **in proportion to logged project hours**, not by a fixed intra-pool rule. Fixed percentages define the pool boundaries only.

**Principle to state in the pitch:** *attribute by rule where effort is unobservable, attribute by measurement where it is observable.*

**Cost:** one `logged_hours` column in the synthetic dataset and a groupby in the Day 3 engine. Low cost, high defensive value.

**Constraint:** hours-based splitting applies only within the delivery pool. Do not extend it to Consulting — consulting influence is not proportional to hours, and the model should not claim it is.

### 5.2 The presales-liaison question — resolved

The v1 draft left open whether presales/Sales Support holding a liaison role through delivery justifies a nonzero financial share.

**Resolution:** financial credit follows work that changes the economics of the deal. Relationship continuity through delivery does not. Sales Support therefore takes a token 5% financially and receives **full participation credit in the recognition ledger** on every delivery project they remain attached to.

**Why this matters beyond archetype 3:** this is the clearest demonstration available that the two-ledger model does real work. It resolves a genuine attribution dispute that a single-ledger model can only resolve by fudging a percentage upward or dismissing the role entirely. Use it in the pitch.

### 5.3 Why no trigger variant here

The tempting variant is consulting-led vs. pure-execution delivery — a ~30-point swing comparable in size to the new-logo case. It is not built, because the mechanism already exists: toggling Consulting off in the Medium governance UI renormalises the remainder automatically (Section 7). Use the feature already being built rather than adding a second boolean flag.

This keeps the variant count at one across the whole rulebook, and the justification for that single variant is materiality plus literature support — neither of which the delivery case has to the same degree.

---

## 6. Recognition Ledger Rules (NEW)

**Why this section matters disproportionately:** the two-ledger model is the centrepiece of the pitch, and v1 specified only the financial half. A judge who finds the idea compelling will immediately ask how recognition credit is granted. "Operates independently, no sum constraint" is not an answer.

### 6.1 Mechanism

Recognition credit uses **goal-based full-value crediting with quota gross-up** — the mechanism already named in Section 1.

- Each materially-involved role receives the **full deal value** against their KPI attainment.
- Their approved target is **grossed up** to reflect that credit is shared.
- Recognition credit **never** enters NGP, EBITDA, or CRR. It feeds the Attainment Index (scoping notes 4.4) only.

**Worked illustration.** A RM1,000,000 new-logo deal, consulting-scoped variant:

| Role | Financial ledger | Recognition ledger |
|---|---|---|
| Sales | RM450,000 | RM1,000,000 against grossed-up target |
| Sales Support | RM200,000 | RM1,000,000 against grossed-up target |
| Product Management | RM100,000 | RM1,000,000 against grossed-up target |
| Consulting | RM250,000 | RM1,000,000 against grossed-up target |
| **Company total** | **RM1,000,000** | *(not summed — not a financial figure)* |

The company-level P&L sees RM1,000,000 exactly once. Four people can each say they worked a million-ringgit deal. Both statements are true simultaneously. That is the whole point.

### 6.2 Materiality trigger (prevents credit inflation)

Without a threshold, everyone claims everything and the recognition ledger becomes noise. A role qualifies for recognition credit on a deal only if **both** conditions hold:

1. The individual is named on the deal team record, **and**
2. At least one logged contribution event exists (scoping workshop, demo delivered, RFP section authored, architecture document produced, delivery hours booked).

| Archetype | Roles recognised by default | Notes |
|---|---|---|
| New-logo (standard) | Sales, Sales Support, Product Management | Consulting only if the flag is true |
| New-logo (consulting-scoped) | Sales, Sales Support, Product Management, Consulting | All four by construction |
| Renewal / upsell (clean) | Sales, Product Management | Sales Support / Consulting excluded — no financial share and no logged event |
| Renewal / upsell (touched) | Sales, Product Management, Sales Support, Consulting | All four — the trigger that unlocks financial credit (Section 4) unlocks recognition too |
| Project delivery | Delivery, Consulting, Sales Support | Sales, Product Management recognised only on logged event — see revision note below |

**v2 revision (fixes stress-test Case A/C):** the original table blanket-excluded Sales and Product Management from delivery recognition regardless of activity, while giving Sales Support full recognition credit despite only a 5% financial share. That's backwards — the role doing more financially-material work (Sales owns collections and change-order escalation, a real and defined duty per Section 5) was excluded, while a smaller share got full credit by default. Sales and PM are now **materiality-gated** using the same rule already applied to Sales Support/Consulting elsewhere in this section (6.2 general rule): named on the deal team, plus at least one logged contribution event (a change order handled, a licensing escalation, a milestone collection call). No event, no recognition credit — consistent with how every other conditional role in this rulebook is treated.

### 6.3 Quota gross-up

Because recognition credit is shared, targets must be grossed up or attainment inflates across the board. Gross-up factor per role = the historical average number of roles credited per deal in that role's archetype mix.

**Keep this simple for the build:** compute the factor from the synthetic dataset rather than asserting it. This turns a potentially arbitrary number into a derived one — the same defensive move used throughout the rulebook.

---

## 7. Sum-to-100 Enforcement Mechanism (NEW)

The v1 open item required "a mechanism, not an intention."

**Rule:** store **raw weights**, normalise on read.

```
effective_share_i = weight_i / Σ(weights)
```

**Consequences:**
- Sum-to-100 becomes structurally impossible to violate. There is nothing to validate, because there is no state in which the invariant can be false.
- The role-toggle feature becomes free: toggling a role off sets its weight to zero and the remainder renormalises automatically.
- The Medium UI edits weights; it displays normalised percentages.

**Guard against a real failure mode:** proportional renormalisation after a toggle can produce a split nobody explicitly endorsed. The override log (Section 8) must therefore capture the **resulting normalised split**, not merely the edit that triggered it.

---

## 8. Override Path (NEW)

Without this, "governance-configurable defaults" is a claim rather than a feature. Three components:

### 8.1 Named approver
Any change requires approval from the department head of **every role whose share decreases**. Roles gaining share do not need to approve — they have no incentive to object. This deliberately routes approval to the party with the incentive to scrutinise.

### 8.2 Logged reason
Free-text justification, mandatory, stored with the change. Governance practice on shared crediting is explicit that splits should be mutually approved by the managers involved and the approval documented.

### 8.3 Effective-dating (the part that matters)
Attribution version is **stamped onto each deal at close**. Configuration changes apply **forward only** and never retroactively to closed periods.

**Why this is non-negotiable:** without it, a configuration change silently rewrites historical CRR, and the metric stops being auditable. That is a worse governance failure than arbitrary defaults, because arbitrary defaults are at least visible.

**Build scope:** implement the version stamp on Day 3. An "as-booked vs. as-if-current" comparison toggle is a nice-to-have — roadmap it, do not build it before the Day 5 freeze.

---

## 9. Dashboard Scope (Day 4 — do not start early)

Governance-configurable attribution UI, scoped at **"Medium"**. Unchanged from v1.

| | In scope | Out of scope |
|---|---|---|
| **Medium (chosen)** | Edit split weight per role within an archetype (normalisation handles sum-to-100). Toggle which roles participate. CRR recalculates live. | — |
| **Broad (rejected)** | — | Redefining archetypes, KPI weightings, cost categories. Out of scope for a 6-day solo build. |

The Medium UI is the designed mitigation for wrong assumptions — including the renewal assumption in Section 4 and the delivery-variant decision in 5.3. Make this connection explicit in the pitch: *the model does not require the assumptions to be right, it requires them to be adjustable.*

---

## 10a. Stress Test — Record (completed before dataset design)

Three deals walked by hand end-to-end through both ledgers.

- **Case A — linked new-logo (scoped) + delivery deal.** Financial ledger clean on both deals (sums to 100% each). Surfaced the recognition-ledger asymmetry fixed in Section 6.2.
- **Case B — planted renewal touch-deal vs. a clean renewal.** Financial ledger arithmetic was correct but the *design* was wrong: the flat renewal split paid Sales Support/Consulting on deals with zero logged activity. Fixed by converting renewal to a trigger variant (Section 4).
- **Case C — standalone delivery deal, uneven logged hours.** Hours-proportional intra-pool split (Section 5.1) confirmed correct. Recognition-ledger asymmetry from Case A confirmed structural, not a one-off.

**Outcome:** the underlying arithmetic mechanism (normalize-on-read, hours-proportional split) had no bugs. Both findings were design gaps — cases where a rule was internally inconsistent with a principle stated elsewhere in the same document. Both are now fixed in Sections 4 and 6.2.

---

## 10. Remaining Before v1 Is Declared Final

**Closed since last revision:**
- [x] **Linked-deal rule** — confirmed. Applies as written in Section 2.1.
- [x] **`logged_hours`** — confirmed for inclusion in the Day 2 dataset (drives the Section 5.1 intra-pool split).
- [x] **Renewal nonzero-vs-zero** — nonzero confirmed, with 3–4 planted touch-deals as the data justification (Section 4).

**Still open:**
- [ ] **Hand stress-test 2–3 deals** through the completed rulebook. Suggested cases: (a) a new-logo deal with a linked delivery project, tracing both deals end to end through the financial and recognition ledgers; (b) one of the planted renewal touch-deals, to confirm the nonzero split behaves correctly and a clean renewal correctly zeroes out Sales Support/Consulting recognition; (c) a delivery project with uneven logged hours, to verify the intra-pool split. Catching an indefensible split here costs an hour; catching it during Day 3 arithmetic verification costs a day.
- [ ] **Update Day 2 dataset design doc** to formally add `parent_account_id`, `linked_deal_id`, `logged_hours`, and the 3–4 planted renewal-touch deals as named requirements — not just as notes in this file, so nothing is dropped by the time you're heads-down building.

---

## 11. Reasoning Principles (carry forward)

1. **Substitution, not addition.** When one role takes on work another would otherwise do, the weight comes out of the displaced role specifically.
2. **Trigger-based variants over new archetypes.** And prefer an existing UI feature over a new trigger where the swing can be handled by configuration (Section 5.3).
3. **State assumptions explicitly rather than hiding them.**
4. **Every percentage needs a one-line rationale sayable out loud to a CFO.** If the sentence cannot be written, the number is not ready.
5. **Do not import another company's role model.** Borrow the mechanism; build the role logic locally.
6. **One archetype per deal, one deal per ringgit.** (New — Section 2.1.) The integrity claim of the whole model rests on this.
7. **Attribute by rule where effort is unobservable; attribute by measurement where it is observable.** (New — Section 5.1.)
