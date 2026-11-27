import os
from contextlib import asynccontextmanager
from pathlib import Path

# Keep Hugging Face downloads and locks in this workspace instead of a potentially
# read-only Windows profile cache. `data/*` is excluded from git.
PROJECT_ROOT = Path(__file__).resolve().parents[2]
os.environ.setdefault("HF_HOME", str(PROJECT_ROOT / "data" / "huggingface"))
os.environ.setdefault("HF_HUB_CACHE", str(PROJECT_ROOT / "data" / "huggingface" / "hub"))

from fastapi import FastAPI
from app.routers.papers import router as papers_router
from app.routers.plagiarism import router as plagiarism_router
from app.routers.chat import router as chat_router
from app.routers.settings import router as settings_router
from app.routers.improve import router as improve_router
from app.routers.improve import initialize_jobs


@asynccontextmanager
async def lifespan(_app):
    initialize_jobs()
    yield


app = FastAPI(title="ResearchRadar API", lifespan=lifespan)

app.include_router(papers_router)
app.include_router(plagiarism_router)
app.include_router(chat_router)
app.include_router(settings_router)
app.include_router(improve_router)


@app.get("/health")
def health_check():
    """Return health status of the API."""
    return {"status": "ok"}
