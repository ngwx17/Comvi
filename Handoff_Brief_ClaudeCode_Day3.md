# Handoff Brief for Claude Code — Day 3/4 Build
## Glocomp Commercial Return Model, YEI 3.0 Problem 3

Read this before touching any file. It exists because a chat-based planning
session already made and stress-tested the decisions below — redoing that
work, or worse, quietly reversing it, costs a day you don't have.

---

## 0. What already exists (do not redesign)

- `Attribution_Rulebook_v2.md` — the paper spec. Law. If code and rulebook
  disagree, the rulebook is right and the code is wrong.
- `Dataset_Design_v1.md` — schema spec for everything in `dataset_v2/`.
- `dataset_v2/` — 11 validated CSVs, deterministic (seed `20260820`), 20/20
  checks passing. Treat as ground truth input. Do not regenerate unless you
  have a specific reason and you rerun `generator_v2/run.py`'s validation
  suite afterward.
- `generator_v2/` — Python generator. **This is dataset generation only.**
  Do not extend it into the calculation engine. See §1.

---

## 1. Architecture decision (already made, do not relitigate)

**The calculation engine is written once, in TypeScript, and is the single
source of truth.** The dashboard's Day 4 governance UI requires *live* CRR
recalculation when a user edits a role's weight or toggles a role off
(Rulebook §9, "Medium" scope). If the engine is Python/pandas producing a
precomputed results table, the dashboard can only display — it can't
recalculate on edit without a second implementation in JS, and two
implementations of the same rulebook will diverge silently. That already
happened once this build (see §4, bug 4) with a much smaller surface than a
duplicated engine would have.

So: Python's only job going forward is having already produced
`dataset_v2/*.csv`. Everything downstream — attribution, ledger construction,
CRR, attainment index — is TypeScript, callable both server-side/at-build-time
and from the browser for live edits.

Practical shape: a pure, framework-free `engine/` module (functions in,
data out, no DOM/React dependency) that both a Node script (for generating a
canned static view) and the React dashboard import directly. Do not fork the
logic into "dashboard version" and "reporting version."

---

## 2. Verification targets — the engine is not done until these reproduce

Read `dataset_v2/*.csv` from scratch, re-derive attribution independently
(don't just sum a pre-existing `ngp_attributed` column — that column was
produced by the same logic you're supposed to be checking, so matching it
proves nothing). Then confirm these six numbers, computed by your TS code
against the raw deal/employee tables:

| Metric | Value |
|---|---|
| Company CRR (collected NGP attributed ÷ fixed cost ×2yrs) | **1.96×** |
| Total attributed NGP (financial ledger) | **RM17.96M** |
| Collected share of NGP | **88.0%** |
| Box-shifter CRR (`pathology_lookup.csv`, key=`boxshifter`) | **1.18×, 7th percentile among Sales** |
| Entertainment rep CRR (key=`entertainment`) | **1.36×, 27th percentile among Sales** |
| Uncredited consultant, legacy vs model (key=`consultant`) | **RM633k → RM934k (+48%)** |

If your numbers don't match, the bug is in your engine, not the dataset — the
dataset is validated and these six figures were independently confirmed
outside the generator before this handoff.

**One worked example to unit-test against** (`DEAL-0001`, clean renewal,
no technical touch):
- Deal: revenue RM283,000, NGP RM26,743.50
- Financial ledger: Sales (EMP-007) RM22,731.97 NGP / RM240,550 revenue (85%);
  Product Management (EMP-017) RM4,011.53 NGP / RM42,450 revenue (15%);
  Sales Support and Consulting: **absent from the financial ledger** (0%
  weight — normalise-on-read drops zero-weight roles per Rulebook §7)
- Recognition ledger: Sales and Product Management each recognised for the
  **full** RM283,000 revenue / RM26,743.50 NGP (not a split — Rulebook §6.1)
