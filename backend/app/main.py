from fastapi import FastAPI
from app.routers.papers import router as papers_router
from app.routers.plagiarism import router as plagiarism_router

app = FastAPI(title="ResearchRadar API")

app.include_router(papers_router)
app.include_router(plagiarism_router)


@app.get("/health")
def health_check():
    """Return health status of the API."""
    return {"status": "ok"}
