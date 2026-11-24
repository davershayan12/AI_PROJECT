import os
import json
import re
import chromadb
import httpx
from app.core.config import settings
from app.services.embeddings import embed
from app.services.llm import strip_thinking_tags

CHROMA_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../data/chroma_db"))
_client = chromadb.PersistentClient(path=CHROMA_DIR)
_user_col = _client.get_or_create_collection(name="user_docs")
_ref_col = _client.get_or_create_collection(name="reference_docs")


def retrieve_rag_context(question: str, doc_id: str | None = None, include_related: bool = True) -> tuple[str, list[dict]]:
    """Retrieve top 3-5 relevant chunks from user_docs and reference_docs."""
    q_emb = embed([question])[0]

    chunks_found = []
    sources = []

    # 1. Query user docs
    try:
        where_filter = {"doc_id": doc_id} if doc_id else None
        res = _user_col.query(
            query_embeddings=[q_emb],
            n_results=3,
            where=where_filter,
            include=["documents", "metadatas"]
        )
        docs = res.get("documents", [[]])[0]
        metas = res.get("metadatas", [[]])[0]
        for i, doc in enumerate(docs):
            title = metas[i].get("doc_id", "Uploaded Document") if metas and i < len(metas) else "Uploaded Document"
            chunks_found.append(f"[Source: {title} (User Document)]\n{doc}")
            sources.append({"title": title, "type": "user_doc"})
    except Exception:
        pass

    # 2. Query reference docs if requested
    if include_related:
        try:
            res_ref = _ref_col.query(
                query_embeddings=[q_emb],
                n_results=2,
                include=["documents", "metadatas"]
            )
            ref_docs = res_ref.get("documents", [[]])[0]
            ref_metas = res_ref.get("metadatas", [[]])[0]
            for i, doc in enumerate(ref_docs):
                meta = ref_metas[i] if ref_metas and i < len(ref_metas) else {}
                title = meta.get("title", "Related Academic Paper")
                url = meta.get("url", "")
                chunks_found.append(f"[Source: {title} (Related Paper)]\n{doc}")
                sources.append({"title": title, "url": url, "type": "related_paper"})
        except Exception:
            pass

    context_str = "\n\n---\n\n".join(chunks_found) if chunks_found else "No relevant document context found."
    return context_str, sources


def build_rag_prompt(question: str, context: str) -> str:
    """Construct strict grounding prompt for RAG Q&A."""
    return f"""You are an expert academic research assistant. Answer the user's question using ONLY the provided document context below.

Strict Rules:
1. Answer strictly from the provided context. Do not extrapolate or use outside knowledge.
2. If the answer cannot be found in the context, output EXACTLY: "Not found in the documents."
3. Cite your sources inline using the format [Source: title].

Context:
{context}

Question:
{question}

Answer:"""


def stream_chat(question: str, context: str):
    """Generator yielding streaming chunks from Ollama for SSE."""
    prompt = build_rag_prompt(question, context)
    url = f"{settings.ollama_base_url}/api/chat"

    payload = {
        "model": settings.llm_model,
        "messages": [{"role": "user", "content": prompt}],
        "stream": True,
        "think": False,
        "options": {
            "num_predict": 384,
            "num_ctx": 4096,
            "temperature": 0.2,
        }
    }

    try:
        with httpx.Client(timeout=settings.llm_timeout_seconds) as client:
            with client.stream("POST", url, json=payload) as response:
                response.raise_for_status()
                for line in response.iter_lines():
                    if line:
                        data = json.loads(line)
                        if data.get("error"):
                            raise RuntimeError(data["error"])
                        content = data.get("message", {}).get("content", "")
                        if content:
                            # Strip think tags if any leak through and restore spaces
                            # between the individual word tokens yielded by Ollama 0.40.
                            cleaned = strip_thinking_tags(content)
                            if cleaned:
                                yield cleaned if re.search(r"\s", cleaned) or re.search(r"[^\w']", cleaned) else cleaned + " "
    except Exception as e:
        yield f"[Local model error: {str(e)}]"
