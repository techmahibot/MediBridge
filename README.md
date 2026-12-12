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

1. Upload a text PDF or open Standard CBC. Check the readings and enter a collection date. Confirm and save. The app stores source text and reviewed rows, not the original PDF.
2. Save a second dated sample. Compare matches identical test names (ignoring case) and units. Check the testing methods yourself. Automatic row extraction expects four columns split with vertical bars. Enter other rows manually. Scans require OCR.
3. Add a medicine with a daily time in IST. Mark as taken or undo today's entry. A missed full day breaks the streak. Check-ins do not change prescriptions or send notifications.
4. The food assistant uses local Ollama with qwen2.5:3b to select a general topic from a fixed set of answers based on [WHO healthy diet guidance](https://www.who.int/news-room/fact-sheets/detail/healthy-diet). It sends only the question to the local model. Suggested prompts have saved answers if Ollama is offline.

## Local storage

SQLite data and a local encryption key live in backend/private (ignored by Git). Keep them together. Profiles, report contents and medicine details are encrypted. Check-in dates and other database metadata remain visible. The key resides on the same computer. Use a private development machine. Passwords use Argon2id. Browser sessions expire after 24 hours. This demo lacks email verification, password recovery and production hosting controls.

## Hosted demo

The Vercel deployment serves both Next.js and FastAPI from the same origin. The hosted API uses a separate Neon PostgreSQL database and a Vercel production secret named MEDIBRIDGE_RECORD_KEY. Keep this key across deployments. The hosted upload limit is 4 MB. The food assistant uses saved guidance when the local Ollama service is unavailable.

To update the existing deployment, stage the source with `sh scripts/prepare-vercel.sh /path/to/staging`, then run `vercel link --project medibridge` and `vercel deploy --prod` in that staging directory. Account data, keys and virtual environments stay outside the deployment.
