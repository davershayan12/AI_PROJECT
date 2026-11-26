"""Asynchronous document-improvement jobs with pollable live progress."""
from __future__ import annotations

import threading
import time
import uuid
from io import BytesIO

from fastapi import APIRouter, BackgroundTasks, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.services.improve import analyze_document

router = APIRouter(prefix="/api/improve", tags=["improve"])
_jobs: dict[str, dict] = {}
_jobs_lock = threading.Lock()
_MAX_JOBS = 64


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
    for paragraph in req.text.splitlines():
        document.add_paragraph(paragraph)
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
    except Exception as error:
        with _jobs_lock:
            if job_id in _jobs:
                _jobs[job_id].update({"status": "failed", "stage": "error", "message": str(error)[:300], "updated_at": time.time()})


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
        _jobs[job_id] = {"id": job_id, "filename": req.filename, "status": "queued", "stage": "queued", "message": "Queued for Qwen", "progress": 0, "events": [{"stage": "queued", "message": "Queued for Qwen", "progress": 0, "time": now}], "rewrites": [], "created_at": now, "updated_at": now, "result": None}
    background_tasks.add_task(_run_job, job_id, req.text)
    return {"job_id": job_id, "status": "queued", "progress": 0, "message": "Queued for Qwen"}


@router.get("/{job_id}")
def get_improvement(job_id: str):
    with _jobs_lock:
        job = _jobs.get(job_id)
        if job is None:
            raise HTTPException(status_code=404, detail="Improvement job was not found or has expired.")
        return dict(job)
