# Handoff Brief — Proposal PDF + Pitch Video
## Glocomp Commercial Return Model, YEI 3.0 Problem 3

Read this before drafting the proposal PDF or video script. The build
(engine + dashboard) is done and verified — this handoff exists so the
writing phase doesn't re-derive the thinking or quietly drift from what was
actually built. If the PDF asserts something the engine/dashboard doesn't
actually do, a judge fluent in this domain (§3 of the Scoping Notes: likely
the CEO/CFO author) will catch it.

---

## 0. Where things stand

**Build is complete and verified.** Per `Problem3_Glocomp_Scoping_Notes.md`
§6, this is the Day 5 task: **build freeze, write the proposal PDF**
(governing question → storyline → action titles), then Day 6 storyboards
the video. Nothing in `engine/` or `dashboard/` should change while writing
the PDF unless you find a real bug — this is a writing task, not a build
task.

Read `Status_Log.md` in full before writing — it's the single source of
truth for what's done, in what order, and why. This brief summarizes it for
the writing task specifically; it does not replace it.

---

## 1. The problem, in one paragraph (for your own framing, not to copy verbatim)

Glocomp's commercial team spans Sales, Product Management, Sales Support,
Consulting, and delivery. Deals involve multiple functions, employees sit on
different KPI schemes (revenue/NGP/EBITDA/collections) and different pay
structures (bonus vs. commission), and management has no consolidated way to
see whether the cost of the commercial team is actually being covered by the
return it produces — or how to split credit across functions without either
double-counting or ignoring support roles entirely. Full brief:
`Problem3_Glocomp_Scoping_Notes.md` §1.

---

## 2. The governing question and the core insight (lead the pitch with this)

**Governing question:** *For every ringgit Glocomp spends on its commercial
team, how much collected gross profit does it actually get back — at the
individual, departmental, and company level — without double-counting
shared credit?*

**The original, defensible contribution — the two-ledger model**
(`Problem3_Glocomp_Scoping_Notes.md` §4.2, `Attribution_Rulebook_v2.md`):
most teams attempting this brief will either double-count shared credit
across functions or refuse to credit support functions at all. This model
separates:
- **Financial ledger** — sums to exactly 100% per deal. Drives all money
  math (NGP, EBITDA, CRR). No double counting, ever.
- **Recognition ledger** — used for KPI attainment/coaching visibility. A
  Sales Support or Consulting person can be credited on a deal here
  *without* inflating company-level NGP.

**The closing number** (`Problem3_Glocomp_Scoping_Notes.md` §4.5):
**Commercial Return Ratio (CRR) = Collected NGP attributed (financial
ledger) ÷ fully-loaded fixed cost.** One sentence for the CEO: *"For every
ringgit we spend on this person, we collect X ringgit in gross profit."*
Fixed vs. variable cost is deliberately split (§4.3) — commission is
excluded from the CRR denominator, or top performers look artificially
worse because commission scales with their own revenue, an error a CFO
catches in seconds.

---

## 3. What's actually built (don't claim more, don't undersell this)

**Built and verified** (engine `npm run verify` / `verify:kpi` /
`verify:effective-dating` all pass; dashboard walked through end-to-end via
headless Playwright — see `Status_Log.md` Day 3/4 entries for full detail):

1. **Attribution rulebook** (`Attribution_Rulebook_v2.md`) — three deal
   archetypes (new-logo, renewal/upsell, project delivery), sum-to-100
   enforced by normalise-on-read (not hand-validated percentages), an
   override/governance path with a named-approver requirement (only when a
   role's share *decreases*) and a mandatory logged reason.
2. **Calculation engine** (`engine/`, framework-free TypeScript, one
   implementation shared by the Node scripts and the browser dashboard —
   deliberately not forked, since a duplicated engine already caused one bug
   during the build).
3. **CRR at all three levels** — company, department, individual.
4. **KPI attainment index** — `Actual ÷ Approved Target` per KPI, weighted
   per employee's approved scheme, independently hand-verified (not just
   unit-tested against its own code).
5. **Effective-dating / forward-only governance** (Rulebook §8.3) — a
   config edit is stamped with an effective-from quarter and can never
   rewrite an already-closed deal's CRR. Demoed live: an edit that zeroes a
   role's weight correctly restamps zero historical deals and all three
   dashboard views stay byte-identical after the edit.
6. **React governance dashboard** (`dashboard/`) — exactly three views
   (company / department / individual, per Scoping Notes §5 — no more), plus
   a governance edit panel with a live illustrative-deal split preview that
   never touches the real ledger.
7. **Two planted pathologies + one uncredited-consultant story**, visible in
   the individual view via `pathology_lookup` — these are your demo
   narrative, not incidental data:
   - **Box-shifter** — high revenue, low real return (bottom-tier CRR).
   - **Entertainment rep** — high spend, lowest CRR of all Sales reps.
   - **Uncredited consultant** — legacy (status-quo) credit vs. this
     model's credit, showing the model surfaces contribution the old system
     erased.

