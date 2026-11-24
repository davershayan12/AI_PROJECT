import os
import uuid
import tempfile
from fastapi import APIRouter, UploadFile, File, HTTPException
from pydantic import BaseModel
import numpy as np

from app.services.parser import extract_text, chunk_text
from app.services.embeddings import embed
from app.services.vectorstore import store_user_docs, get_user_doc_centroid
from app.services.extractor import extract_topic_and_queries
from app.services.retriever import fetch_papers

router = APIRouter(prefix="/api/papers", tags=["papers"])


class RelatedRequest(BaseModel):
    doc_id: str | None = None
    queries: list[str]


@router.post("/upload")
async def upload_document(file: UploadFile = File(...)):
    """Upload PDF/DOCX/TXT, extract text, chunk, embed, store in ChromaDB, and extract search queries."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file uploaded")

    doc_id = str(uuid.uuid4())
    suffix = os.path.splitext(file.filename)[1]

    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            content = await file.read()
            tmp.write(content)
            tmp_path = tmp.name

        try:
            text = extract_text(tmp_path, file.filename)
        finally:
            if os.path.exists(tmp_path):
                os.unlink(tmp_path)

        if not text or len(text.strip()) < 10:
            raise HTTPException(status_code=400, detail="Could not extract meaningful text from file.")

        chunks = chunk_text(text, chunk_size=300, overlap=50)
        if not chunks:
            raise HTTPException(status_code=400, detail="Document produced zero chunks.")

        embeddings = embed(chunks)
        store_user_docs(doc_id, chunks, embeddings)

        extraction = extract_topic_and_queries(text[:3000])

        return {
            "doc_id": doc_id,
            "filename": file.filename,
            "title": extraction["title"],
            "queries": extraction["queries"],
            "chunk_count": len(chunks),
            "text": text
        }
    except HTTPException as he:
        raise he
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to process document: {str(e)}")


@router.post("/related")
async def get_related_papers(req: RelatedRequest):
    """Fetch related papers for given queries, rank by cosine similarity against document centroid, return top 10."""
    if not req.queries:
        raise HTTPException(status_code=400, detail="No search queries provided")

    papers = fetch_papers(req.queries)
    if not papers:
        return {"papers": []}

    # Get document centroid vector if doc_id provided
    doc_centroid = []
    if req.doc_id:
        doc_centroid = get_user_doc_centroid(req.doc_id)

    # If no doc centroid, embed the queries as pseudo-centroid
    if not doc_centroid:
        query_text = " ".join(req.queries)
        doc_centroid = embed([query_text])[0]

    # Embed paper abstracts
    abstracts = [p["abstract"] for p in papers]
    abstract_embeddings = embed(abstracts)

    # Compute cosine similarity
    ranked_papers = []
    doc_arr = np.array(doc_centroid)
    doc_norm = np.linalg.norm(doc_arr)

    for i, paper in enumerate(papers):
        abs_arr = np.array(abstract_embeddings[i])
        abs_norm = np.linalg.norm(abs_arr)

        if doc_norm > 0 and abs_norm > 0:
            similarity = float(np.dot(doc_arr, abs_arr) / (doc_norm * abs_norm))
        else:
            similarity = 0.0

        # Clamp similarity between 0 and 1
        similarity = max(0.0, min(1.0, similarity))

        paper_item = dict(paper)
        paper_item["similarity_score"] = round(similarity, 3)
        ranked_papers.append(paper_item)

    # Sort by similarity descending, take top 10
    ranked_papers.sort(key=lambda x: x["similarity_score"], reverse=True)
    top_papers = ranked_papers[:10]

    return {"papers": top_papers}
