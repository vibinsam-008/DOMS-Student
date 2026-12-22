# MIT Student Outpass — FastAPI + MongoDB Backend

Standalone Python FastAPI service exposing the exact `/api/student/*` contract used by the React student portal, backed by MongoDB via Motor.

## Run Locally

```bash
cd fastapi_backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

export MONGODB_URI="mongodb://localhost:27017"
export MONGODB_DB="mit_student_outpass"
export SESSION_SECRET="change-me-in-production"

uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

To route the Node/Express frontend server through FastAPI, set:

```bash
export FASTAPI_BASE_URL="http://127.0.0.1:8000"
```

Interactive OpenAPI docs are available at `http://localhost:8000/docs`.
