from fastapi import FastAPI
from app.routers.papers import router as papers_router

app = FastAPI(title="ResearchRadar API")

app.include_router(papers_router)


@app.get("/health")
def health_check():
    """Return health status of the API."""
    return {"status": "ok"}
