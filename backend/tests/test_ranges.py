import pytest

from app.services.ranges import range_status


@pytest.mark.parametrize(("value", "unit", "reference", "expected"), [
    ("10.5", "g/dL", "12-15", "below"),
    ("6500", "cells/uL", "4000–11000", "within"),
    ("420000", "cells/uL", "150000-400000", "above"),
    ("12", "g/dL", "12-15", "within"),
    ("15", "g/dL", "12-15 g/dL", "within"),
    ("15.00000001", "g/dL", "12-15", "above"),
    ("3", "mg/L", "<3", "above"),
    ("3", "mg/L", "≤ 3", "within"),
    ("3", "mg/L", ">3", "below"),
    ("3", "mg/L", ">=3", "within"),
    ("-1", "mV", "−2 to −1", "within"),
    ("3", "g/dL", "", "unknown"),
    ("3", "g/dL", "1-5 mg/dL", "unknown"),
    ("3", "", "1-5", "unknown"),
    ("3", "g/dL", "5-1", "unknown"),
    ("3", "g/dL", "Adult: 1-5", "unknown"),
    ("<3", "g/dL", "1-5", "unknown"),
])
def test_reported_range(value, unit, reference, expected):
    assert range_status(value, unit, reference) == expected
