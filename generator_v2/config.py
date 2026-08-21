"""Shared config for the Glocomp synthetic dataset generator.

Every constant here traces to a locked decision in Attribution_Rulebook_v2.md
or Dataset_Design_v1.md. Section refs in comments.
"""

SEED = 20260820

QUARTERS = [f"{y}-Q{q}" for y in (2023, 2024) for q in (1, 2, 3, 4)]  # 8 quarters

# --- Headcount (Dataset Design §1) ---
HEADCOUNT = {
    "Sales": 10,
    "Sales Support": 6,
    "Product Management": 4,
    "Consulting": 5,
    "Delivery": 5,
}

# --- Attribution weights (Rulebook §3, §4, §5) ---
# Stored as RAW WEIGHTS, normalised on read (Rulebook §7).
ATTRIBUTION = {
    ("new_logo", False): {           # standard variant
        "Sales": 55, "Sales Support": 30, "Product Management": 10, "Consulting": 5,
    },
    ("new_logo", True): {            # consulting-scoped variant
        "Sales": 45, "Sales Support": 20, "Product Management": 10, "Consulting": 25,
    },
    ("renewal_upsell", False): {     # clean renewal
        "Sales": 85, "Product Management": 15, "Sales Support": 0, "Consulting": 0,
    },
    ("renewal_upsell", True): {      # touched renewal
        "Sales": 70, "Product Management": 15, "Sales Support": 10, "Consulting": 5,
    },
    ("project_delivery", False): {   # single flat split
        "Delivery": 50, "Consulting": 30, "Sales": 10,
        "Product Management": 5, "Sales Support": 5,
    },
}

# --- Deal counts (Dataset Design §3) ---
DEAL_COUNTS = {
    "new_logo_standard": 46,      # 45 + 1 rounding patch
    "new_logo_scoped": 20,
    "renewal_clean": 45,
    "renewal_touched": 4,         # locked: 3-4, deliberately not round
    "delivery_linked": 25,
    "delivery_standalone": 10,
}  # total 150

# --- NGP margin bands (Dataset Design §2.1) ---
# Must be visibly bimodal: hardware thin, services fat.
MARGIN_BANDS = {
    "new_logo": (0.14, 0.22),
    "renewal_upsell": (0.22, 0.32),
    "project_delivery": (0.38, 0.50),
}

REVENUE_BANDS = {
    "new_logo": (180_000, 1_400_000),
    "renewal_upsell": (90_000, 550_000),
    "project_delivery": (150_000, 750_000),
}

# --- Cost bands, annual RM (Dataset Design §1) ---
SALARY_BANDS = {
    "Sales": (78_000, 132_000),
    "Sales Support": (66_000, 102_000),
    "Product Management": (84_000, 126_000),
    "Consulting": (90_000, 150_000),
    "Delivery": (60_000, 108_000),
}

# --- KPI schemes by function (Dataset Design §5) ---
# EBITDA deliberately absent at individual level (§5.3).
KPI_SCHEMES = {
    "Sales":              [("revenue", 40), ("ngp", 30), ("collections", 20), ("non_financial", 10)],
    "Sales Support":      [("ngp", 45), ("revenue", 30), ("non_financial", 25)],
    "Product Management": [("ngp", 50), ("revenue", 25), ("non_financial", 25)],
    "Consulting":         [("ngp", 50), ("revenue", 20), ("non_financial", 30)],
    "Delivery":           [("ngp", 45), ("collections", 25), ("non_financial", 30)],
}

# --- Recognition materiality: roles recognised by default (Rulebook §6.2) ---
RECOGNISED_DEFAULT = {
    ("new_logo", False): ["Sales", "Sales Support", "Product Management"],
    ("new_logo", True): ["Sales", "Sales Support", "Product Management", "Consulting"],
    ("renewal_upsell", False): ["Sales", "Product Management"],
    ("renewal_upsell", True): ["Sales", "Product Management", "Sales Support", "Consulting"],
    ("project_delivery", False): ["Delivery", "Consulting", "Sales Support"],
    # Sales & PM on delivery are materiality-gated: recognised only on logged event.
}

COLLECTION_LAG_BANDS = {
    "new_logo": (30, 120),
    "renewal_upsell": (20, 75),
    "project_delivery": (45, 165),
}

# Dataset "current date" — anything invoiced+lag beyond this is uncollected.
CURRENT_QUARTER_INDEX = 7  # 2024-Q4
