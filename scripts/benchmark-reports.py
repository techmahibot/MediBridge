"""Score extraction on the bundled fictional PDFs and reproducible scan variants."""
from dataclasses import dataclass
from pathlib import Path
import sys

import pymupdf

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.services.history import extract_rows
from app.services.pdf_service import extract_pages

SAMPLES = ROOT / "frontend" / "public" / "samples"
CBC = [
    ("haemoglobin", "10.5", "g/dL", "12-15", 1),
    ("wbc", "6500", "cells/uL", "4000-11000", 1),
    ("platelets", "420000", "cells/uL", "150000-400000", 1),
]
LIPIDS = [
    ("total cholesterol", "177", "mg/dL", "<200", 1),
    ("hdl cholesterol", "49", "mg/dL", "", 1),
    ("triglycerides", "161", "mg/dL", "<150", 1),
]
FIELDS = ("name", "value", "unit", "reference", "page")


@dataclass
class Case:
    label: str
    pdf: bytes
    expected: list
    rotation: int = 0


def rasterize(dpi, quality, rotation=0, sample="01-standard.pdf", fade=False):
    with pymupdf.open(SAMPLES / sample) as source, pymupdf.open() as output:
        original = source[0]
        image = original.get_pixmap(dpi=dpi, colorspace=pymupdf.csGRAY)
        if fade:
            pixels = bytes(190 + value // 4 for value in image.samples)
            image = pymupdf.Pixmap(pymupdf.csGRAY, image.width, image.height, pixels, False)
        page = output.new_page(width=original.rect.width, height=original.rect.height)
        page.insert_image(page.rect, stream=image.tobytes("jpeg", jpg_quality=quality), rotate=rotation)
        return output.tobytes()


def cases():
    return [
        Case("Native CBC", (SAMPLES / "01-standard.pdf").read_bytes(), CBC),
        Case("Native lipid table", (SAMPLES / "05-lipid-table.pdf").read_bytes(), LIPIDS),
        Case("Image-only CBC", (SAMPLES / "04-scanned-cbc.pdf").read_bytes(), CBC),
        Case("Compressed CBC at 110 DPI", rasterize(110, 45), CBC),
        Case("Faded CBC at 150 DPI", rasterize(150, 65, fade=True), CBC),
        Case("CBC rotated 90°", rasterize(150, 65, rotation=90), CBC),
        Case("CBC rotated 90° with correction", rasterize(150, 65, rotation=90), CBC, rotation=90),
        Case("Scanned lipid table", rasterize(200, 65, sample="05-lipid-table.pdf"), LIPIDS),
    ]


def main():
    print("| Fixture | Rows matched | Exact values | Exact units | Exact ranges | Source pages | Extra rows |")
    print("| --- | ---: | ---: | ---: | ---: | ---: | ---: |")
    for case in cases():
        try:
            rows = extract_rows(extract_pages(case.pdf, case.rotation))
        except ValueError:
            rows = []
        matched = {}
        for name, *_ in case.expected:
            candidates = [row for row in rows if row["name"].casefold() == name]
            if len(candidates) == 1:
                matched[name] = candidates[0]
        scores = [sum(name in matched and matched[name][field] == expected[index]
                      for expected in case.expected for name in (expected[0],))
                  for index, field in enumerate(FIELDS) if index]
        counts = [len(matched), *scores]
        cells = [f"{count}/{len(case.expected)}" for count in counts]
        print("| " + " | ".join([case.label, *cells, str(len(rows) - len(matched))]) + " |")


if __name__ == "__main__":
    main()
