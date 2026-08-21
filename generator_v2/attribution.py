"""Attribution mechanics.

Two things live here, both load-bearing for the pitch:
  1. normalise_weights  -- Rulebook §7. Sum-to-100 is structurally impossible
     to violate because shares are DERIVED from raw weights, never entered.
  2. allocate_largest_remainder -- fixes the penny problem. Independent rounding
     of each role's share does not sum back to the deal value; the headline
     claim is "sums to exactly 100%", so the cents have to close exactly.
"""
from decimal import Decimal, ROUND_DOWN


def normalise_weights(weights: dict) -> dict:
    """Raw weights -> effective shares summing to exactly 1.0.

    Roles with weight 0 drop out entirely (this is how the role-toggle in the
    Day 4 UI works for free -- set weight to 0, remainder renormalises).
    """
    active = {r: w for r, w in weights.items() if w > 0}
    total = sum(active.values())
    if total <= 0:
        raise ValueError("attribution weights sum to zero")
    return {r: w / total for r, w in active.items()}


def allocate_largest_remainder(amount, weights: dict) -> dict:
    """Split `amount` across roles so the parts sum to `amount` EXACTLY.

    Round every share down to the cent, then hand the leftover cents out one at
    a time to the roles with the largest fractional remainders. Standard
    largest-remainder apportionment.
    """
    shares = normalise_weights(weights)
    amt = Decimal(str(amount)).quantize(Decimal("0.01"))
    cent = Decimal("0.01")

    exact = {r: amt * Decimal(str(s)) for r, s in shares.items()}
    floored = {r: v.quantize(cent, rounding=ROUND_DOWN) for r, v in exact.items()}

    allocated = sum(floored.values())
    leftover_cents = int(((amt - allocated) / cent).to_integral_value())

    # Largest fractional remainder first; role name as deterministic tiebreak.
    order = sorted(exact, key=lambda r: (-(exact[r] - floored[r]), r))
    out = dict(floored)
    for i in range(leftover_cents):
        out[order[i % len(order)]] += cent

    assert sum(out.values()) == amt, f"allocation did not close: {sum(out.values())} vs {amt}"
    return {r: float(v) for r, v in out.items()}


def split_pool_by_hours(pool_amount, hours_by_employee: dict) -> dict:
    """Delivery pool split by logged hours (Rulebook §5.1).

    Attribute by measurement where effort is observable. Reuses the same
    largest-remainder machinery so the pool also closes to the cent.
    """
    if not hours_by_employee or sum(hours_by_employee.values()) <= 0:
        raise ValueError("delivery deal has no logged hours")
    return allocate_largest_remainder(pool_amount, dict(hours_by_employee))
