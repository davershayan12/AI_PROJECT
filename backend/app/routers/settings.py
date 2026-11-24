import os
import httpx
import chromadb
from fastapi import APIRouter
from app.core.config import settings

router = APIRouter(prefix="/api/settings", tags=["settings"])

CHROMA_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../data/chroma_db"))


@router.get("")
def get_system_settings():
    """Return current system configuration and vector store status."""
    doc_count = 0
    ref_count = 0
    try:
        client = chromadb.PersistentClient(path=CHROMA_DIR)
        user_col = client.get_or_create_collection(name="user_docs")
        ref_col = client.get_or_create_collection(name="reference_docs")
        doc_count = user_col.count()
        ref_count = ref_col.count()
    except Exception:
        pass

    ollama_status = "offline"
    available_models = []
    try:
        response = httpx.get(f"{settings.ollama_base_url}/api/tags", timeout=2.0)
        response.raise_for_status()
        available_models = [model.get("name", "") for model in response.json().get("models", [])]
        ollama_status = "ready" if settings.llm_model in available_models else "model_missing"
    except Exception:
        pass

    return {
        "llm_model": settings.llm_model,
        "ollama_base_url": settings.ollama_base_url,
        "ollama_status": ollama_status,
        "available_models": available_models,
        "embedding_model": "all-MiniLM-L6-v2",
        "vector_db_path": CHROMA_DIR,
        "user_docs_count": doc_count,
        "reference_docs_count": ref_count,
        "mode": "100% Local CPU (Laptop Friendly)"
    }
