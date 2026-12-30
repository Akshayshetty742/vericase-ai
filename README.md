# VeriCase AI

**Team Apex Squad · Novartis NEST 3.0 · PS-01**

Deterministic, citation-verified Individual Case Safety Report (ICSR) discrepancy review workbench. Zero write-back to source records — human pharmacovigilance reviewers always decide.

## Architecture

- **`data/cases.json`** — 4 synthetic demo ICSR cases with versioned source passages and OCR confidence scores:
  - `DEMO-001` (**S1**): Strength conflict (`50 mg` structured vs. `5 mg` Follow-up Letter v1 p2 para 3, low OCR confidence `62%`).
  - `DEMO-002` (**S2 + S3**): Uncoded symptom (`"Itching and a raised rash"` with only `Rash` coded) + Seriousness/Outcome verification (`Hospitalisation` vs. `Recovered`).
  - `DEMO-003` (**S4**): Onset date / TTO conflict (`12 May 2026` vs. `21 May 2026` — `2` vs. `11` days to onset).
  - `DEMO-004` (**Control**): Clean control case returning `0` flags.
- **`backend/`** — Python + FastAPI + Pydantic:
  - `rules.py` — Deterministic checks S1–S4.
  - `verifier.py` — Strict verbatim-quote substring verifier (drops uncited/hallucinated findings) and deterministic `HIGH` / `MEDIUM` / `LOW` ranking.
  - `audit.py` — Append-only JSONL audit log with SHA-256 hash chaining.
  - `main.py` — Read-only API endpoints (`GET /api/cases`, `POST /api/cases/{case_id}/analyze`, `POST /api/findings/{finding_id}/decision`, `GET /api/audit`).
- **`frontend/`** — React + Vite + Tailwind CSS enterprise medical workbench with Case Queue sidebar, exact **5-Part Finding Cards**, Dismiss-with-Reason modal, Source Document viewer, and Audit Log drawer.

## Local Setup (Windows PowerShell)

### 1. Backend

```powershell
cd vericase-ai
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt
pytest backend\tests -v
python -m uvicorn backend.main:app --reload --port 8000
```

### 2. Frontend (separate PowerShell window)

```powershell
cd vericase-ai\frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.
