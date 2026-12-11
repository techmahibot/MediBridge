import re
from decimal import Decimal
from typing import Literal

Status = Literal["above", "below", "within", "unknown"]
NUMBER = r"[+-]?(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)"
INTERVAL = re.compile(rf"({NUMBER})\s*(?:[-–—]|to)\s*({NUMBER})", re.IGNORECASE)
LIMIT = re.compile(rf"(<=|>=|≤|≥|<|>)\s*({NUMBER})")


def range_status(value: str, unit: str, reference: str) -> Status:
    """Compare a numeric result with the reference supplied for that same row."""
    unit = unit.strip()
    value = value.strip().replace("−", "-")
    reference = reference.strip()
    if not unit or not re.fullmatch(NUMBER, value):
        return "unknown"
    # A bare interval uses the row's unit. An explicit unit must match exactly.
    if reference.endswith(unit) and not unit[0].isdigit():
        reference = reference[:-len(unit)].rstrip()
    reference = reference.replace("−", "-")
    result = Decimal(value)
    interval = INTERVAL.fullmatch(reference)
    if interval:
        low, high = map(Decimal, interval.groups())
        if low > high:
            return "unknown"
        if result < low:
            return "below"
        if result > high:
            return "above"
        return "within"

    limit = LIMIT.fullmatch(reference)
    if limit:
        op, bound = limit.groups()
        threshold = Decimal(bound)
        if op in ("<", "<=", "≤"):
            return "above" if result > threshold or (result == threshold and op == "<") else "within"
        return "below" if result < threshold or (result == threshold and op == ">") else "within"
    return "unknown"
