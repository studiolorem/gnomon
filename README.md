# Gnomon

Enter your birth details, see your natal chart, and ask an AI oracle about your life. Answers are read from your birth chart and today's sky. See [docs/PRD.md](docs/PRD.md) for the full product plan.

- **frontend/**: Next.js app (birth form, chart view, oracle chat)
- **backend/**: FastAPI app (place search, chart calculations with kerykeion, the Claude-powered oracle, daily limits)

## Running locally

You need Python 3.12+ and Node.js. Run the backend and frontend in two terminal windows.

### 1. Backend

First time only:

```bash
cd backend
python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env
```

Then put your Anthropic API key in `backend/.env`. Start the server:

```bash
cd backend
.venv/bin/uvicorn app.main:app --port 8000 --reload
```

### 2. Frontend

First time only:

```bash
cd frontend
npm install
echo "NEXT_PUBLIC_API_URL=http://localhost:8000" > .env.local
```

Start the server:

```bash
cd frontend
npm run dev
```

Open http://localhost:3000.

## Settings (backend/.env)

| Variable | What it does | Default |
|---|---|---|
| `ANTHROPIC_API_KEY` | Your Claude API key. Never commit it. | (none) |
| `ORACLE_MODEL` | Which Claude model answers questions | `claude-opus-5-5` |
| `ORACLE_EFFORT` | How hard the model thinks (`low`, `medium`, `high`) | `low` |
| `ORACLE_ENABLED` | Kill switch: `false` stops all Claude calls | `true` |
| `QUESTIONS_PER_VISITOR_PER_DAY` | Free questions per visitor per day | `3` |
| `QUESTIONS_GLOBAL_PER_DAY` | Total questions per day across everyone | `100` |
| `ALLOWED_ORIGINS` | Frontend URLs allowed to call the API | `http://localhost:3000` |
| `TRUST_PROXY` | Read visitor IPs from `X-Forwarded-For` (only behind a trusted host) | `false` |

## License

[AGPL-3.0](LICENSE), because the chart engine (kerykeion and libephemeris) is AGPL-licensed.
