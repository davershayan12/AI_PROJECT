"""Asynchronous document-improvement jobs with pollable live progress."""
from __future__ import annotations

import threading
import time
import uuid
import re
import json
import os
from io import BytesIO
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.services.improve import analyze_document

router = APIRouter(prefix="/api/improve", tags=["improve"])
_jobs: dict[str, dict] = {}
_jobs_lock = threading.Lock()
_MAX_JOBS = 64
_JOB_DIR = Path(__file__).resolve().parents[3] / "data" / "improve_jobs"
_PERSIST_INTERVAL_SECONDS = 1.5
_last_persisted: dict[str, float] = {}


def _persist_job(job_id: str, *, force: bool = False) -> None:
    job = _jobs.get(job_id)
    if job is None:
        return
    now = time.monotonic()
    if not force and now - _last_persisted.get(job_id, 0) < _PERSIST_INTERVAL_SECONDS:
        return
    try:
        _JOB_DIR.mkdir(parents=True, exist_ok=True)
        target = _JOB_DIR / f"{job_id}.json"
        temporary = target.with_suffix(".tmp")
        temporary.write_text(json.dumps(job, ensure_ascii=False), encoding="utf-8")
        os.replace(temporary, target)
        _last_persisted[job_id] = now
    except OSError:
        # Keep the in-memory job usable if local persistence is unavailable.
        pass


def initialize_jobs() -> None:
    """Restore saved results and resume any job interrupted by a backend reload."""
    try:
        files = list(_JOB_DIR.glob("*.json"))
    except OSError:
        return
    resumable: list[tuple[str, str]] = []
    now = time.time()
    with _jobs_lock:
        for path in files:
            try:
                job = json.loads(path.read_text(encoding="utf-8"))
                if not isinstance(job, dict) or not job.get("id"):
                    continue
                if now - float(job.get("updated_at", now)) > 7 * 24 * 60 * 60:
                    path.unlink(missing_ok=True)
                    continue
                job_id = str(job["id"])
                if job.get("status") in {"queued", "running"}:
                    source_text = job.get("source_text", "")
                    if source_text:
                        job.update({"status": "queued", "stage": "queued", "message": "Resuming after backend restart"})
                        job.setdefault("events", []).append({"stage": "queued", "message": "Resuming after backend restart", "progress": job.get("progress", 0), "time": now})
                        resumable.append((job_id, source_text))
                    else:
                        job.update({"status": "failed", "stage": "error", "message": "The backend restarted before this job could be saved. Start Improve again."})
                _jobs[job_id] = job
                _persist_job(job_id, force=True)
            except (OSError, ValueError, TypeError):
                continue
    for job_id, source_text in resumable:
        threading.Thread(target=_run_job, args=(job_id, source_text), daemon=True).start()


class ImproveRequest(BaseModel):
    text: str = Field(min_length=30, max_length=500_000)
    filename: str | None = None


class ExportRequest(BaseModel):
    text: str = Field(min_length=1, max_length=500_000)
    filename: str = Field(default="improved-paper", max_length=180)


@router.post("/export-docx")
def export_docx(req: ExportRequest):
    """Create a DOCX from the separate Qwen-edited draft."""
    from docx import Document

    document = Document()
    for paragraph in re.split(r"\n\s*\n", req.text.strip()):
        if paragraph.strip():
            document.add_paragraph(paragraph.strip())
    output = BytesIO()
    document.save(output)
    output.seek(0)
    safe_name = "".join(char for char in req.filename if char.isalnum() or char in "-_. ").strip() or "improved-paper"
    if not safe_name.lower().endswith(".docx"):
        safe_name += ".docx"
    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f'attachment; filename="{safe_name}"'},
    )


def _update_job(job_id: str, stage: str, message: str, progress: int) -> None:
    with _jobs_lock:
        job = _jobs.get(job_id)
        if job is None:
            return
        job.update({"status": "running", "stage": stage, "message": message, "progress": progress, "updated_at": time.time()})
        job["events"].append({"stage": stage, "message": message, "progress": progress, "time": time.time()})
        job["events"] = job["events"][-40:]
        _persist_job(job_id)


def _publish_rewrite(job_id: str, rewrite: dict) -> None:
    with _jobs_lock:
        job = _jobs.get(job_id)
        if job is None:
            return
        rewrites = job.setdefault("rewrites", [])
        existing = next((index for index, item in enumerate(rewrites) if item["id"] == rewrite["id"]), None)
        if existing is None:
            rewrites.append(rewrite)
        else:
            rewrites[existing] = rewrite
        job["updated_at"] = time.time()
        _persist_job(job_id)


def _run_job(job_id: str, text: str) -> None:
    try:
        report = analyze_document(
            text,
            progress=lambda stage, message, value: _update_job(job_id, stage, message, value),
            on_rewrite=lambda rewrite: _publish_rewrite(job_id, rewrite),
        )
        with _jobs_lock:
            if job_id in _jobs:
                _jobs[job_id].update({"status": "completed", "progress": 100, "stage": "complete", "message": "Qwen edits complete", "result": report, "updated_at": time.time()})
                _persist_job(job_id, force=True)
    except Exception as error:
        with _jobs_lock:
            if job_id in _jobs:
                _jobs[job_id].update({"status": "failed", "stage": "error", "message": str(error)[:300], "updated_at": time.time()})
                _persist_job(job_id, force=True)


@router.post("")
def start_improvement(req: ImproveRequest, background_tasks: BackgroundTasks):
    if len(req.text.strip()) < 30:
        raise HTTPException(status_code=400, detail="Please provide at least 30 characters of paper text.")
    job_id = str(uuid.uuid4())
    now = time.time()
    with _jobs_lock:
        finished = [key for key, value in _jobs.items() if value["status"] in ("completed", "failed")]
        for key in finished[:-(_MAX_JOBS // 2)]:
            _jobs.pop(key, None)
        _jobs[job_id] = {"id": job_id, "filename": req.filename, "status": "queued", "stage": "queued", "message": "Queued for Qwen", "progress": 0, "events": [{"stage": "queued", "message": "Queued for Qwen", "progress": 0, "time": now}], "rewrites": [], "created_at": now, "updated_at": now, "result": None, "source_text": req.text}
        _persist_job(job_id, force=True)
    background_tasks.add_task(_run_job, job_id, req.text)
    return {"job_id": job_id, "status": "queued", "progress": 0, "message": "Queued for Qwen"}


@router.get("/{job_id}")
def get_improvement(job_id: str):
    with _jobs_lock:
        job = _jobs.get(job_id)
        if job is None:
            raise HTTPException(status_code=404, detail="Improvement job was not found or has expired.")
        # The submitted paper is persisted locally for recovery but is not
        # repeated in progress responses after the POST has already received it.
        return {key: value for key, value in job.items() if key != "source_text"}