**Deliberately NOT built — roadmap slide only** (Scoping Notes §5, Rulebook
§9 "Broad — rejected"): monthly/quarterly/annual view toggles,
project-level drilldown, forecasting, the as-booked-vs-as-if-current
comparison toggle, redefining archetypes or KPI weightings or cost
categories, integrations, user roles. **Do not let the PDF imply these are
built.** Frame them as the deliberate next phase, not a gap you ran out of
time for — the scope cut was a design decision (Scoping Notes §5), not a
shortfall.

---

## 4. Headline numbers — resolve this before locking any number into the PDF

`engine/src/verify.ts` (`npm run verify` in `engine/`) is the authoritative,
independently re-derived source — it does not read the dashboard, and it
does not read the dataset's own precomputed ledger columns. As of this
handoff it reproduces the `Status_Log.md` Day 3 baseline exactly:

| Metric | Value |
|---|---|
| Company CRR | 1.94x |
| Total attributed NGP | RM17.93M |
| Collected share of NGP | 87% (baseline documented 87.3%) |
| Box-shifter CRR / percentile among Sales | 1.26x, 20th pct |
| Entertainment rep CRR / percentile | 0.82x, 0th pct (lowest of 10) |
| Uncredited consultant, legacy vs. model | RM638k → RM1,018k (+59.6%) |

**Known discrepancy to resolve first:** the Day 4 dashboard walkthrough
(`Status_Log.md`, Day 4 entry) demoed a *different* consultant figure —
RM509,723 → RM834,775 (+63.8%), on a different employee — because the
dataset was regenerated between sessions and the shared RNG stream
reshuffles every planted pathology's exact numbers (expected behavior, not
a bug — same structural point, different draw). **Before writing the PDF:**
run `npm run verify` in `engine/` fresh, and separately reload the live
dashboard, and confirm both show the *same* numbers right now. Quote
whichever numbers are live in both at that moment — not the table above,
which may already be stale by the time you write. Do not mix numbers from
different runs in the same document.

---

## 5. Proposal PDF structure (Day 5 task, per Scoping Notes §6)

Consulting-style, one governing question driving one storyline:

1. **Governing question** (§2 above) — one line, on its own.
2. **The problem, stated back in the CEO/CFO's own vocabulary** — NGP,
   EBITDA, collections, commission-vs-bonus, double-counting (Scoping Notes
   §3: the brief reads as written by someone who lives with this problem;
   match that register, don't translate it into generic consultant-speak).
3. **The insight** — two-ledger model, led with confidence (§2 above).
4. **The mechanism** — attribution rulebook, archetypes, sum-to-100,
   governance/override path, effective-dating. Frame defaults as
   **company-configurable, not asserted truth** (Rulebook, Scoping Notes
   §4.6) — this preempts the single biggest risk (Scoping Notes §7:
   "attribution splits that look arbitrary in the room").
5. **The proof** — CRR at all three levels, the two pathologies, the
   uncredited-consultant story, the dashboard as a working interactive
   artifact (not a static mockup — this is a real differentiator, worth a
   sentence).
6. **The closing number** — CRR headline, stated as the one-sentence CEO
   framing in §2.
7. **Adoption path / roadmap slide** — the explicitly-not-built items from
   §3 above, framed as next phase.

**Action titles** (per Scoping Notes §6's phrasing): each slide/section
title should assert the finding, not label the topic — e.g. "Sum-to-100
attribution ends double-counting for good," not "Attribution Methodology."

---

## 6. Pitch video structure (Day 6 task, for when you get there)

3–5 minutes, ≈500–700 spoken words, per Scoping Notes §6:
- CEO's problem (30s)
- Two-ledger insight (60s)
- Dashboard walkthrough (90s) — use the live governance edit demo (§3.5
  above) as the moment that proves this isn't a static deck.
- CRR closing number (30s)
- Adoption path (30s)

---

## 7. Files to pull from

- `Attribution_Rulebook_v2.md` — the paper spec; law if code and rulebook
  ever disagree.
- `Problem3_Glocomp_Scoping_Notes.md` — full scoping rationale, timeline,
  risk framing. Source for most of this brief's citations.
- `Dataset_Design_v1.md` — schema spec, if the PDF needs to describe the
  dataset's realism (30 employees, 5 functions, ~150 deals, 8 quarters,
  planted pathologies).
- `Status_Log.md` — full build history, exact verification results, and
  every open risk carried forward. Read this fully, not just this brief.
- `dashboard/` — take fresh screenshots from the live app for the PDF;
  don't reuse old ones if the dataset has been regenerated since (§4 above).

---

## 8. Open risks carried into this phase

- Headline numbers must be re-confirmed live before writing (§4).
- No automated dashboard test suite exists — if you touch `dashboard/` or
  `engine/` while writing (e.g. to grab a fresh screenshot), re-run
  `npm run verify` / `verify:kpi` / `verify:effective-dating` in `engine/`
  and manually re-check the three dashboard views before trusting any
  number you quote.
- Solo-entry eligibility and shortlisting mechanism (threshold vs. ranked)
  were still open items in Scoping Notes §8 as of that draft — confirm with
  organisers before the submission deadline if not already resolved.
