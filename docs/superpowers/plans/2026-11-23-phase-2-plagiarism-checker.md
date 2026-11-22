# Phase 2 — Plagiarism / Similarity Checker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upload a document, build a reference corpus from related papers, perform exact/near-copy detection (MinHash + rapidfuzz), paraphrase detection (embedding similarity per chunk), compute an indicative AI-written-text signal with disclaimer, and display a similarity report in the UI.

**Architecture:**
- `backend/app/services/plagiarism.py`:
  - Reference corpus builder: fetches papers using Phase 1 retriever, chunks & embeds into `reference_docs` ChromaDB collection.
  - Exact copy detection: 5-gram shingling + MinHash (`datasketch`) + `rapidfuzz` verification.
  - Paraphrase detection: chunk-by-chunk embedding cosine similarity against reference corpus (threshold 0.85).
  - AI text signal: heuristic/perplexity-based indicator with clear UI disclaimer.
- `backend/app/routers/plagiarism.py`: Endpoint `POST /api/plagiarism/check`.
- Frontend: Report page showing overall similarity %, flagged chunks with matched source & type (Exact vs Paraphrase), AI indicator, and sidebar sources.

**Tech Stack:** Python 3.12, FastAPI, datasketch, rapidfuzz, sentence-transformers, ChromaDB, React, Tailwind.

**Spec:** `RESEARCHRADAR_GUIDE.md` Phase 2.

## Global Constraints

- Open source only. No paid APIs.
- Laptop friendly, CPU-only.
- Plagiarism checking must run efficiently without freezing.
- AI-text signal must be clearly presented as indicative only, with disclaimer.
- Commit after each working step.

## Review Focus

- Empty reference corpus handling when no papers can be fetched.
- Threshold tuning for paraphrase vs exact match.
- UI responsiveness during similarity checks.

---

### Task 1: Plagiarism Service & Reference Corpus Builder

**Files:**
- Create: `backend/app/services/plagiarism.py`, `backend/tests/test_plagiarism.py`

**Interfaces:**
- Produces: `check_plagiarism(doc_id: str, document_text: str, queries: list[str]) -> dict`.

- [ ] Write failing test for exact copy, paraphrase, and original text detection.
- [ ] Implement `plagiarism.py` (reference corpus ingestion, MinHash shingling, rapidfuzz, embedding similarity).
- [ ] Run pytest. Commit `feat: add plagiarism and similarity checker service`.

### Task 2: Plagiarism API Router

**Files:**
- Create: `backend/app/routers/plagiarism.py`
- Modify: `backend/app/main.py`, `backend/tests/test_papers.py` (or add `test_plagiarism_router.py`)

**Interfaces:**
- Produces: `POST /api/plagiarism/check`.

- [ ] Write failing test for plagiarism router endpoint.
- [ ] Implement router and register in `main.py`. Run pytest. Commit `feat: add plagiarism check router endpoint`.

### Task 3: Frontend Plagiarism Report Page

**Files:**
- Create: `frontend/src/components/PlagiarismChecker.jsx`
- Modify: `frontend/src/App.jsx`

- [ ] Build plagiarism check tab/view with upload box, overall score ring, flagged passages highlight, source sidebar, and AI-text indicator disclaimer.
- [ ] Build & test frontend. Commit `feat: add plagiarism report frontend UI`.

### Task 4: Verification & Report

- [ ] Run all backend unit tests.
- [ ] Verify API endpoints, take Playwright screenshots at 1440 and 390 widths.
- [ ] Report each Phase 2 Done-when item as pass or fail with evidence.
