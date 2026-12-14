# Report extraction benchmark

The benchmark runs against seven synthetic PDF cases using the same extraction code as the app. Four of the cases are raster variations generated from bundled fixtures. This small set measures behavior on those examples.

From the repository root, run:

```sh
backend/.venv/bin/python scripts/benchmark-reports.py
```

Rows match by case-insensitive test name. Values, units, printed ranges and page numbers are scored independently by exact match. An unmatched row counts as incorrect for all fields. Unexpected and duplicate rows are counted separately.

| Fixture | Rows matched | Exact values | Exact units | Exact ranges | Source pages | Extra rows |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Native CBC | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 0 |
| Native lipid table | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 0 |
| Image-only CBC | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 0 |
| Compressed CBC at 110 DPI | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 0 |
| Faded CBC at 150 DPI | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 0 |
| CBC rotated 90° | 0/3 | 0/3 | 0/3 | 0/3 | 0/3 | 1 |
| Scanned lipid table | 0/3 | 0/3 | 0/3 | 0/3 | 0/3 | 0 |

The native table aligned correctly, while the scanned version's text did not preserve the column boundaries needed by the parser. The rotated CBC produced a spurious row and none of the expected measurements. Rotate sideways scans before upload. For layouts with missing or unreliable rows, open the original PDF and correct or add measurements during review.

These observations describe the bundled synthetic cases. They do not establish accuracy on patient reports.
