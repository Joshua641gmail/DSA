# Luganda Voice Intelligence (LVI)

An African-language voice intelligence project: a React public website and Django REST-style API prototype for analysing spoken feedback and language data.

## Product vision
LVI explores how voice-first systems can make it easier to understand community feedback in Luganda and other under-resourced languages. The prototype currently accepts typed text and returns a transparent baseline analysis (topics, sentiment cues, keywords, and a short summary). Speech transcription and trained language models are intentionally modular and are **not represented as implemented** until a real model/provider is connected.

## Website pages
- Home
- About
- Technology
- Use Cases
- Research
- Projects
- Resources
- Live Demo
- Documentation
- Contact

## Stack
- Frontend: React, Vite, React Router, plain CSS
- Backend: Python, Django, Django REST Framework, django-cors-headers
- Database: SQLite for local development

## Requirements
- Python 3.10+
- Node.js 18+
- npm

## Run locally

### 1. Backend
Open a terminal in `backend`:

```bash
python -m venv venv
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

API runs at `http://127.0.0.1:8000`.

### 2. Frontend
Open a second terminal in `frontend`:

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`).

## Demo API
- `GET /api/health/`
- `POST /api/analyze/` with JSON: `{"text":"Abantu tebalina mazzi mu kitundu kyaffe."}`

## Important implementation notes
- The baseline analyser is a demonstration, not a validated Luganda NLP model.
- Do not upload sensitive personal information or identifiable recordings.
- No audio transcription, production authentication, model training, or cloud deployment is claimed in this starter.
- To add real speech recognition later, implement a provider/model adapter in `backend/api/services/` and document its language coverage, licensing, latency, privacy, and evaluation results.

## GitHub Pages note
The frontend uses hash-based routing so page navigation works on GitHub Pages. GitHub Pages can host the built React frontend, but it cannot run Django. For the full live demo, deploy Django separately to a Python-capable host and set `VITE_API_BASE_URL` to that API URL. The public information pages can be hosted on GitHub Pages without the backend.
