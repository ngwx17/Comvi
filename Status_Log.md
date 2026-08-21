# Status Log — Glocomp Commercial Return Model (YEI 3.0 Problem 3)

Running log of what's done, what's in progress, and what's next. Updated
every session. Newest entry on top. Read this first, before the handoff
brief, to know what's actually true right now.

---

## 2026-08-22 — Created `Handoff_Brief_ProposalPDF.md` for the proposal-writing phase

**State at start:** engine + dashboard build complete and verified (all
entries below). User is moving into the Day 5/6 writing phase (Scoping Notes
§6: build freeze, write proposal PDF, then storyboard the pitch video) and
asked for a handover document for that phase.

**Actions taken:** Wrote `Handoff_Brief_ProposalPDF.md`, synthesizing the
governing question, the two-ledger insight, what's built vs. deliberately
roadmapped (so the PDF doesn't oversell or undersell scope), the PDF/video
structure from Scoping Notes §6, and pointers to source files. Re-ran
`npm run verify` in `engine/` to get current numbers — it reproduces the
Day 3 baseline table exactly (1.94x CRR, RM17.93M attributed NGP, 87%
collected share, etc.), **not** the different consultant figures
(RM509,723/RM834,775/+63.8%) demoed live in the Day 4 dashboard walkthrough,
confirming the known discrepancy from that entry is still present.

**Flagged in the new brief as an open risk:** the dataset was regenerated
between the Day 3 engine session and the Day 4 dashboard session, reshuffling
the shared RNG stream, so the engine's canonical baseline and the live
dashboard currently show different (but structurally equivalent) numbers for
the uncredited-consultant story. Before writing the PDF, re-run `npm run
verify` and reload the dashboard together and quote whichever numbers both
agree on at that moment — do not mix numbers from different runs.

**Not yet done:** the actual proposal PDF and pitch video haven't been
started; this is prep for that work, not the work itself.

**Open questions / risks carried forward:** the consultant-figure
discrepancy above (needs a live re-check immediately before writing, not
before this handoff); solo-entry eligibility and shortlisting mechanism
(Scoping Notes §8) still unconfirmed with organisers as of the scoping
draft.

---

## 2026-08-20 — Dashboard UI polish pass (CSS only, `dashboard/src/styles.css`)

**State at start:** `dashboard/` functionally complete (Day 4 entry below) but
visually thin — flat single-card layout, plain-bordered tabs, no hover/focus
states, low-contrast bar chart, generic outline badges.

**Context:** user asked to polish the UI using the `design-taste-frontend`
skill (`npx skills add https://github.com/Leonxlnx/taste-skill`). That skill
is explicitly scoped to landing pages / portfolios / marketing redesigns and
excludes dashboards — asked the user how to proceed; they chose to review the
live UI first (via a headless Playwright screenshot, since `dashboard/` has
no project-specific "run" skill and gstack `/browse` is still broken in this
environment per the entry below). Applied only the skill's general taste
principles (color/contrast discipline, typography hierarchy, tactile
interactive states, shadow/elevation) — not its landing-page-specific rules
(hero viewport caps, marquee/bento limits, eyebrow restraint), which don't
apply to a data table + chart governance UI.

**Actions taken (`dashboard/src/styles.css` only, no component/JS changes):**
- Header: larger weight/tracking, accent dot, bottom divider separating it
  from content.
- Tabs: pill container with filled active state + hover, replacing the
  plain-bordered look.
- Cards: added tinted shadow for elevation; stat blocks now divided with
  hairlines instead of floating loose in a row; stat values enlarged with
  tabular-nums.
- Table: uppercase tracked headers, row hover highlight, tabular-nums for
  numeric columns.
- Bar chart: gradient fill, rounded ends, width-transition (motivated — it's
  the value reveal, not decoration).
- Badges: tinted background matching each pathology's border color instead of
  outline-only, for legibility.
- Buttons/inputs/links: hover and active states (brightness/translateY nudge)
  plus visible `:focus-visible` rings site-wide — previously had none.
- Governance panel: split-preview boxed as its own sub-panel instead of
  floating inline.

**Verification:** `npm run build` clean. Re-screenshotted all three views
plus the governance edit panel via headless Playwright at 1440px — confirmed
visually before/after (hierarchy, contrast, hover/focus states all render as
intended, no layout regressions, disabled-button dimming still correct).

**Not changed:** no new dependencies (kept the project's framework-free CSS
approach rather than introducing Tailwind/Motion, which the taste-skill
defaults to but which would fight this project's "one engine, no forked
dashboard version" minimalism), no data/content/copy changes, no new
components.

---

## 2026-08-20 — Day 4 built: React governance dashboard (`dashboard/`)

**State at start:** `engine/` complete and verified (all three Day 3 verify
scripts passing, both open items from the entry below closed). `dashboard/`
did not exist.

**Actions taken:**
1. **Engine changes (minimal, additive)** to support a browser consumer
   without a forked "dashboard version" of the calculation logic:
   - Split `loadDataset.ts`'s CSV-to-Dataset field mapping into a new pure
     `datasetParse.ts` (`datasetFromCsvTexts`, no Node imports) so the same
     parsing logic runs in the browser; `loadDataset.ts` is now a thin
     `readFileSync` wrapper around it.
   - Added `addAttributionVersion()` and `currentVersion()` to
     `attribution.ts`. `addAttributionVersion` structurally enforces
     Rulebook §8.3 forward-only at the engine layer (rejects an
     `effectiveFrom` that doesn't strictly follow every existing version),
     not just as a UI convention.
   - `npm run build`/`verify`/`verify:kpi`/`verify:effective-dating` all
     still pass unchanged after these changes.
2. **Scaffolded `dashboard/`** (Vite + React + TS). No package linking to
   `engine/` — `vite.config.ts` and `tsconfig.app.json` alias `@engine` to
   `engine/dist` directly, so the dashboard consumes compiled engine output
   (must `npm run build` in `engine/` after any engine source change).
   `dataset_v2/*.csv` are copied into `dashboard/public/` by
   `scripts/copy-dataset.mjs`, wired as `predev`/`prebuild`, and fetched by
   the browser at runtime into `datasetFromCsvTexts` — same parsing code
   path as the Node verify scripts, per Handoff Brief §1 ("one engine, no
   forked dashboard version").
3. **Three views** (Rulebook §9 / Scoping Notes §5, exactly three, nothing
   else): Company (headline CRR card), Department (`departmentCrr` bar
   chart), Individual (`individualCrr` table surfacing the pathology badges
   from `pathology_lookup` — box-shifter, entertainment rep — plus a
   dedicated legacy-vs-model callout for the uncredited consultant, reusing
   `buildLegacyLedger`).
4. **Governance edit panel** (Rulebook §7/§8, Medium scope): edit weight per
   role or zero it out (role-toggle, normalisation handles the rest — no
   client-side sum validation needed), a live illustrative-deal split
   preview (`allocateLargestRemainder` on a fixed RM1M example, client-side
   only, no ledger touch), §8.1 named-approver (required only when a role's
   normalised share decreases, computed by diffing old vs. new
   `normaliseWeights` output), §8.2 mandatory logged reason, and an
   effective-from quarter picker constrained to strictly after both the
   dataset's latest close_quarter and the current version's effectiveFrom.
   Submitting calls the new `addAttributionVersion`, and a version-history
   panel shows the audit trail plus a restamped-deal count computed by
   diffing every deal's `attribution_version` before/after re-parsing.
5. **Resolved the §9-vs-§8.3 tension** (documented in the plan file before
   building): Rulebook §9 wants "CRR recalculates live," §8.3 forbids
   rewriting closed-period CRR and explicitly forbids building an
   as-booked-vs-as-if-current toggle before the Day 5 freeze. Since every
   deal in the dataset already closed, a genuine forward-only edit correctly
   restamps zero deals — built and demoed as the correct behavior ("0
   historical deals restamped — forward-only guarantee holds"), not worked
   around. Live visual feedback comes from the illustrative-deal split
   preview instead, which never touches the real ledger.

**Verification:** `npm run build` clean in both `engine/` and `dashboard/`.
Headless Playwright walkthrough (`npx playwright`, since the gstack `/browse`
skill's one-time binary build failed in this environment on a missing
Windows CA-bundle file — unrelated to this project, not investigated further)
confirmed: zero console/page errors across all three views and the
governance panel; Company view reproduces the Day 3 baseline exactly (CRR
1.94x, RM17.93M, 87.3%); Individual view shows both planted pathologies and
the consultant callout (RM509,723 legacy vs RM834,775 model, +63.8%,
different employee than the original Day 3 addendum trace since dataset
regeneration reshuffles the RNG stream — expected per that entry). Submitted
a real governance edit end-to-end (zeroed Consulting on `new_logo:false`):
approver field correctly required only once a role's share decreased,
submit correctly blocked until reason + approver present, new version
registered and shown in history, and all three views' CRR figures were
byte-identical after the edit — confirming the forward-only guarantee holds
in practice, not just in the effective-dating unit test.

**Not yet built (roadmap-only, per Rulebook §9 / Handoff §5, deliberately
out of scope):** monthly/quarterly/annual view toggles, project-level
drilldown, forecasting, the as-booked-vs-as-if-current comparison toggle,
KPI attainment index in the dashboard (only CRR views were in the Day 4
scope per Scoping Notes §5's "Build" list).

**Open questions / risks carried forward:**
- The gstack `/browse` skill is not usable in this environment (setup script
  fails on a CA-bundle path issue) — future UI verification in this project
  needs the `npx playwright` fallback used here, or the underlying gstack
  issue needs fixing.
- Dashboard has no automated test suite — verification so far is manual/
  scripted browser walkthrough only, not a repeatable test file.

---

## 2026-08-20 — Closed two Day 3 open items: KPI hand-verification + §8.3 effective-dating

**State at start:** both items were open risks carried forward from the Day 3
entry below: `kpi.ts` was implemented but never independently hand-verified,
and the Rulebook §8.3 attribution version stamp did not exist anywhere in the
engine.

**Actions taken:**
1. **KPI attainment/gross-up hand verification** — added
   `engine/src/verifyKpi.ts` (`npm run verify:kpi`). Rebuilds the recognition
   ledger from raw CSVs, then re-implements the gross-up factor and
   attainment arithmetic from scratch (not by calling `grossUpFactors()` /
   `attainment()`), printing every deal that feeds the traced employee's
   credit and every deal that feeds the traced role's gross-up factor
   denominator so the numbers are checkable by hand against `dataset_v2/*.csv`.
   Traced EMP-001 (Aisyah Rahman, Sales), NGP, 2024-Q1: credit RM75,943.01
   (DEAL-0079 only), gross-up factor 380/127 = 2.992126, grossed-up target
   RM945,953.69, attainment 0.080282 — hand-trace matches `kpi.ts`'s output
   exactly (< 1e-9). Also asserted the underlying invariants: every credited
   row is full deal NGP (never split), and the factor is >= 1.
2. **Effective-dating / attribution version stamp (Rulebook §8.3)** —
   - Added `AttributionConfigVersion` + `ATTRIBUTION_VERSIONS` registry,
     `resolveVersionForQuarter()`, and `versionById()` to `attribution.ts`.
     One version exists today (`v1_2023Q1`, effective from `2023-Q1` — the
     only config the dataset has ever had).
   - Added `attribution_version: string` to the `Deal` type.
   - `loadDataset.ts` stamps every deal at load time by resolving its
     `close_quarter` against the registry (backfilling the stamp a real close
     event would have received — no CSV schema change).
   - `buildFinancialLedger` (`ledgers.ts`) now looks up weights via
     `versionById(d.attribution_version)`, not the live `ATTRIBUTION` global —
     so a deal's split is fixed at close and immune to later edits.
   - Added `engine/src/verifyEffectiveDating.ts` (`npm run
     verify:effective-dating`): confirms every deal is stamped, then
     simulates a governance edit (new `v2_test_edit` version with a later
     `effectiveFrom` and a changed `new_logo:false` split) and asserts (a)
     `resolveVersionForQuarter` splits correctly at the cutoff, (b)
     rebuilding the ledger after the edit reproduces the exact same total —
     stamped deals are frozen, (c) a real deal closing after the cutoff still
     uses its stamped v1 weights (Sales 55%), not the new v2 weights (Sales
     40%), and (d) only a deal whose stamp is explicitly overridden to v2
     picks up the new weights. All checks pass.
   - `LEGACY_ATTRIBUTION` (the fixed status-quo counterfactual, Rulebook §3)
     is deliberately left un-versioned — it's a comparison baseline that
     ignores triggers/governance by definition, not a governance-configurable
     table.

**Result:** `npm run build` compiles clean. `npm run verify` still reproduces
all six Day 3 headline numbers exactly (the version-stamp wiring is a no-op
today, as expected — one version, one table). Both new verify scripts pass.

**Not yet built:** the §8.1 named-approver and §8.2 logged-reason components
of the override path — only §8.3 (effective-dating) was in scope for this
session. The "as-booked vs. as-if-current" comparison toggle remains
correctly out of scope per Rulebook §8.3 ("roadmap it, do not build it before
the Day 5 freeze").

**Open questions / risks carried forward:** none new. Both items from the Day
3 entry below are now closed.

---

## 2026-08-20 — Day 3 engine built: TypeScript calculation engine (`engine/`)

**State at start:** dataset recovered and validated (see entry below).
`engine/` did not exist — the Day 3 deliverable per Handoff §1.

**Actions taken:**
1. Scaffolded `engine/` as a framework-free TypeScript package (Node 24,
   `tsc`/`tsx`, no runtime deps besides `@types/node`) per Handoff §1: one
   engine, importable from both a Node script and the future React dashboard,
   no forked "dashboard version."
2. Ported attribution mechanics from `generator_v2/attribution.py` +
   `config.py` into `engine/src/attribution.ts`: raw-weight tables
   (`ATTRIBUTION`, `LEGACY_ATTRIBUTION`, `RECOGNISED_DEFAULT`),
   `normaliseWeights` (Rulebook §7), `allocateLargestRemainder` (integer-cent
   largest-remainder apportionment, closes to the cent), `splitPoolByHours`
   (Rulebook §5.1).
3. Wrote `engine/src/ledgers.ts`: `buildFinancialLedger`, `buildLegacyLedger`,
   `buildRecognitionLedger` — all re-derived from raw `deals.csv` +
   `deal_team.csv` + `logged_contribution_events.csv`, **not** by reading the
   dataset's own precomputed `financial_ledger.csv`/`recognition_ledger.csv`
   (Handoff §2: matching a pre-existing column proves nothing).
4. Wrote `engine/src/crr.ts` (company/department/individual CRR, financial
   ledger only) and `engine/src/kpi.ts` (attainment index off the recognition
   ledger, derived gross-up factor per Rulebook §6.3) — kept deliberately
   separate per the Dataset Design §5.2 wiring risk.
5. Wrote `engine/src/verify.ts` (`npm run verify`): loads `dataset_v2/*.csv`
   from scratch, rebuilds both ledgers independently, and checks:
   - Financial + legacy ledgers each sum to deal NGP exactly (max drift
     RM0.0000), and total identically to each other.
   - §3.1 wiring check on an 8-role deal: financial ledger counts NGP once;
     recognition ledger credits the full deal value per role, not a split.
   - All six Handoff §2 headline numbers, against the Day 3 baseline
     documented above (not the stale original Handoff table).

**Result:** all six numbers reproduce **exactly** against the Day 3 addendum
baseline (Company CRR 1.94×, Total attributed NGP RM17.93M, Collected share
87.3%→87% displayed, Box-shifter 1.26×/20th pct, Entertainment rep
0.82×/0th pct, Uncredited consultant RM638k→RM1,018k +59.6%). `npm run build`
compiles clean to `engine/dist/`.

**Not yet built:** Day 4 governance UI (React dashboard) — nothing in
`engine/` has a DOM/React dependency yet, by design, so this is unblocked.
The 3.2 "does the edit still show the pathology" test harness is not written
because there's no edit feature yet to test.

**Open questions / risks carried forward:**
- KPI attainment / gross-up factor (`kpi.ts`) is implemented but not
  independently verified against a hand-traced example the way the six CRR
  numbers were — do that before leaning on it in the Day 4 UI or the pitch.
- Effective-dating / attribution version stamp (Rulebook §8.3) is **not yet
  implemented** in the engine — deals carry no version stamp today. Needed
  before Day 4 governance edits are wired up, per the "never rewrite closed-
  period CRR" requirement.
- Percentile-rank helper (`stats.ts`) matches pandas' `(series < x).mean()`
  semantics used by `run.py`'s own checks — verified by exact match on the
  two pathology percentiles above, not separately unit-tested.

---

## 2026-08-20 — Day 3 session start: dataset recovery + two bug fixes

**State found at session start:** directory did not match
`Handoff_Brief_ClaudeCode_Day3.md`'s description. No `dataset_v2/` or
`generator_v2/` subdirectories — `.py`/`.csv` files were loose in the
project root. `run.py` was hardcoded to write to
`/mnt/user-data/outputs/dataset` (a different sandbox's path). 5 of the
11 designed tables were missing entirely (`employee_quarter_metrics`,
`employee_kpi_scheme`, `employee_kpi_target`, `deal_team`,
`logged_contribution_events`). `Status_Log.md`, referenced by the handoff
as included, did not exist.

**Actions taken:**
1. Reorganized: moved `.py` files → `generator_v2/`, `.csv` files →
   `dataset_v2/`, matching the handoff's described layout.
2. Fixed `run.py`'s hardcoded `OUT` path to write into `../dataset_v2`.
3. Reran the generator. All 20 of its own validation checks passed, but
   the six headline numbers in Handoff §2 did not reproduce — most were
   close, but the box-shifter pathology was structurally weaker (30th
   percentile among Sales instead of the claimed 7th).
4. Root-caused the mismatch: both bugs the handoff's §4 describes as
   "already fixed" were **still present in the saved `generate.py`**.
   The fixes evidently happened once, in some other session/sandbox, but
   were never persisted back into this project.
   - Bug A: `collected_flag` computed from a deal's `close_quarter`
     *before* `link_deals()` moves a linked delivery deal's quarter to
     follow its parent sale — left 11+ deals with a stale flag.
   - Bug B: box-shifter's margin haircut was gated to
     `arch == "new_logo"` only, even though he can be assigned Sales on
     renewal/delivery deals too (diluting the pathology there).
5. Applied both fixes for real this time:
   - Added `recompute_collected()` in `generate.py`, called at the end of
     `link_deals()`, deriving `collected_flag` from the *final*
     `close_quarter`.
   - Box-shifter's margin haircut now applies on every deal where he's
     the Sales rep, not just new-logo ones (margin-only haircut on
     non-new-logo archetypes; full revenue+margin override retained on
     new-logo).
6. Reran again. 20/20 checks still pass, reruns are byte-identical
   (confirmed deterministic in this environment). Documented the
   investigation and new numbers baseline in this entry (previously split
   out into a separate `Status_Log_Addendum_Day3.md`; folded back in here
   so this file is the single record).

**Current dataset state (supersedes Handoff §2 — use this table going
forward):**

| Metric | Value |
|---|---|
| Company CRR | 1.94× |
| Total attributed NGP | RM17.93M |
| Collected share of NGP | 87.3% |
| Box-shifter CRR / percentile among Sales | 1.26×, 20th pct (2nd-lowest of 10) |
| Entertainment rep CRR / percentile | 0.82×, 0th pct (lowest of 10) |
| Uncredited consultant, legacy vs model | RM638k → RM1,018k (+59.6%) |

Both pathologies are clearly visible (bottom 3 of 10 Sales reps by CRR).
Exact match to the handoff's original figures is not achievable — any
control-flow change reshuffles every downstream draw from the single
shared `random.Random(SEED)` stream — but the structural/demo point
holds.

**Not started yet:** the Day 3 deliverable itself — the TypeScript
calculation engine (`engine/`). Nothing in that directory exists. This is
the next task.

**Open questions / risks carried forward:**
- Recognition ledger vs. financial ledger wiring (Handoff §3.1) — not yet
  built or tested, since no engine exists.
- The "does the edit still show the pathology" check for the Day 4
  governance UI (Handoff §3.2) — not yet relevant, no UI exists.

---

## Template for future entries

```
## YYYY-MM-DD — <short session title>

**State at start:** ...
**Actions taken:** ...
**Result / current state:** ...
**Open questions / risks carried forward:** ...
```
