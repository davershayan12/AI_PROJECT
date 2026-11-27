# ResearchRadar

ResearchRadar is a local-first research workspace for finding related papers, reviewing text similarity, asking questions about papers, and improving selected paragraphs. The frontend is React/Vite, the API is FastAPI, and local language-model requests use Ollama.

## What it does

- **Find papers:** Upload a PDF, DOCX, or TXT file. ResearchRadar extracts its text, stores searchable chunks, asks the configured local model for a title and search queries, fetches papers from arXiv and OpenAlex, then ranks results against the uploaded document.
- **Similarity check:** Compare a paper with the local reference collection and report matching passages. The page also displays an AI-writing signal from a selected detector or a fallback heuristic. Similarity and AI-writing estimates are separate signals.
- **Document chat:** Ask questions about an uploaded paper. The backend retrieves relevant document and reference chunks, then streams a grounded answer with source labels.
- **Improve:** Check document structure, language, readability, citations, and section quality. Qwen reviews sections and rewrites selected weak paragraphs into a separate draft. The live editor shows streamed text and moving cursor markers. Accept or reject each paragraph edit, download the draft as DOCX, or download the review report. The original upload is not overwritten.
- **System status:** Inspect the API, Ollama model availability, and local vector-store counts.

## Stack and local models

- **Frontend:** React 19, Vite, Tailwind CSS, lucide-react
- **Backend:** Python, FastAPI, Uvicorn
- **Local model server:** Ollama at `http://127.0.0.1:11434`
- **Chat and paper-query extraction:** `LLM_MODEL` from `backend/.env`, default `qwen3:1.7b`
- **Improve review and paragraph edits:** `qwen3:4b` (used explicitly by the Improve services)
- **Embeddings:** `sentence-transformers/all-MiniLM-L6-v2`
- **Local storage:** ChromaDB for document/reference chunks; SQLite for paper-search caching; JSON files for saved Improve jobs
- **Free paper sources:** arXiv and OpenAlex APIs

The model names above need to be available in Ollama. Check with `ollama list`. If your Ollama models are stored in `D:\ollama`, configure Ollama’s `OLLAMA_MODELS` environment variable to that directory before starting Ollama. ResearchRadar calls Ollama’s local HTTP API; it does not load model files directly.

## Run on Windows

### Requirements

- Python 3.10 or newer (the current dependencies support modern Python 3; Python 3.12 is a good choice)
- Node.js 18 or newer, with npm
- Ollama installed and running locally
- `qwen3:1.7b` and `qwen3:4b` downloaded in Ollama

### 1. Start Ollama

Start Ollama from its app, or in a terminal:

```powershell
ollama serve
```

If Ollama is already running as a background service, this command may report that the port is occupied; that means the service is already active. Confirm the models are installed:

```powershell
ollama list
```

Pull a missing model with:

```powershell
ollama pull qwen3:1.7b
ollama pull qwen3:4b
```

### 2. Install and start the backend

From the project folder:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Then start the API:

```powershell
cd ..
.\start_backend.bat
```

`start_backend.bat` changes into `backend` and runs Uvicorn on `127.0.0.1:8005` with reload enabled. Leave its terminal open. Check the API at `http://127.0.0.1:8005/health`; a working API returns `{"status":"ok"}`. Interactive API docs are at `http://127.0.0.1:8005/docs`.

### 3. Install and start the frontend

Open another terminal in the project folder:

```powershell
cd frontend
npm install
npm run dev
```

Open the URL Vite prints, usually `http://localhost:5173`.

The Vite development server probes for the ResearchRadar API on port 8005 first and forwards `/api/*` and `/health` requests to it. If the backend is stopped, API calls show a backend connection error. Keep both the frontend and backend terminals running while using the app.

## Improve workflow

1. Upload or select a paper in **Find papers**. Text extraction is required; scanned PDFs without a text layer may need OCR before they can be reviewed.
2. Open **Improve** and select **Improve paper**.
3. The backend checks sections, runs language and citation checks, asks `qwen3:4b` for section feedback, and rewrites selected paragraphs. It edits only a limited number of paragraphs and never automatically replaces the complete paper.
4. Read the live document preview. Use **Accept edit** or **Reject** for each rewritten paragraph.
5. Choose **Download DOCX** for the current draft, or **Report** for the review notes and scores.

Improve jobs are saved in `data/improve_jobs/` so completed results survive a backend reload. If the backend stops during a run, it resumes that job after restart. Saved job files contain the submitted text and stay in the local, git-ignored `data/` directory. Old job files expire after seven days.

## API overview

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/health` | Backend health status |
| `POST` | `/api/papers/upload` | Upload and index PDF/DOCX/TXT text |
| `POST` | `/api/papers/related` | Search and rank related papers |
| `POST` | `/api/plagiarism/check` | Run similarity and AI-writing-signal analysis |
| `POST` | `/api/chat` | Stream a document-grounded answer (SSE) |
| `GET` | `/api/settings` | Report local system and model status |
| `POST` | `/api/improve` | Start a background paper-review job |
| `GET` | `/api/improve/{job_id}` | Read progress or completed Improve results |
| `POST` | `/api/improve/export-docx` | Export draft text as a DOCX file |

## Local data

Runtime data is stored under `data/` and is excluded from Git:

- `data/chroma_db/`: uploaded-document and reference-paper chunks/vectors
- `data/researchradar.db`: cached paper-search responses
- `data/improve_jobs/`: saved Improve job state and source text, retained for up to seven days
- `data/huggingface/`: Hugging Face model cache used by local NLP components

Removing these folders deletes their corresponding local indexes, caches, saved jobs, or downloaded model files. Keep backups of original papers separately; ResearchRadar does not use the Improve draft to overwrite the uploaded file.

## Notes and limitations

- **AI-writing signals are estimates.** Detector results can disagree and may incorrectly label human-written or AI-assisted text. They are not proof of authorship or misconduct. Improve is intended to improve clarity and academic flow, not to guarantee or target a detector score.
- **Similarity coverage is limited to available sources.** The related-paper corpus is built from papers the free arXiv and OpenAlex services return; it is not a search of every journal or the whole internet.
- **Ollama performance depends on the laptop.** On CPU-only hardware, section review and edits may take a while. Keep Ollama and the backend running until the job finishes.
- **LanguageTool can be unavailable.** ResearchRadar still runs its deterministic language checks and readability scoring when the LanguageTool server cannot start.
- **Online search requires a connection.** Local document analysis and Ollama calls use local services, but arXiv/OpenAlex search requires internet access.
- **Model-generated edits need review.** Check technical meaning, citations, and factual claims before using a rewritten paragraph in submitted work.

## Project layout

```text
backend/
  app/
    main.py                 FastAPI app and startup recovery for Improve jobs
    routers/                HTTP API routes
    services/               Parsing, retrieval, language, citation, LLM, and review logic
  requirements.txt
frontend/
  src/
    App.jsx                 Workspace tabs and active-paper state
    components/             Landing page, paper finder, similarity, chat, Improve, and status UI
    index.css               Workspace and component styles
  vite.config.ts            Vite dev server and backend API proxy
start_backend.bat           Windows backend launcher (port 8005)
data/                       Local indexes, caches, and saved jobs (git-ignored)
```

## Build the frontend

```powershell
cd frontend
npm run build
```

The production bundle is written to `frontend/dist/`.
