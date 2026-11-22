# Phase 4 — Polish & Showcase Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Polish the unified UI with a Settings tab/modal, robust error handling and loading/empty states across all 3 features, comprehensive README documentation with architecture & setup instructions, and final verification.

**Architecture:**
- `backend/app/routers/settings.py` (or endpoints): system status, model configuration, and stats.
- Frontend: Settings view (`SettingsView.jsx`), polished empty/loading states across Related Papers, Plagiarism Checker, and Chat.
- Documentation: Complete `README.md` with architecture diagram, local setup guide, and known CPU limitations.

**Tech Stack:** FastAPI, React, Tailwind, markdown documentation.

**Spec:** `RESEARCHRADAR_GUIDE.md` Phase 4.

## Global Constraints

- Open source only. No paid APIs.
- Laptop friendly, CPU-only.
- All 3 tabs fully functional and polished.
- Commit after each working step.

## Review Focus

- Clear instructions in README for fresh setup.
- Error states when Ollama or backend is offline.
- Responsive design at 1440 and 390 widths.

---

### Task 1: Settings API Endpoint & Frontend View

**Files:**
- Create: `backend/app/routers/settings.py`, `frontend/src/components/SettingsView.jsx`
- Modify: `backend/app/main.py`, `frontend/src/App.jsx`

- [ ] Implement settings endpoint returning model name, Ollama URL, and vector DB stats.
- [ ] Implement `SettingsView.jsx` frontend component and wire into navigation tabs.
- [ ] Commit `feat: add settings view and system status endpoint`.

### Task 2: Polish Empty & Loading States across UI

**Files:**
- Modify: `frontend/src/components/RelatedPapers.jsx`, `frontend/src/components/PlagiarismChecker.jsx`, `frontend/src/components/ChatPapers.jsx`

- [ ] Ensure all tabs have clean loading spinners, friendly empty states, and error handling.
- [ ] Build & test frontend. Commit `polish: refine loading and empty states across all UI components`.

### Task 3: Comprehensive README & Architecture Documentation

**Files:**
- Modify: `README.md`

- [ ] Write complete README with architecture breakdown, setup instructions, benchmark numbers, and known CPU limitations.
- [ ] Commit `docs: finalize comprehensive README and architecture guide`.

### Task 4: Final Verification & Report

- [ ] Run full pytest suite (all backend unit tests).
- [ ] Verify build and report each Phase 4 Done-when item as pass or fail with evidence.
