# MediBridge • Day 2

From backend, run .venv/bin/python -m uvicorn app.main:app --reload.
From frontend, run npm run dev in another terminal. Open http://localhost:3000.
Choose samples/01-standard.pdf and click Upload and extract. The local API reads selectable text by page. Clear removes the result from the screen. Scans need OCR and are not supported yet.

Use only the synthetic samples. The standard sample should eventually show
haemoglobin below, WBC within and platelets above their printed ranges.
The second sample has a blank haemoglobin range. The third intentionally
shows 105 instead of 10.5 for a manual correction exercise.
