from fastapi import FastAPI

app = FastAPI(title="ResearchRadar API")


@app.get("/health")
def health_check():
    """Return health status of the API."""
    return {"status": "ok"}