- Financial ledger sums to deal NGP exactly (RM22,731.97 + RM4,011.53 =
  RM26,743.50). This must hold on every deal, to the cent, via
  largest-remainder allocation — see `generator_v2/attribution.py` for the
  reference algorithm (port the logic, not necessarily the code).

---

## 3. Two named risks — build the check before you build the feature

### 3.1 Recognition ledger vs financial ledger wiring (Dataset Design §5.2)
**KPI attainment reads the recognition ledger. CRR reads the financial
ledger.** These are different tables for a reason — the whole two-ledger
pitch collapses if attainment silently gets wired to the financial ledger,
because the financial-ledger figure is sitting right there and is the path
of least resistance. The failure is invisible: output still looks plausible.

**Concrete check before trusting your own wiring:** pick one deal with 4
credited roles. Confirm the financial ledger sums to the deal's NGP exactly
once. Confirm the four recognition/attainment figures each reference the
**full** deal value (not a quarter each). If the four attainment numerators
sum to the deal value instead of each equaling it, the wiring is backwards.

### 3.2 A metric can pass its own check while going invisible in the metric that matters
This happened twice already in this build (dataset generation, not even the
engine yet): a fix changed CRR distribution enough to erase a planted
pathology from the *headline metric*, while the check that tested for it
(revenue/margin percentile) kept passing, because it was testing raw inputs,
not the derived output the pitch actually leads with.

**Generalize this before writing Day 4 UI tests:** whenever you add a
governance-edit feature (toggle a role, change a weight), write the test as
"does the headline number (CRR) still show what it's supposed to show,"
not "did the edit apply without crashing." An edit that applies cleanly but
silently breaks a pathology's visibility is a failure, even though nothing
threw an error.

---

## 4. What happened between dataset design and this handoff (context, not action items)

Two bugs were found and fixed in the dataset generator after the "COMPLETE"
status in `Status_Log.md` — full detail in the "Day 3 session start" entry
of `Status_Log.md` itself. Short version: `collected_flag` was computed
before a deal's `close_quarter` got moved during deal-linking, so 11 deals
had a stale collection status; fixing it shifted CRR enough to nearly erase
the box-shifter pathology, which was then fixed by making his margin haircut
follow him across archetypes instead of just new-logo deals. The dataset in
`dataset_v2/` already reflects both fixes — you don't need to redo this, just
know the six numbers in §2 postdate it.

---

## 5. Scope reminders (carried from the rulebook, still binding)

- Three archetypes only: new-logo (2 trigger variants), renewal/upsell
  (2 trigger variants), project delivery (1 flat split + hours-proportional
  intra-pool split for Delivery role — Rulebook §5.1).
- Sum-to-100 is enforced by **normalise-on-read**, never by validating
  hand-entered percentages (Rulebook §7). Store raw weights; derive shares.
- Governance UI scope is **Medium**: edit weight per role within an
  archetype, toggle role participation, live CRR recalc. **Not** in scope:
  redefining archetypes, KPI weightings, cost categories (Rulebook §9,
  "Broad — rejected").
- Effective-dating: attribution version is stamped per deal at close.
  Config changes are forward-only; never rewrite closed-period CRR
  (Rulebook §8.3). Implement the version stamp; the "as-booked vs.
  as-if-current" toggle is roadmap-only, do not build it.
- Three dashboard views only: company / department / individual
  (Scoping Notes §5, §6 Day 4).
- Day 5 is a hard build freeze. Anything not done by then gets roadmapped on
  a slide, not built.

---

## 6. Files in this handoff

- `Attribution_Rulebook_v2.md`, `Dataset_Design_v1.md`,
  `Problem3_Glocomp_Scoping_Notes.md`, `Status_Log.md` — spec and context,
  including the two post-"complete" bug fixes (Day 3 session start entry)
- `dataset_v2/*.csv` — 11 validated tables, ground truth input
- `generator_v2/*.py` — Python generator, reference only, not to be extended
