from fastapi import FastAPI
from app.routers.papers import router as papers_router
from app.routers.plagiarism import router as plagiarism_router
from app.routers.chat import router as chat_router
from app.routers.settings import router as settings_router

app = FastAPI(title="ResearchRadar API")

app.include_router(papers_router)
app.include_router(plagiarism_router)
app.include_router(chat_router)
app.include_router(settings_router)


@app.get("/health")
def health_check():
    """Return health status of the API."""
    return {"status": "ok"}
