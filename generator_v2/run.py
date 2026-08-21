import pandas as pd, json, os
from config import *
from generate import (rng, build_employees, build_quarterly_metrics, build_kpi_tables,
                      build_deals, link_deals, build_ledgers, build_legacy_ledger,
                      apply_pathology_cost_profiles)

OUT = os.path.join(os.path.dirname(__file__), "..", "dataset_v2")
os.makedirs(OUT, exist_ok=True)

emp = build_employees()

sales = emp[emp.function == "Sales"].employee_id.tolist()
consultants = emp[emp.function == "Consulting"].employee_id.tolist()
pathology_reps = {
    "entertainment": sales[3],   # pathology 2
    "boxshifter": sales[6],      # pathology 3
    "consultant": consultants[2],# pathology 1
}

emp = apply_pathology_cost_profiles(emp, pathology_reps)
qm = build_quarterly_metrics(emp, pathology_reps)
scheme, targets = build_kpi_tables(emp)
deals = build_deals(emp, pathology_reps)
deals = link_deals(deals)
fin, rec, events = build_ledgers(deals, emp)
legacy = build_legacy_ledger(deals)

# --- commission / incentive (Finding 1) -----------------------------------
# Commission-based staff earn on attributed COLLECTED ngp; bonus-based get a
# flat quarterly incentive. This is what makes comp_type load-bearing rather
# than decorative, and gives Scoping §4.3 (fixed vs variable) real data.
coll = fin[fin.collected]
by_eq = coll.groupby(["employee_id", "quarter"]).ngp_attributed.sum()
ctype = emp.set_index("employee_id").comp_type.to_dict()
sal = emp.set_index("employee_id").base_salary.to_dict()

comm, inc = [], []
for _, r in qm.iterrows():
    v = by_eq.get((r.employee_id, r.quarter), 0.0)
    if ctype[r.employee_id] == "commission-based":
        comm.append(round(v * 0.055, 2)); inc.append(0.0)
    else:
        comm.append(0.0)
        inc.append(round(sal[r.employee_id] * 0.04 * (1 if v > 0 else 0.5), 2))
qm["commission_paid"] = comm
qm["incentive_paid"] = inc

# ------------------------------------------------------------ CRR magnitude
emp["fixed_cost_annual"] = (emp.base_salary + emp.benefits_cost +
                            emp.training_cost + emp.entertainment_allowance)
years = len(QUARTERS) / 4
crr = (coll.groupby("employee_id").ngp_attributed.sum() /
       (emp.set_index("employee_id").fixed_cost_annual * years)).dropna()

print("=== CRR sanity (target band 1.5-4.0x) ===")
print(f"  median {crr.median():.2f}x   p10 {crr.quantile(.1):.2f}x   p90 {crr.quantile(.9):.2f}x")
print(f"  min {crr.min():.2f}x  max {crr.max():.2f}x")
print(crr.groupby(emp.set_index('employee_id').function).median().round(2).to_string())

# ------------------------------------------------------------- validations
print("\n=== VALIDATION ===")
ok = True

def chk(label, cond, detail=""):
    global ok
    ok &= bool(cond)
    print(f"  [{'PASS' if cond else 'FAIL'}] {label} {detail}")

# 1. financial ledger closes to the cent on every deal
merged = fin.groupby("deal_id").ngp_attributed.sum().round(2)
truth = deals.set_index("deal_id").ngp.round(2)
diff = (merged - truth).abs()
chk("financial ledger sums to deal NGP exactly", diff.max() < 0.005,
    f"(max drift RM{diff.max():.4f})")

# 1b. legacy ledger must ALSO close, and both ledgers must total identically.
# They split the same NGP pool; only the distribution differs. If they diverge,
# the counterfactual is losing credit rather than misallocating it, which would
# make the before/after demo overstate the gap.
lmerged = legacy.groupby("deal_id").ngp_attributed_legacy.sum().round(2)
ldiff = (lmerged - truth).abs()
chk("legacy ledger sums to deal NGP exactly", ldiff.max() < 0.005,
    f"(max drift RM{ldiff.max():.4f})")
chk("both ledgers total identically",
    abs(fin.ngp_attributed.sum() - legacy.ngp_attributed_legacy.sum()) < 0.05,
    f"(RM{fin.ngp_attributed.sum():,.2f} vs RM{legacy.ngp_attributed_legacy.sum():,.2f})")

# 2. ledger wiring check -- the one that matters (Dataset Design §5.2)
multi = fin.groupby("deal_id").size().sort_values(ascending=False)
probe = multi[multi >= 4].index[0]
f_sum = fin[fin.deal_id == probe].ngp_attributed.sum()
r_rows = rec[rec.deal_id == probe]
deal_ngp = float(deals.set_index("deal_id").loc[probe, "ngp"])
chk("financial ledger counts deal NGP once", abs(f_sum - deal_ngp) < 0.01)
chk("recognition credits FULL deal value per role (not a split)",
    (r_rows.recognised_ngp.round(2) == round(deal_ngp, 2)).all() and len(r_rows) >= 3,
    f"({len(r_rows)} roles x RM{deal_ngp:,.0f})")

