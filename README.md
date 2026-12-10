# MediBridge • Day 1

From backend, run .venv/bin/python -m uvicorn app.main:app --reload.
From frontend, run npm run dev in another terminal. Open http://localhost:3000.
The page checks API connectivity and selects a local file. It does not upload it.

Use only the synthetic samples. The standard sample should eventually show
haemoglobin below, WBC within and platelets above their printed ranges.
The second sample has a blank haemoglobin range. The third intentionally
shows 105 instead of 10.5 for a manual correction exercise.
