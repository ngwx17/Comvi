"""Glocomp synthetic dataset generator.

Build order per Dataset_Design_v1.md:
  employees -> quarterly metrics -> KPI tables -> deals -> linked pairs
  -> planted pathologies -> ledgers -> validation
"""
import random
import pandas as pd
from config import *
from attribution import allocate_largest_remainder, split_pool_by_hours, normalise_weights

rng = random.Random(SEED)

FIRST = ["Aisyah", "Wei Ming", "Ravi", "Nurul", "Jason", "Siti", "Kumar", "Mei Ling",
         "Farid", "Daniel", "Priya", "Hafiz", "Yee Chen", "Aina", "Suresh", "Kai",
         "Zahra", "Lok Yin", "Arun", "Nadia", "Boon Hui", "Divya", "Iqbal", "Shu Fen",
         "Rajesh", "Alia", "Chee Keong", "Meera", "Zul", "Xin Yi"]
LAST = ["Rahman", "Tan", "Menon", "Ibrahim", "Lim", "Abdullah", "Pillai", "Wong",
        "Hassan", "Ng", "Nair", "Osman", "Chin", "Yusof", "Kumar", "Lee",
        "Salleh", "Cheah", "Krishnan", "Kamal", "Goh", "Reddy", "Karim", "Teoh",
        "Subramaniam", "Zainal", "Loh", "Devi", "Aziz", "Chong"]


# ---------------------------------------------------------------- employees
def apply_pathology_cost_profiles(emp, pathology_reps):
    """Cost side of pathologies 2 and 3.

    Both pathologies are about return NOT covering cost, so the cost side has to
    be set deliberately -- a cheap employee is hard to make unprofitable.
      - box-shifter: senior, expensive rep. High revenue, thin margin, high cost.
      - entertainment rep: large allowance, which is the fixed-cost baseline that
        the quarterly actual spend then runs at ~2x.
    """
    bs = pathology_reps["boxshifter"]
    i = emp.index[emp.employee_id == bs][0]
    emp.at[i, "base_salary"] = SALARY_BANDS["Sales"][1]          # top of band
    emp.at[i, "benefits_cost"] = round(SALARY_BANDS["Sales"][1] * 0.16, -2)
    emp.at[i, "entertainment_allowance"] = 18_000

    er = pathology_reps["entertainment"]
    j = emp.index[emp.employee_id == er][0]
    emp.at[j, "entertainment_allowance"] = 26_000
    return emp


def build_employees():
    rows, n = [], 0
    for func, count in HEADCOUNT.items():
        for _ in range(count):
            n += 1
            lo, hi = SALARY_BANDS[func]
            salary = round(rng.uniform(lo, hi), -2)
            # Sales skews commission-based; delivery/PM skew bonus-based.
            if func == "Sales":
                comp = "commission-based" if rng.random() < 0.8 else "bonus-based"
            elif func in ("Sales Support", "Consulting"):
                comp = "commission-based" if rng.random() < 0.35 else "bonus-based"
            else:
                comp = "bonus-based"
            rows.append({
                "employee_id": f"EMP-{n:03d}",
                "name": f"{FIRST[n-1]} {LAST[n-1]}",
                "function": func,
                "department": func,
                "comp_type": comp,
                "base_salary": salary,
                "benefits_cost": round(salary * rng.uniform(0.11, 0.17), -2),
                "training_cost": round(rng.uniform(2_000, 9_000), -2),
                "entertainment_allowance": round(rng.uniform(6_000, 20_000), -2)
                                            if func == "Sales" else
                                           round(rng.uniform(0, 5_000), -2),
                "manager_id": None,
            })
    df = pd.DataFrame(rows)
    # First employee in each function is that function's manager (override approver, §8.1)
    for func in HEADCOUNT:
        idx = df.index[df.function == func]
        head = df.loc[idx[0], "employee_id"]
        df.loc[idx, "manager_id"] = head
        df.loc[idx[0], "manager_id"] = None
    return df


def build_quarterly_metrics(emp, pathology_reps):
    """employee_quarter_metrics -- Dataset Design §1.1 + Finding 1 (commission/incentive).

    Entertainment spend is a Sales-only behavioural signal. Commission and
    incentive apply to everyone, gated on comp_type. All three vary by quarter,
    which is why they cannot live in the static employee table.
    """
    ent_rep = pathology_reps["entertainment"]
    rows = []
    for _, e in emp.iterrows():
        base_ent = e.entertainment_allowance / 4
        for q in QUARTERS:
            if e.function == "Sales":
                if e.employee_id == ent_rep:
                    mult = rng.uniform(1.8, 2.4)      # ~2x peer, varied so it isn't flat
                else:
                    mult = rng.uniform(0.55, 1.25)
                ent = round(base_ent * mult, 2)
            else:
                ent = round(base_ent * rng.uniform(0.2, 0.9), 2)
            rows.append({
                "employee_id": e.employee_id,
                "quarter": q,
                "entertainment_spend_actual": ent,
                "commission_paid": 0.0,   # filled after deals exist
                "incentive_paid": 0.0,
            })
    return pd.DataFrame(rows)