# 3. delivery hours only delivery staff
dfun = emp.set_index("employee_id").function.to_dict()
bad = [ (d.deal_id, e) for _, d in deals.iterrows() if d.logged_hours_by_employee
        for e in d.logged_hours_by_employee if dfun[e] != "Delivery" ]
chk("logged_hours contains only Delivery staff", not bad)

# 4. linked deal integrity
ld = deals.dropna(subset=["linked_deal_id"])
ids = set(deals.deal_id)
chk("linked_deal_id always resolves", ld.linked_deal_id.isin(ids).all(),
    f"({len(ld)} linked deals)")
pair_ok = all(deals.set_index("deal_id").loc[r.linked_deal_id, "parent_account_id"]
              == r.parent_account_id for _, r in ld.iterrows())
chk("linked pairs share parent_account_id", pair_ok)

# 5. recognition has a logged event behind it
ev_pairs = set(zip(events.deal_id, events.employee_id))
rec_pairs = set(zip(rec.deal_id, rec.employee_id))
chk("every recognition claim has a logged event", rec_pairs <= ev_pairs,
    f"({len(rec_pairs - ev_pairs)} orphans)")

# 6. no individual EBITDA
chk("no individual-level EBITDA KPI", "ebitda_contribution" not in set(scheme.kpi_type))

# 7. counts
chk("renewal touched count is 3-4",
    int((deals.renewal_technical_touch_involved == True).sum()) in (3, 4),
    f"({int((deals.renewal_technical_touch_involved == True).sum())})")
chk("deal count == 150", len(deals) == 150, f"({len(deals)})")
chk("kpi scheme weights sum to 100 per employee",
    (scheme.groupby('employee_id').weight.sum() == 100).all())
chk("quarterly metrics rows == 30x8", len(qm) == 240, f"({len(qm)})")

# 8. margin bimodality
m = deals.groupby("archetype").ngp_margin_pct.mean().round(3)
chk("margins bimodal (delivery >> new_logo)",
    m["project_delivery"] - m["new_logo"] > 0.18, f"\n      {m.to_dict()}")

# 9. pathologies visible
sal_emp = emp[emp.function == "Sales"].employee_id
ent_q = qm[qm.employee_id.isin(sal_emp)].groupby("employee_id").entertainment_spend_actual.sum()
ratio = ent_q / ent_q.mean()
p2 = pathology_reps["entertainment"]
ngp_by = coll.groupby("employee_id").ngp_attributed.sum().reindex(sal_emp).fillna(0)
chk("pathology 2 visible (>=1.5x spend, bottom quartile NGP)",
    ratio[p2] >= 1.5 and ngp_by[p2] <= ngp_by.quantile(.25),
    f"(spend {ratio[p2]:.2f}x, NGP pct {(ngp_by < ngp_by[p2]).mean():.0%})")

p3 = pathology_reps["boxshifter"]
rev_by = fin[fin.role == "Sales"].groupby("employee_id").revenue_attributed.sum().reindex(sal_emp).fillna(0)
marg = (fin[fin.role == "Sales"].groupby("employee_id").ngp_attributed.sum() /
        fin[fin.role == "Sales"].groupby("employee_id").revenue_attributed.sum()).reindex(sal_emp)
chk("pathology 3 visible (top quartile revenue, bottom quartile margin)",
    rev_by[p3] >= rev_by.quantile(.75) and marg[p3] <= marg.quantile(.25),
    f"(rev pct {(rev_by < rev_by[p3]).mean():.0%}, margin pct {(marg < marg[p3]).mean():.0%})")

p1 = pathology_reps["consultant"]
scoped_deals = deals[(deals.archetype == "new_logo") & (deals.consulting_scoping_involved == True)]
p1_deals = sum(1 for _, d in scoped_deals.iterrows() if d._team.get("Consulting") == p1)
chk("pathology 1 visible (consultant concentrated on scoped deals)", p1_deals >= 8,
    f"({p1_deals} of {len(scoped_deals)} scoped deals)")

print(f"\n=== {'ALL CHECKS PASSED' if ok else 'FAILURES PRESENT'} ===")

# ------------------------------------------------------------------ write
deals_out = deals.drop(columns=["_team"]).copy()
deals_out["logged_hours_by_employee"] = deals_out.logged_hours_by_employee.apply(
    lambda h: json.dumps(h) if h else "")
team = pd.DataFrame([{"deal_id": d.deal_id, "role": r, "employee_id": e}
                     for _, d in deals.iterrows() for r, e in d._team.items()])

for name, df in [("employees", emp), ("employee_quarter_metrics", qm),
                 ("employee_kpi_scheme", scheme), ("employee_kpi_target", targets),
                 ("deals", deals_out), ("deal_team", team),
                 ("financial_ledger", fin), ("recognition_ledger", rec),
                 ("logged_contribution_events", events),
                 ("legacy_financial_ledger", legacy)]:
    df.to_csv(f"{OUT}/{name}.csv", index=False)
    print(f"  wrote {name}.csv ({len(df)} rows)")

pd.DataFrame([{"pathology": k, "employee_id": v,
               "name": emp.set_index('employee_id').loc[v, 'name']}
              for k, v in pathology_reps.items()]).to_csv(f"{OUT}/pathology_lookup.csv", index=False)
print("  wrote pathology_lookup.csv")
