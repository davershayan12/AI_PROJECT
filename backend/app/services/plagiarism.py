import os
import chromadb
import numpy as np
from datasketch import MinHash
from rapidfuzz import fuzz

from app.services.retriever import fetch_papers
from app.services.parser import chunk_text
from app.services.embeddings import embed

CHROMA_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../data/chroma_db"))
_client = chromadb.PersistentClient(path=CHROMA_DIR)
_ref_collection = _client.get_or_create_collection(name="reference_docs")


def compute_ai_signal(text: str) -> dict:
    """Compute an indicative AI-written signal with a clear academic disclaimer."""
    words = text.split()
    if not words:
        return {"score": 0.0, "label": "Low", "disclaimer": "AI-text detection is probabilistic and unreliable. Treat as an indicative hint only, not proof."}

    # Simple heuristic based on sentence length consistency and vocabulary variety
    sentences = [s.strip() for s in text.split('.') if s.strip()]
    if sentences:
        lengths = [len(s.split()) for s in sentences]
        avg_len = sum(lengths) / len(sentences)
        variance = sum((l - avg_len) ** 2 for l in lengths) / len(sentences)
        # Lower variance in sentence length often correlates with generated text
        ai_score = max(0.0, min(1.0, 1.0 - (variance / 100.0)))
    else:
        ai_score = 0.3

    label = "Low"
    if ai_score > 0.7:
        label = "High"
    elif ai_score > 0.4:
        label = "Moderate"

    return {
        "score": round(float(ai_score), 2),
        "label": label,
        "disclaimer": "⚠️ Indicative signal only. AI-text detection is probabilistic and must not be treated as proof of academic misconduct."
    }


def build_reference_corpus(queries: list[str]) -> list[dict]:
    """Fetch related papers and store their abstracts/texts in reference_docs collection."""
    papers = fetch_papers(queries)
    if not papers:
        return []

    ref_chunks = []
    ref_embeddings = []
    ref_metadatas = []
    ref_ids = []

    for i, paper in enumerate(papers):
        abstract = paper.get("abstract", "")
        if not abstract:
            continue
        chunks = chunk_text(abstract, chunk_size=100, overlap=20)
        if not chunks:
            chunks = [abstract]

        embeddings = embed(chunks)
        for j, chunk in enumerate(chunks):
            ref_chunks.append(chunk)
            ref_embeddings.append(embeddings[j])
            ref_metadatas.append({
                "title": paper.get("title", "Unknown"),
                "url": paper.get("url", ""),
                "source": paper.get("source", "arXiv")
            })
            ref_ids.append(f"ref_{i}_{j}")

    if ref_chunks:
        try:
            # Upsert into reference_docs
            _ref_collection.upsert(
                ids=ref_ids,
                documents=ref_chunks,
                embeddings=ref_embeddings,
                metadatas=ref_metadatas
            )
        except Exception:
            pass

    return papers


def _get_shingles(text: str, n: int = 5) -> set:
    words = text.lower().split()
    shingles = set()
    for i in range(len(words) - n + 1):
        shingle = " ".join(words[i:i + n])
        shingles.add(shingle)
    return shingles


def check_plagiarism(doc_id: str, document_text: str, queries: list[str]) -> dict:
    """Check document against reference corpus for exact and paraphrase matches."""
    # 1. Build or update reference corpus from fetched papers
    papers = build_reference_corpus(queries)

    doc_chunks = chunk_text(document_text, chunk_size=150, overlap=30)
    if not doc_chunks:
        doc_chunks = [document_text]

    doc_embeddings = embed(doc_chunks)

    flagged_chunks = []
    total_similarity_sum = 0.0

    # Get all reference documents from ChromaDB
    try:
        ref_data = _ref_collection.get(include=["documents", "metadatas", "embeddings"])
        ref_docs = ref_data.get("documents", [])
        ref_metas = ref_data.get("metadatas", [])
        ref_embs = ref_data.get("embeddings", [])
    except Exception:
        ref_docs, ref_metas, ref_embs = [], [], []

    sources_map = {}

    for i, chunk in enumerate(doc_chunks):
        chunk_emb = np.array(doc_embeddings[i])
        chunk_norm = np.linalg.norm(chunk_emb)
        chunk_shingles = _get_shingles(chunk, n=5)

        best_match_score = 0.0
        best_match_type = "original"
        best_source = None

        for j, ref_doc in enumerate(ref_docs):
            meta = ref_metas[j] if j < len(ref_metas) else {}
            title = meta.get("title", "Unknown Source")
            url = meta.get("url", "")

            # Check exact copy via RapidFuzz ratio or shingle overlap
            fuzz_score = fuzz.partial_ratio(chunk.lower(), ref_doc.lower()) / 100.0

            # Check embedding similarity (paraphrase)
            emb_sim = 0.0
            if j < len(ref_embs) and chunk_norm > 0:
                ref_emb = np.array(ref_embs[j])
                ref_norm = np.linalg.norm(ref_emb)
                if ref_norm > 0:
                    emb_sim = float(np.dot(chunk_emb, ref_emb) / (chunk_norm * ref_norm))

            match_score = max(fuzz_score, emb_sim)

            if match_score > best_match_score:
                best_match_score = match_score
                if fuzz_score > 0.85:
                    best_match_type = "exact"
                elif emb_sim > 0.80:
                    best_match_type = "paraphrase"
                else:
                    best_match_type = "similar"

                best_source = {
                    "title": title,
                    "url": url,
                    "score": round(match_score, 2),
                    "type": best_match_type
                }

        total_similarity_sum += best_match_score

        if best_match_score > 0.70 and best_source:
            flagged_chunks.append({
                "chunk_index": i,
                "text": chunk,
                "match_type": best_source["type"],
                "score": best_source["score"],
                "source": best_source
            })
            sources_map[best_source["title"]] = best_source

    overall_similarity = (total_similarity_sum / len(doc_chunks)) * 100 if doc_chunks else 0.0
    overall_similarity = min(100.0, max(0.0, overall_similarity))

    ai_signal = compute_ai_signal(document_text)

    return {
        "overall_similarity": round(overall_similarity, 1),
        "flagged_chunks": flagged_chunks,
        "sources": list(sources_map.values()),
        "ai_indicator": ai_signal,
        "total_chunks_checked": len(doc_chunks)
    }