def build_kpi_tables(emp):
    scheme, targets = [], []
    for _, e in emp.iterrows():
        for kpi, w in KPI_SCHEMES[e.function]:
            scheme.append({"employee_id": e.employee_id, "kpi_type": kpi, "weight": w})
            for q in QUARTERS:
                if kpi == "revenue":
                    base = {"Sales": 1_600_000, "Sales Support": 900_000,
                            "Product Management": 700_000, "Consulting": 600_000}.get(e.function, 0)
                elif kpi == "ngp":
                    base = {"Sales": 340_000, "Sales Support": 210_000,
                            "Product Management": 165_000, "Consulting": 190_000,
                            "Delivery": 150_000}.get(e.function, 0)
                elif kpi == "collections":
                    base = {"Sales": 300_000, "Delivery": 130_000}.get(e.function, 0)
                else:
                    base = 100.0
                targets.append({
                    "employee_id": e.employee_id, "kpi_type": kpi, "quarter": q,
                    "approved_target": round(base * rng.uniform(0.9, 1.1), 2),
                })
    return pd.DataFrame(scheme), pd.DataFrame(targets)


# -------------------------------------------------------------------- deals
def pick_roles(emp, archetype, touched, scoped, pathology_reps, deal_index):
    """One employee per role per deal for all non-delivery roles.

    Stated simplification (Finding 2): the rulebook assigns percentages to
    ROLES, not individuals, and only project delivery has an intra-role rule
    (logged hours). Constraining non-delivery roles to a single owner keeps the
    model well-defined without inventing a second splitting rule.
    """
    by_func = {f: emp[emp.function == f].employee_id.tolist() for f in HEADCOUNT}
    weights = ATTRIBUTION[(archetype, touched if archetype == "renewal_upsell" else scoped)]
    # Staff EVERY role the archetype can involve, including those at weight 0 in
    # this variant. Zero-weight roles are dropped at attribution time anyway
    # (normalise_weights discards them), but the legacy counterfactual ledger
    # pays them -- so someone has to be named, or legacy silently loses credit
    # instead of misallocating it, and the two ledgers stop reconciling.
    team = {}
    for role in weights.keys():
        if role == "Delivery":
            continue  # handled via logged hours
        pool = by_func[role]
        team[role] = pool[deal_index % len(pool)] if role != "Sales" else rng.choice(pool)
    return team, weights


