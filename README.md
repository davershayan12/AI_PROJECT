# ResearchRadar

A local, open-source demo for academic papers. It will find related papers, check similarity, and answer questions from a document. Everything runs on a laptop. No paid APIs.

Phase 0 is the skeleton: a health check, a local LLM call, and embeddings. Later phases add the three features.

## Stack

- Backend: Python 3.12, FastAPI, CPU-only PyTorch
- Frontend: React, Vite, Tailwind CSS, shadcn/ui
- LLM: Ollama `qwen3:4b` (thinking off by default)
- Embeddings: `all-MiniLM-L6-v2`

## Setup

```powershell
# backend
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload

# frontend
cd frontend
npm install
npm run dev
```

Ollama lives at `D:\ollama\ollama.exe` (version 0.40.17) and is not on PATH. The model `qwen3:4b` is already pulled. Start it with `D:\ollama\ollama.exe serve` if port 11434 is not already up.

## Laptop benchmark

Measured on Lenovo V15 G4 (CPU-only, Python 3.12):

| Check | Result |
|---|---|
| LLM tokens/sec (`qwen3:4b`) | 1.21 tokens/sec |
| Embedding speed (`all-MiniLM-L6-v2`) | 206.0 chunks/sec (100 chunks in 0.485s) |
| RAM usage | 526.4 MB |

## Limits

- CPU inference is slow. A short answer can take several seconds.
- Later plagiarism checks only cover papers fetched from free sources.
- AI-text scores, when added, are a hint, not proof.
