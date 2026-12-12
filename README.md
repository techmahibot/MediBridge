# MediBridge

[Open the live demo](https://medibridge-fawn-three.vercel.app)

A local web prototype for fictional accounts, lab reports, medicine check-ins and general food education. Use synthetic data only.

## Run locally

Start from the project root in two terminals on macOS. The first setup uses Python 3.15 and Node.js 25.

```sh
cd backend
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m uvicorn app.main:app --reload
```

```sh
cd frontend
npm ci
npm run dev -- --hostname 127.0.0.1
```

Visit http://127.0.0.1:3000 and select Sign up. The frontend proxies /api/v1 to the local API on port 8000. Keep the samples directory alongside frontend.

## Walkthrough

1. Sign up with fictional details. In **Reports**, select **Upload report** and open **Standard CBC**. Review the values, enter a collection date and save it.
2. Open the saved report. The fictional CBC shows platelets above the reported range, haemoglobin below it and WBC within it. Select **Print summary** to print or save a PDF with page references.
3. Save the **Missing range** sample with a second date. Confirm that its haemoglobin range shows **Unable to assess**. In **Compare**, select both reports. Comparison matches test names and units. Check lab methods before interpreting changes.
4. Add a fictional medicine in **Medicines**, then select **Mark as taken**. Confirm that the streak reads one day and try **Undo**. The app uses India time for daily check-ins.
5. Ask the **Food assistant** about an everyday food choice. Local Ollama selects from suggestions based on [WHO healthy diet guidance](https://www.who.int/news-room/fact-sheets/detail/healthy-diet). The hosted demo serves saved guidance.

![Fictional lab report grouped by reported range](docs/screenshots/report-review.png)

![Medicine check-in and one-day streak on mobile](docs/screenshots/medicine-streak.png)

Automatic row extraction expects four columns separated by vertical bars. You can enter other readings manually. For an image-only PDF, the app runs English OCR on pages without selectable text, up to five per upload. Try **Scanned CBC** and use **Open original PDF** to verify dates, decimals, units and ranges. Other report layouts may still require manual entry.

The bundled English OCR model is from [Tesseract tessdata_fast 4.1.0](https://github.com/tesseract-ocr/tessdata_fast/tree/4.1.0). Its license is in `backend/app/tessdata/LICENSE`. OCR runs in the MediBridge backend.

## Local storage

SQLite data and a local encryption key live in backend/private (ignored by Git). Keep them together. Profiles, report contents and medicine details are encrypted. Check-in dates and other database metadata remain visible. The key resides on the same computer. Use a private development machine. Passwords use Argon2id. Browser sessions expire after 24 hours. This demo lacks email verification, password recovery and production hosting controls.

## Hosted demo

The Vercel deployment serves both Next.js and FastAPI from the same origin. The hosted API uses a separate Neon PostgreSQL database and a Vercel production secret named MEDIBRIDGE_RECORD_KEY. Keep this key across deployments. The hosted upload limit is 4 MB. The food assistant uses saved guidance when the local Ollama service is unavailable.

The repository disables automatic Vercel builds. The deployment script packages Next.js and FastAPI together and generates the configuration used by the existing `medibridge` project.

From the repository root, stage a fresh directory and deploy it to the existing project.

```sh
stage_dir=$(mktemp -d)
sh scripts/prepare-vercel.sh "$stage_dir"
cd "$stage_dir"
npx --yes vercel link --project medibridge
npx --yes vercel deploy --prod
```

From the repository root, run `sh scripts/check-deployment.sh https://medibridge-fawn-three.vercel.app` to verify production. Pass a preview URL instead to check a publicly accessible preview. If Vercel is holding the production domain on a rollback, promote the verified deployment from the Vercel dashboard. Account data, keys and virtual environments stay outside the deployment.