def build_deals(emp, pathology_reps):
    deals = []
    sales_ids = emp[emp.function == "Sales"].employee_id.tolist()
    delivery_ids = emp[emp.function == "Delivery"].employee_id.tolist()
    consult_ids = emp[emp.function == "Consulting"].employee_id.tolist()
    boxshifter = pathology_reps["boxshifter"]
    ent_rep = pathology_reps["entertainment"]
    uncredited_consultant = pathology_reps["consultant"]

    n = 0
    plan = (
        [("new_logo", False, False)] * DEAL_COUNTS["new_logo_standard"] +
        [("new_logo", True, False)] * DEAL_COUNTS["new_logo_scoped"] +
        [("renewal_upsell", False, False)] * DEAL_COUNTS["renewal_clean"] +
        [("renewal_upsell", False, True)] * DEAL_COUNTS["renewal_touched"] +
        [("project_delivery", False, False)] * (DEAL_COUNTS["delivery_linked"] +
                                                DEAL_COUNTS["delivery_standalone"])
    )
    rng.shuffle(plan)

    for i, (arch, scoped, touched) in enumerate(plan):
        n += 1
        deal_id = f"DEAL-{n:04d}"
        # Lumpy quarter distribution -- real pipelines are not flat.
        q = rng.choices(QUARTERS, weights=[8, 11, 10, 15, 9, 12, 11, 16])[0]

        team, weights = pick_roles(emp, arch, touched, scoped, pathology_reps, i)

        rlo, rhi = REVENUE_BANDS[arch]
        mlo, mhi = MARGIN_BANDS[arch]
        revenue = round(rng.uniform(rlo, rhi), -3)
        margin = rng.uniform(mlo, mhi)

        # --- pathology 3: box-shifter. High revenue, thin margin, new-logo resale.
        # Margin sits deliberately below the normal new-logo floor: this is pure
        # low-value resale. Combined with a top-of-band salary (see build_employees)
        # it makes CRR contradict his revenue rank -- which is the entire point.
        # If CRR agreed with revenue, the pathology would be invisible in the one
        # metric the pitch actually leads with.
        if team.get("Sales") == boxshifter:
            if arch == "new_logo":
                revenue = round(rng.uniform(850_000, 1_300_000), -3)
                margin = rng.uniform(0.055, 0.085)
            else:
                # Margin haircut follows him across archetypes (not just
                # new-logo resale) -- otherwise renewal/delivery deals where
                # he's Sales dilute the pathology back toward the norm.
                margin = mlo * rng.uniform(0.55, 0.75)
        # --- pathology 2: entertainment rep. Ordinary revenue, weak NGP outcome.
        if team.get("Sales") == ent_rep:
            revenue = round(rng.uniform(150_000, 420_000), -3)
            margin = rng.uniform(mlo, mlo + 0.03)
        # --- pathology 1: consulting scoping concentrated on one consultant
        if arch == "new_logo" and scoped and rng.random() < 0.7:
            team["Consulting"] = uncredited_consultant

        hours = {}
        if arch == "project_delivery":
            crew = rng.sample(delivery_ids, rng.choice([2, 2, 3, 3, 4]))
            hours = {eid: float(rng.randint(60, 420)) for eid in crew}

        lag_lo, lag_hi = COLLECTION_LAG_BANDS[arch]
        lag = rng.randint(lag_lo, lag_hi)
        # collected_flag is NOT set here -- linked project_delivery deals have
        # their close_quarter moved by link_deals() after this runs, so it must
        # be derived from the FINAL close_quarter (see recompute_collected).
        collected = None

        deals.append({
            "deal_id": deal_id,
            "parent_account_id": None,
            "linked_deal_id": None,
            "archetype": arch,
            "close_quarter": q,
            "revenue": revenue,
            "ngp_margin_pct": round(margin, 4),
            "ngp": round(revenue * margin, 2),
            "collection_lag_days": lag,
            "collected_flag": None,
            "consulting_scoping_involved": scoped if arch == "new_logo" else None,
            "renewal_technical_touch_involved": touched if arch == "renewal_upsell" else None,
            "has_ongoing_customization": (rng.random() < 0.3) if arch == "project_delivery" else None,
            "logged_hours_by_employee": hours,
            "_team": team,
        })
    return pd.DataFrame(deals)


def link_deals(deals):
    """Rulebook §2.1: a new-logo win with an implementation is TWO linked deals
    sharing a parent_account_id. Every ringgit sits in exactly one deal."""
    nl = deals.index[deals.archetype == "new_logo"].tolist()
    pd_idx = deals.index[deals.archetype == "project_delivery"].tolist()
    rng.shuffle(nl)
    n_link = DEAL_COUNTS["delivery_linked"]
    acct = 0
    for k in range(n_link):
        a, b = nl[k], pd_idx[k]
        acct += 1
        aid = f"ACC-{acct:04d}"
        deals.at[a, "parent_account_id"] = aid
        deals.at[b, "parent_account_id"] = aid
        deals.at[a, "linked_deal_id"] = deals.at[b, "deal_id"]
        deals.at[b, "linked_deal_id"] = deals.at[a, "deal_id"]
        # Delivery follows the sale: same or next quarter.
        qi = min(QUARTERS.index(deals.at[a, "close_quarter"]) + rng.choice([0, 1, 1]), 7)
        deals.at[b, "close_quarter"] = QUARTERS[qi]
    for i in deals.index:
        if deals.at[i, "parent_account_id"] is None:
            acct += 1
            deals.at[i, "parent_account_id"] = f"ACC-{acct:04d}"
    return recompute_collected(deals)


