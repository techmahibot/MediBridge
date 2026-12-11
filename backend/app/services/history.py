import re
from datetime import date, timedelta
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class Reading(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=100)
    value: str = Field(pattern=r"^-?[0-9]{1,12}(\.[0-9]{1,8})?$")
    unit: str = Field(min_length=1, max_length=50)
    reference: str = Field(max_length=100)
    page: int = Field(ge=1)


def extract_rows(pages):
    rows = []
    for page in pages:
        for line in page.text.splitlines():
            parts = [part.strip() for part in line.split("|")]
            if len(parts) == 4 and parts[0].lower() != "test name" and re.search(r"\d", parts[1]):
                rows.append(dict(zip(("name", "value", "unit", "reference"), parts), page=page.page))
    return rows


def comparison(previous, current):
    changes = []
    for row in current["rows"]:
        matches = [old for old in previous["rows"] if old["name"].casefold() == row["name"].casefold()]
        if len(matches) != 1 or matches[0]["unit"] != row["unit"]:
            continue
        old = matches[0]
        baseline = Decimal(old["value"])
        delta = Decimal(row["value"]) - baseline
        changes.append(dict(name=row["name"], unit=row["unit"], previous=old["value"],
                            current=row["value"], change=f"{delta:+f}" if delta else "0",
                            percent=f"{delta * 100 / baseline:+.1f}%" if baseline > 0 else None,
                            ranges=[old["reference"], row["reference"]]))
    return changes


def streak(days: set[str], today: date) -> int:
    cursor = today if today.isoformat() in days else today - timedelta(days=1)
    count = 0
    while cursor.isoformat() in days:
        count += 1
        cursor -= timedelta(days=1)
    return count
