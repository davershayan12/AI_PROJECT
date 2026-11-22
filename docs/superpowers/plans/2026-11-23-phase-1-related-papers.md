# Phase 1 — Document Ingestion + Related Paper Finder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upload a document (PDF, DOCX, TXT), parse & chunk it, store embeddings in ChromaDB (`user_docs`), extract search queries via local LLM, fetch related papers from arXiv and OpenAlex (with SQLite caching), rank by cosine similarity, and display the top 10 in a polished UI.

**Architecture:**
- `backend/app/services/parser.py`: Extract text from PDF (`fitz`), DOCX (`docx`), or TXT; chunk text (~300 words, 50 overlap).
- `backend/app/services/retriever.py`: Query arXiv API and OpenAlex API with generated search queries; cache in SQLite.
- `backend/app/routers/papers.py`: Endpoints for `POST /upload` (ingest doc + extract topic/queries) and `POST /related` (retrieve and rank related papers).
- Frontend: Upload component + related papers list with title, authors, year, similarity score, and direct link, styled with CLAUDE.md palette.

**Tech Stack:** Python 3.12, FastAPI, PyMuPDF, python-docx, sentence-transformers, ChromaDB, httpx, SQLite, React, Tailwind, shadcn/ui.

**Spec:** `RESEARCHRADAR_GUIDE.md` Phase 1.

## Global Constraints

- Open source only. No paid APIs.
- Laptop friendly, CPU-only.
- All LLM interactions use `services/llm.py` with thinking OFF and `<think>` stripped.
- Palette rules: dark theme only (`bg-base`, `bg-surface`, `brand`, `accent-soft`, `text-main`, `accent`).
- Commit after each working step.

## Review Focus

- Malformed or unsupported file types must return clean HTTP 400 errors instead of unhandled server crashes.
- Rate-limiting or network timeouts from arXiv/OpenAlex must be caught gracefully and return cached or empty results.
- Empty document uploads or zero chunks extracted must be handled cleanly.

---

### Task 1: Parser and Chunker Service

**Files:**
- Create: `backend/app/services/parser.py`, `backend/tests/test_parser.py`

**Interfaces:**
- Produces: `extract_text(file_path: str, filename: str) -> str`, `chunk_text(text: str, chunk_size: int = 300, overlap: int = 50) -> list[str]`.

- [ ] Write failing test for text cleaning, chunking, and PDF/TXT parsing.
- [ ] Implement `parser.py`.
- [ ] Run pytest. Commit `feat: add document parser and chunker service`.

### Task 2: ChromaDB Vector Storage Integration

**Files:**
- Create: `backend/app/services/vectorstore.py`, `backend/tests/test_vectorstore.py`

**Interfaces:**
- Produces: `store_user_docs(doc_id: str, chunks: list[str], embeddings: list[list[float]])`, `get_user_doc_centroid(doc_id: str) -> list[float]`.

- [ ] Write failing test for storing and retrieving chunk embeddings from ChromaDB collection `user_docs`.
- [ ] Implement `vectorstore.py`.
- [ ] Run pytest. Commit `feat: add chromadb vector storage service`.

### Task 3: LLM Topic & Query Extractor

**Files:**
- Create: `backend/app/services/extractor.py`, `backend/tests/test_extractor.py`

**Interfaces:**
- Produces: `extract_topic_and_queries(text_sample: str) -> dict` (returns `{"title": str, "queries": list[str]}`).

- [ ] Write failing test using mocked LLM response for query extraction.
- [ ] Implement `extractor.py` utilizing `services/llm.py` with JSON prompt asking for title and 5 search queries.
- [ ] Run pytest. Commit `feat: add LLM topic and search query extractor`.

### Task 4: Paper Retriever & SQLite Caching Service

**Files:**
- Create: `backend/app/services/retriever.py`, `backend/tests/test_retriever.py`

**Interfaces:**
- Produces: `fetch_papers(queries: list[str]) -> list[dict]` (queries arXiv & OpenAlex, caches in SQLite).

- [ ] Write failing test for SQLite caching and paper retrieval parsing.
- [ ] Implement `retriever.py` with httpx requests to arXiv API (`http://export.arxiv.org/api/query`) and OpenAlex API (`https://api.openalex.org/works`), plus SQLite cache.
- [ ] Run pytest. Commit `feat: add arXiv and OpenAlex retriever with SQLite cache`.

### Task 5: Similarity Ranking & Papers Router (`POST /upload` & `POST /related`)

**Files:**
- Create: `backend/app/routers/papers.py`, `backend/tests/test_papers.py`
- Modify: `backend/app/main.py`

**Interfaces:**
- Produces: `POST /api/papers/upload` (accepts file, parses, chunks, embeds, extracts title/queries), `POST /api/papers/related` (takes doc_id or queries, retrieves, embeds abstracts, computes cosine similarity, returns top 10 ranked papers).

- [ ] Write failing test for papers upload and related endpoints.
- [ ] Implement ranking using cosine similarity between document chunks and paper abstracts.
- [ ] Wire router into `main.py`. Run pytest. Commit `feat: add papers upload and related search endpoints`.

### Task 6: Frontend Related Paper Finder Page

**Files:**
- Create: `frontend/src/components/RelatedPapers.jsx`
- Modify: `frontend/src/App.jsx`

- [ ] Build upload dropzone and related papers results view using CLAUDE.md palette tokens (`bg-base`, `bg-surface`, `brand`, `accent`, `text-main`, `accent-soft`).
- [ ] Build build & test frontend. Commit `feat: add related paper finder UI`.

### Task 7: Verification & Report

- [ ] Run all backend unit and integration tests.
- [ ] Verify API endpoints, take Playwright screenshots at 1440 and 390 widths.
- [ ] Report each Phase 1 Done-when item as pass or fail with evidence.
