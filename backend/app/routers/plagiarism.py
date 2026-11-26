from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.services.plagiarism import check_plagiarism
from app.services.vectorstore import get_user_doc_text
from app.services.extractor import extract_topic_and_queries

router = APIRouter(prefix="/api/plagiarism", tags=["plagiarism"])


class PlagiarismRequest(BaseModel):
    doc_id: str | None = None
    text: str | None = None
    queries: list[str] | None = None
    model_name: str | None = "desklib-academic"


@router.post("/check")
async def check_document_plagiarism(req: PlagiarismRequest):
    """Check document text against reference corpus for plagiarism and compute AI signal. Accepts doc_id or text, auto-fetches reference papers if queries omitted."""
    doc_text = req.text
    if not doc_text and req.doc_id:
        doc_text = get_user_doc_text(req.doc_id)

    if not doc_text or len(doc_text.strip()) < 10:
        raise HTTPException(status_code=400, detail="Document text is too short or empty, or doc_id not found")

    queries = req.queries
    if not queries or len(queries) == 0:
        extraction = extract_topic_and_queries(doc_text[:3000])
        queries = extraction.get("queries", ["academic research", "machine learning"])

    try:
        report = check_plagiarism(req.doc_id or "doc-default", doc_text, queries, model_name=req.model_name or "desklib-academic")
        return report
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Plagiarism check failed: {str(e)}")
