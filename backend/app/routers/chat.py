import json
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from app.services.rag import retrieve_rag_context, stream_chat

router = APIRouter(prefix="/api/chat", tags=["chat"])


class ChatRequest(BaseModel):
    question: str
    doc_id: str | None = None
    include_related: bool = True


@router.post("")
async def chat_with_papers(req: ChatRequest):
    """Chat endpoint returning streaming Server-Sent Events (SSE) grounded in retrieved chunks."""
    if not req.question or not req.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty")

    context, sources = retrieve_rag_context(req.question, req.doc_id, req.include_related)

    async def event_generator():
        # First send sources metadata event
        yield f"data: {json.dumps({'sources': sources})}\n\n"

        # Stream LLM response chunks
        for chunk in stream_chat(req.question, context):
            # Escape newlines for SSE data format
            safe_chunk = chunk.replace("\n", "\\n")
            yield f"data: {json.dumps({'token': safe_chunk})}\n\n"

        # Send completion signal
        yield "data: [DONE]\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")
