# AI detector model switcher Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a model switcher on the plagiarism page with four choices (Fast check, e5-small, desklib academic, desklib general) and honest warnings, and fix the Fast check formula so normal human academic writing is not falsely flagged as AI.

**Architecture:** 
- Backend: Update `compute_ai_signal` in `backend/app/services/plagiarism.py` to fix the false-positive formula, and add support for model selection in `PlagiarismRequest`. Add a model runner supporting local transformers download/caching (`transformers`, `torch`) for the three model options.
- Frontend: Add a model switcher dropdown in `frontend/src/components/PlagiarismChecker.jsx` styled like the claude.ai model picker, carrying warnings for each model and persisting the choice in `localStorage`.

**Tech Stack:** Python 3.11, FastAPI, transformers, torch, React, Tailwind CSS, Lucide icons.

**Spec:** `docs/superpowers/specs/2026-11-24-ai-detector-model-switcher-design.md`

## Global Constraints
- Free and open source only. `transformers` is Apache-2.0; models are open weights.
- Runs on CPU-only laptop (Lenovo V15 G4, 16 GB RAM).
- AI score must always be shown as an indicative signal, never as proof.
- Never commit model weights, data/, or uploads.

## Review Focus
1. **Model download failure/offline:** If huggingface is unreachable when selecting a transformer model for the first time, catch the error gracefully, report it clearly in the UI, and fall back or prompt the user.
2. **CPU timeout during large document classification:** Long checks must run without freezing the UI; the backend endpoint should remain responsive or use background states, and the frontend shows progress.
3. **Short text handling (< 5 words):** Must return 0.0 with proper disclaimer without crashing the transformer pipeline.
4. **Incorrect formula regression:** The old Fast check added +0.35 to every text; the fixed formula must correctly give low scores to standard human writing samples.
5. **localStorage persistence fallback:** If browser storage throws or is blocked, the switcher defaults safely to Fast check without breaking the page.

---

### Task 1: Fix Fast Check AI Signal Formula & Add Model Selection Backend

**Files:**
- Modify: `backend/app/services/plagiarism.py`
- Modify: `backend/app/routers/plagiarism.py`
- Test: `backend/tests/test_plagiarism.py`

**Interfaces:**
- Consumes: Request model name (`fast`, `e5-small`, `desklib-academic`, `desklib-general`).
- Produces: `ai_indicator` dict with corrected score, label, disclaimer, and the model name used.

- [ ] **Step 1: Write failing test for corrected Fast check and model selection**

```python
def test_compute_ai_signal_human_text():
    from app.services.plagiarism import compute_ai_signal
    human = "We ran the experiment twice because the first batch of sensors kept dropping readings. The second run was cleaner and showed temperature climbing faster than expected."
    res = compute_ai_signal(human, model_name="fast")
    assert res["score"] < 0.40
    assert res["label"] == "Low"

def test_plagiarism_request_with_model():
    from fastapi.testclient import TestClient
    from app.main import app
    client = TestClient(app)
    response = client.post("/api/plagiarism/check", json={
        "text": "Short test passage for AI detection.",
        "model_name": "fast",
        "queries": ["test"]
    })
    assert response.status_code == 200
    data = response.json()
    assert "ai_indicator" in data
    assert data["ai_indicator"]["model_used"] == "fast"
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest backend/tests/test_plagiarism.py -v`
Expected: FAIL (formula still adds +0.35 floor, model_name not accepted)

- [ ] **Step 3: Implement formula fix and model runner in `backend/app/services/plagiarism.py` and `backend/app/routers/plagiarism.py`**

Update `compute_ai_signal(text: str, model_name: str = "fast") -> dict` to remove the flat +0.35 floor and calibrate sentence uniformity/markers so human writing scores Low. Implement transformer loading with caching for `e5-small` (`MayZhou/e5-small-lora-ai-generated-detector`), `desklib-academic` (`desklib/ai-text-detector-academic-v1.01`), and `desklib-general` (`desklib/ai-text-detector-v1.01`). Update `PlagiarismRequest` pydantic model to accept `model_name`.

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest backend/tests/test_plagiarism.py -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add backend/app/services/plagiarism.py backend/app/routers/plagiarism.py backend/tests/test_plagiarism.py
git commit -m "feat: fix AI detector false positive formula and add backend model selection"
```

---

### Task 2: Build Frontend Model Switcher & Integration in PlagiarismChecker

**Files:**
- Modify: `frontend/src/components/PlagiarismChecker.jsx`
- Test: Manual browser verification via Vite dev server

**Interfaces:**
- Consumes: Selected model from dropdown menu, passed in POST request to `/api/plagiarism/check`.
- Produces: Rendered model picker with speed tags and warnings, plus active model name in result card.

- [ ] **Step 1: Add model switcher state and dropdown UI in `frontend/src/components/PlagiarismChecker.jsx`**

Add state for `selectedModel` (persisted in `localStorage` under `researchradar_ai_model`, defaulting to `fast`), dropdown open/close toggle, descriptive warning cards per model, and pass `model_name` in the payload to `/api/plagiarism/check`.

- [ ] **Step 2: Verify frontend compilation and run app**

Run: `cd frontend && npm run build`
Expected: Successful build with no JSX/Tailwind errors.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/PlagiarismChecker.jsx
git commit -m "feat: add claude-style AI detector model switcher and warnings to Plagiarism page"
```
