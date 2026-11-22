import os
import chromadb
import numpy as np

CHROMA_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../data/chroma_db"))

_client = chromadb.PersistentClient(path=CHROMA_DIR)
_collection = _client.get_or_create_collection(name="user_docs")


def store_user_docs(doc_id: str, chunks: list[str], embeddings: list[list[float]]):
    """Store chunks and their embeddings in ChromaDB under user_docs collection."""
    if not chunks or not embeddings:
        return

    ids = [f"{doc_id}_chunk_{i}" for i in range(len(chunks))]
    metadatas = [{"doc_id": doc_id, "chunk_index": i} for i in range(len(chunks))]

    _collection.add(
        ids=ids,
        documents=chunks,
        embeddings=embeddings,
        metadatas=metadatas
    )


def get_user_doc_centroid(doc_id: str) -> list[float]:
    """Compute the mean embedding centroid for a given document's chunks."""
    results = _collection.get(
        where={"doc_id": doc_id},
        include=["embeddings"]
    )
    embeddings = results.get("embeddings", [])
    if embeddings is None or len(embeddings) == 0:
        return []

    arr = np.array(embeddings)
    if arr.size == 0:
        return []

    centroid = np.mean(arr, axis=0)
    return centroid.tolist()


def get_user_doc_text(doc_id: str) -> str:
    """Retrieve full document text by concatenating its stored chunks."""
    try:
        results = _collection.get(
            where={"doc_id": doc_id},
            include=["documents"]
        )
        docs = results.get("documents", [])
        if not docs:
            return ""
        return " ".join(docs)
    except Exception:
        return ""
