# ResearchRadar

ResearchRadar is a 100% free, open-source, local-first academic paper intelligence and plagiarism suite designed to run entirely on laptop hardware (CPU-only, Lenovo V15 G4, no dedicated GPU).

## Features

1. **Related Paper Finder**: Upload a research paper (PDF, DOCX, TXT) to automatically parse text, chunk, embed (`all-MiniLM-L6-v2`), extract search queries via local Qwen LLM, query arXiv and OpenAlex APIs (with SQLite caching), and rank top related papers by cosine similarity.
2. **Plagiarism & Similarity Checker**: Check document text against a dynamic reference corpus of related papers using exact copy detection (`rapidfuzz` + 5-gram shingling) and paraphrase detection (embedding cosine similarity), complete with an indicative AI-written probability signal and mandatory academic disclaimer.
3. **Q&A Chat with Papers**: Ask questions and get answers grounded strictly in your uploaded document and related papers using a local RAG pipeline with Server-Sent Events (SSE) token streaming.
4. **Settings & System Status**: Monitor local Ollama model config, embedding model status, vector store chunk counts, and offline CPU mode metrics.

---

## Architecture

```
researchradar/
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── routers/        # papers.py, plagiarism.py, chat.py, settings.py
│   │   ├── services/       # parser.py, retriever.py, embeddings.py, vectorstore.py, llm.py, extractor.py, plagiarism.py, rag.py
│   │   └── core/config.py
│   ├── tests/              # pytest suite (17 tests)
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/     # RelatedPapers.jsx, PlagiarismChecker.jsx, ChatPapers.jsx, SettingsView.jsx
│   │   ├── App.jsx
│   │   └── index.css       # CLAUDE.md custom dark-theme palette
│   └── vite.config.ts
├── data/                   # chroma_db/, researchradar.db (gitignored)
├── CLAUDE.md
└── README.md
```

---

## Tech Stack (100% Open Source)

- **Backend**: Python 3.12, FastAPI, Uvicorn, SQLite, PyMuPDF, python-docx, datasketch, rapidfuzz
- **Frontend**: React, Vite, Tailwind CSS, lucide-react
- **Local LLM**: Ollama with `qwen3:4b` (thinking mode disabled by default for speed; `<think>` tags stripped)
- **Embeddings**: `sentence-transformers` (`all-MiniLM-L6-v2`)
- **Vector DB**: ChromaDB (local persistent storage)
- **Paper Sources**: arXiv API, OpenAlex API (free, rate-limited public APIs with SQLite caching)

---

## Setup Instructions

### 1. Prerequisites
- Python 3.12+
- Node.js 18+
- Ollama installed locally at `D:\ollama\ollama.exe` (or on PATH) with `qwen3:4b` pulled.

### 2. Start Ollama
```powershell
D:\ollama\ollama.exe serve
```
*(Ensure `qwen3:4b` is available via `ollama list`)*

### 3. Backend Setup
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
To run tests:
```powershell
pytest -k "not integration"
```

### 4. Frontend Setup
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## Laptop Benchmark Results

Measured on Lenovo V15 G4 (CPU-only, Python 3.12, 16 GB RAM):

| Metric | Result |
|---|---|
| **LLM Inference Speed** (`qwen3:4b`) | ~1.21 tokens/sec |
| **Embedding Speed** (`all-MiniLM-L6-v2`) | 206.0 chunks/sec (100 chunks in 0.485s) |
| **System RAM Usage** | 526.4 MB |

---

## Known Limitations

1. **CPU Inference Latency**: Running `qwen3:4b` on CPU takes several seconds per LLM response. Keep questions and prompts concise.
2. **Plagiarism Scope**: Plagiarism checking covers papers fetchable from free public APIs (arXiv & OpenAlex), not the entire internet.
3. **AI-Text Detection**: AI-written probability scores are probabilistic heuristics and must be treated as indicative hints, never as definitive proof of academic misconduct.
4. **API Rate Limits**: Free external APIs (arXiv, OpenAlex) are rate-limited; results are aggressively cached in SQLite to ensure instant subsequent lookups.
