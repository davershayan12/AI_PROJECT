from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.services.plagiarism import check_plagiarism

router = APIRouter(prefix="/api/plagiarism", tags=["plagiarism"])


class PlagiarismRequest(BaseModel):
    doc_id: str | None = "doc-default"
    text: str
    queries: list[str]


@router.post("/check")
async def check_document_plagiarism(req: PlagiarismRequest):
    """Check document text against reference corpus for plagiarism and compute AI signal."""
    if not req.text or len(req.text.strip()) < 10:
        raise HTTPException(status_code=400, detail="Document text is too short or empty")

    try:
        report = check_plagiarism(req.doc_id, req.text, req.queries)
        return report
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Plagiarism check failed: {str(e)}")
