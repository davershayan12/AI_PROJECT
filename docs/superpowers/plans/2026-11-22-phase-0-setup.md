# Phase 0 — Setup & Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A laptop skeleton that proves FastAPI, local Ollama (`qwen3:4b`), MiniLM embeddings, and a dark React page all run.

**Architecture:** FastAPI app with config, an Ollama HTTP client, and a sentence-transformers embedder. Vite + React page calls `GET /health`. No paper features.

**Tech Stack:** Python 3.12, FastAPI, CPU-only PyTorch, sentence-transformers, Ollama 0.40.17 at `D:\ollama`, Vite, React, Tailwind, shadcn/ui.

**Spec:** `RESEARCHRADAR_GUIDE.md` Phase 0, plus palette and rules in `CLAUDE.md`.

## Global Constraints

- Open source only. No paid APIs.
- CPU-only. Python 3.12 venv, not the 3.14 default.
- Model name `qwen3:4b` lives in `core/config.py`. Thinking off by default. Strip `<think>` tags.
- Palette only: `#140A0E`, `#3A1620`, `#7A2F3E`, `#C9817A`, `#F3DCCB`, `#E0652F`.
- Never commit `.venv`, `data/` contents, uploads, or secrets.
- One phase only. No Phase 1 code.

## Review Focus

- A `<think>` block in the middle of an answer must not be shown.
- Ollama down must raise a clear error, not hang forever.
- Empty text list to `embed` must not crash the model load.
- `/health` must stay JSON even if the model is not loaded.
- Frontend must show a friendly error when the backend is unreachable.

---

### Task 1: Repo skeleton

**Files:**
- Create: `.gitignore`, `README.md`, `data/.gitkeep`, `backend/app/__init__.py`, `backend/app/routers/.gitkeep`, `backend/app/models/.gitkeep`, `backend/app/services/.gitkeep`, `backend/app/core/.gitkeep`

- [ ] Write the files. No app code yet.
- [ ] Commit `chore: add phase 0 folder skeleton`.

### Task 2: GET /health

**Files:**
- Create: `backend/requirements.txt`, `backend/app/main.py`, `backend/tests/test_health.py`

**Interfaces:**
- Produces: FastAPI `app` in `app.main`. `GET /health` returns `{"status": "ok"}`.

- [ ] Write the failing test first.
- [ ] Install the venv and the health-test packages.
- [ ] Implement the route. Run pytest. Commit `feat: add health endpoint`.

### Task 3: llm.generate

**Files:**
- Create: `backend/app/core/config.py`, `backend/app/services/llm.py`, `backend/tests/test_llm.py`

**Interfaces:**
- Produces: `generate(prompt: str) -> str`. Settings: `model`, `think`, `ollama_url`.

- [ ] Tests: strip think tags (no network), then a real `generate("Say hi")`.
- [ ] Implement. Commit `feat: add ollama generate helper`.

### Task 4: embeddings

**Files:**
- Create: `backend/app/services/embeddings.py`, `backend/tests/test_embeddings.py`

**Interfaces:**
- Produces: `embed(texts: list[str]) -> list[list[float]]`.

- [ ] Test `embed(["hello"])` returns one non-empty float vector.
- [ ] Implement with `all-MiniLM-L6-v2`. Commit `feat: add minilm embeddings`.

### Task 5: Frontend health page

**Files:**
- Create: Vite app in `frontend/`.

- [ ] Scaffold Vite React, Tailwind, shadcn/ui, palette tokens.
- [ ] One dark page calls `/health` and shows loading, ok, or error.
- [ ] Commit `feat: add health page`.

### Task 6: Benchmark

**Files:**
- Create: `backend/scripts/benchmark.py`
- Modify: `README.md`

- [ ] Print LLM tokens/sec, embedding time for 100 chunks, process RAM.
- [ ] Save the numbers in README. Commit `docs: record laptop benchmark`.

### Task 7: Verify

- [ ] Run pytest, both servers, Playwright screenshots at 1440 and 390.
- [ ] Report each Phase 0 Done-when item as pass or fail.