def recompute_collected(deals):
    """collected_flag must be derived from the FINAL close_quarter, after
    link_deals() has moved linked project_delivery deals -- computing it
    earlier leaves it stale for those deals (Handoff §4)."""
    for i in deals.index:
        qi = QUARTERS.index(deals.at[i, "close_quarter"])
        lag = deals.at[i, "collection_lag_days"]
        collected = (qi + (lag // 90)) < CURRENT_QUARTER_INDEX or (
            qi < CURRENT_QUARTER_INDEX - 1)
        deals.at[i, "collected_flag"] = bool(collected)
    return deals


# ------------------------------------------------------------------ ledgers
def build_legacy_ledger(deals):
    """Status-quo counterfactual (Rulebook §3, demo construction).

    How Glocomp records credit TODAY: the consulting_scoping_involved flag is not
    captured, so every new-logo deal gets the standard split regardless of whether
    Consulting ran pre-close scoping. Renewals get the old flat split, so Sales
    Support and Consulting are paid on renewals they never touched.

    This table exists solely to be contrasted against the real financial ledger.
    It is the "here's what the current system misses" half of the demo -- without
    it there is nothing to compare the corrected numbers against.
    """
    LEGACY = {
        "new_logo": {"Sales": 55, "Sales Support": 30, "Product Management": 10, "Consulting": 5},
        "renewal_upsell": {"Sales": 70, "Product Management": 15, "Sales Support": 10, "Consulting": 5},
        "project_delivery": ATTRIBUTION[("project_delivery", False)],
    }
    rows = []
    for _, d in deals.iterrows():
        weights = dict(LEGACY[d.archetype])
        amounts = allocate_largest_remainder(d.ngp, weights)
        for role, amt in amounts.items():
            if role == "Delivery":
                for eid, sub in split_pool_by_hours(amt, d.logged_hours_by_employee).items():
                    rows.append({"deal_id": d.deal_id, "employee_id": eid, "role": role,
                                 "ngp_attributed_legacy": sub, "quarter": d.close_quarter,
                                 "collected": d.collected_flag})
            else:
                eid = d._team.get(role)
                if eid:
                    rows.append({"deal_id": d.deal_id, "employee_id": eid, "role": role,
                                 "ngp_attributed_legacy": amt, "quarter": d.close_quarter,
                                 "collected": d.collected_flag})
    return pd.DataFrame(rows)


def build_ledgers(deals, emp):
    fin, rec, events = [], [], []
    for _, d in deals.iterrows():
        arch = d.archetype
        key = (arch, bool(d.renewal_technical_touch_involved)) if arch == "renewal_upsell" \
              else (arch, bool(d.consulting_scoping_involved)) if arch == "new_logo" \
              else (arch, False)
        weights = dict(ATTRIBUTION[key])
        role_amounts = allocate_largest_remainder(d.ngp, weights)
        rev_amounts = allocate_largest_remainder(d.revenue, weights)

        for role, ngp_amt in role_amounts.items():
            if role == "Delivery":
                per = split_pool_by_hours(ngp_amt, d.logged_hours_by_employee)
                per_rev = split_pool_by_hours(rev_amounts[role], d.logged_hours_by_employee)
                for eid, amt in per.items():
                    fin.append({"deal_id": d.deal_id, "employee_id": eid, "role": role,
                                "ngp_attributed": amt, "revenue_attributed": per_rev[eid],
                                "quarter": d.close_quarter, "collected": d.collected_flag})
                    events.append({"deal_id": d.deal_id, "employee_id": eid,
                                   "event_type": "delivery_hours_booked"})
            else:
                eid = d._team.get(role)
                if eid is None:
                    continue
                fin.append({"deal_id": d.deal_id, "employee_id": eid, "role": role,
                            "ngp_attributed": ngp_amt, "revenue_attributed": rev_amounts[role],
                            "quarter": d.close_quarter, "collected": d.collected_flag})

        # --- logged contribution events (materiality gate, Rulebook §6.2) ---
        ev_map = {"Sales": "collection_call_made", "Sales Support": "demo_delivered",
                  "Product Management": "rfp_section_authored",
                  "Consulting": "scoping_workshop"}
        for role, eid in d._team.items():
            if arch == "project_delivery" and role in ("Sales", "Product Management"):
                # materiality-gated: only sometimes a real event
                if rng.random() < 0.4:
                    events.append({"deal_id": d.deal_id, "employee_id": eid,
                                   "event_type": "change_order_handled"})
                continue
            events.append({"deal_id": d.deal_id, "employee_id": eid,
                           "event_type": ev_map.get(role, "demo_delivered")})

        # --- recognition ledger: FULL deal value to each qualifying role ---
        recognised = list(RECOGNISED_DEFAULT[key])
        ev_by_emp = {e["employee_id"] for e in events if e["deal_id"] == d.deal_id}
        if arch == "project_delivery":
            for role in ("Sales", "Product Management"):
                eid = d._team.get(role)
                if eid and eid in ev_by_emp:
                    recognised.append(role)
        for role in recognised:
            if role == "Delivery":
                for eid in d.logged_hours_by_employee:
                    rec.append({"deal_id": d.deal_id, "employee_id": eid, "role": role,
                                "recognised_revenue": d.revenue, "recognised_ngp": d.ngp,
                                "quarter": d.close_quarter})
            else:
                eid = d._team.get(role)
                if eid:
                    rec.append({"deal_id": d.deal_id, "employee_id": eid, "role": role,
                                "recognised_revenue": d.revenue, "recognised_ngp": d.ngp,
                                "quarter": d.close_quarter})
    return pd.DataFrame(fin), pd.DataFrame(rec), pd.DataFrame(events)
