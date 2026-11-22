# Phase 3 — Q&A / Chat with Papers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ask questions and get answers grounded in the uploaded document + related papers, with source citations and streaming responses (Server-Sent Events), featuring a chat UI with document toggle ("only my document" vs "include related papers").

**Architecture:**
- `backend/app/services/rag.py`:
  - RAG retriever: embeds user question, queries ChromaDB collections (`user_docs` and optionally `reference_docs`), retrieves top-k chunks (3–5 chunks).
  - Prompt builder: constructs strict grounding prompt ("Answer ONLY from the provided context; if not found, state 'Not found in the documents'; cite sources as [Source: title]").
  - Streaming generator: wraps Ollama chat streaming (`stream=True`) to yield chunks via SSE.
- `backend/app/routers/chat.py`: Endpoint `POST /api/chat` returning a `StreamingResponse`.
- Frontend: Chat UI component with conversation history, source citations panel, and "Only my document" vs "Include related papers" toggle.

**Tech Stack:** Python 3.12, FastAPI (`StreamingResponse`), ChromaDB, sentence-transformers, Ollama streaming, React, Tailwind.

**Spec:** `RESEARCHRADAR_GUIDE.md` Phase 3.

## Global Constraints

- Open source only. No paid APIs.
- Laptop friendly, CPU-only. Streaming keeps UI responsive.
- Strict grounding rules: out-of-scope questions get "Not found in the documents".
- Commit after each working step.

## Review Focus

- SSE streaming stability and error handling when Ollama is slow or disconnected.
- Context window size kept small (3–5 chunks) to ensure fast CPU inference.
- Accurate source citation extraction.

---

### Task 1: RAG Service & Prompt Builder

**Files:**
- Create: `backend/app/services/rag.py`, `backend/tests/test_rag.py`

**Interfaces:**
- Produces: `retrieve_rag_context(question: str, doc_id: str | None, include_related: bool) -> tuple[str, list[dict]]`, `generate_chat_stream(question: str, context: str)`.

- [ ] Write failing test for RAG context retrieval and prompt construction.
- [ ] Implement `rag.py` (ChromaDB query for user_docs and reference_docs, prompt formatting with strict citation rules).
- [ ] Run pytest. Commit `feat: add RAG retrieval and streaming prompt service`.

### Task 2: Chat API Streaming Router (`POST /api/chat`)

**Files:**
- Create: `backend/app/routers/chat.py`
- Modify: `backend/app/main.py`, `backend/tests/test_chat.py`

**Interfaces:**
- Produces: `POST /api/chat` (Server-Sent Events streaming response).

- [ ] Write failing test for chat router streaming endpoint.
- [ ] Implement `chat.py` router with `StreamingResponse` and register in `main.py`.
- [ ] Run pytest. Commit `feat: add chat streaming SSE router endpoint`.

### Task 3: Frontend Chat UI Component

**Files:**
- Create: `frontend/src/components/ChatPapers.jsx`
- Modify: `frontend/src/App.jsx`

- [ ] Build chat interface with message history, streaming response render, source citations panel, and scope toggle ("Only my document" vs "Include related papers").
- [ ] Build & test frontend. Commit `feat: add chat with papers frontend UI`.

### Task 4: Verification & Report

- [ ] Run all backend unit tests.
- [ ] Verify API endpoints, take Playwright screenshots at 1440 and 390 widths.
- [ ] Report each Phase 3 Done-when item as pass or fail with evidence.
