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

_model_cache = {}

def get_detector_pipeline(model_name: str):
    """Load or retrieve cached HuggingFace text-classification pipeline for AI detection."""
    if model_name in _model_cache:
        return _model_cache[model_name]

    repo_map = {
        "e5-small": "MayZhou/e5-small-lora-ai-generated-detector",
        "desklib-academic": "desklib/ai-text-detector-academic-v1.01",
        "desklib-general": "desklib/ai-text-detector-v1.01"
    }
    repo_id = repo_map.get(model_name)
    if not repo_id:
        return None

    try:
        from transformers import pipeline
        pipe = pipeline("text-classification", model=repo_id, device=-1)
        _model_cache[model_name] = pipe
        return pipe
    except Exception as e:
        print(f"Warning: Failed to load transformer model {repo_id}: {e}")
        return None


def compute_ai_signal(text: str, model_name: str = "fast") -> dict:
    """Compute an indicative AI-written probability signal for academic text using Fast heuristic or HuggingFace models."""
    words = text.split()
    if not words or len(words) < 5:
        return {
            "score": 0.0,
            "label": "Low",
            "disclaimer": "AI-text detection is probabilistic and unreliable. Treat as an indicative hint only, not proof.",
            "model_used": model_name
        }

    ai_score = 0.15

    if model_name != "fast":
        pipe = get_detector_pipeline(model_name)
        if pipe:
            try:
                truncated = text[:2000]
                result = pipe(truncated)
                if isinstance(result, list) and len(result) > 0:
                    item = result[0]
                    label_str = str(item.get("label", "")).lower()
                    score_val = float(item.get("score", 0.5))
                    if "ai" in label_str or "fake" in label_str or "generated" in label_str or label_str == "label_1":
                        ai_score = score_val
                    else:
                        ai_score = 1.0 - score_val
            except Exception as e:
                print(f"Transformer inference error for {model_name}: {e}, falling back to fast heuristic.")

    if model_name == "fast" or ai_score == 0.15:
        text_lower = text.lower()
        llm_markers = [
            "furthermore", "moreover", "in conclusion", "it is important to note",
            "delve", "tapestry", "crucial role", "testament to", "realm", "landscape",
            "in summary", "as a result", "not only that", "highlighting the importance",
            "beacon of", "multifaceted", "paramount", "pivotal", "seamlessly",
            "robust", "comprehensive", "paradigm", "synergy", "notably", "subsequently",
            "consequently", "in recent years", "sheds light on", "plays a vital role",
            "at the forefront", "navigating the complexities", "testament to the fact"
        ]
        marker_hits = sum(1 for m in llm_markers if m in text_lower)

        sentences = [s.strip() for s in text.split('.') if s.strip()]
        if sentences:
            lengths = [len(s.split()) for s in sentences]
            avg_len = sum(lengths) / len(sentences)
            variance = sum((l - avg_len) ** 2 for l in lengths) / len(sentences)
            uniformity_score = max(0.0, min(1.0, 1.0 - (variance / 100.0)))

            marker_boost = min(0.35, marker_hits * 0.07)
            # Calibrated formula ensuring natural human text scores below 0.40
            ai_score = max(0.05, min(0.95, (uniformity_score * 0.35) + marker_boost))
        else:
            ai_score = 0.50

    label = "Low"
    if ai_score >= 0.70:
        label = "High"
    elif ai_score >= 0.40:
        label = "Moderate"

    return {
        "score": round(float(ai_score), 2),
        "label": label,
        "disclaimer": "⚠️ Indicative signal only. AI-text detection is probabilistic and must not be treated as proof of academic misconduct.",
        "model_used": model_name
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
            _ref_collection.upsert(
                ids=ref_ids,
                documents=ref_chunks,
                embeddings=ref_embeddings,
                metadatas=ref_metadatas
            )
        except Exception:
            pass

    return papers


def check_plagiarism(doc_id: str, document_text: str, queries: list[str], model_name: str = "fast") -> dict:
    """Check document against reference corpus for exact and paraphrase matches, returning matched reference excerpts."""
    papers = build_reference_corpus(queries)

    doc_chunks = chunk_text(document_text, chunk_size=150, overlap=30)
    if not doc_chunks:
        doc_chunks = [document_text]

    doc_embeddings = embed(doc_chunks)

    flagged_chunks = []
    total_similarity_sum = 0.0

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

        best_match_score = 0.0
        best_match_type = "original"
        best_source = None
        best_ref_text = ""

        for j, ref_doc in enumerate(ref_docs):
            meta = ref_metas[j] if j < len(ref_metas) else {}
            title = meta.get("title", "Unknown Source")
            url = meta.get("url", "")

            fuzz_score = fuzz.partial_ratio(chunk.lower(), ref_doc.lower()) / 100.0

            emb_sim = 0.0
            if j < len(ref_embs) and chunk_norm > 0:
                ref_emb = np.array(ref_embs[j])
                ref_norm = np.linalg.norm(ref_emb)
                if ref_norm > 0:
                    emb_sim = float(np.dot(chunk_emb, ref_emb) / (chunk_norm * ref_norm))

            match_score = max(fuzz_score, emb_sim)

            if match_score > best_match_score:
                best_match_score = match_score
                best_ref_text = ref_doc
                if fuzz_score > 0.85:
                    best_match_type = "exact"
                elif emb_sim > 0.78:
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

        if best_match_score > 0.65 and best_source:
            flagged_chunks.append({
                "chunk_index": i,
                "text": chunk,
                "reference_excerpt": best_ref_text,
                "match_type": best_source["type"],
                "score": best_source["score"],
                "source": best_source
            })
            sources_map[best_source["title"]] = best_source

    overall_similarity = (total_similarity_sum / len(doc_chunks)) * 100 if doc_chunks else 0.0
    overall_similarity = min(100.0, max(0.0, overall_similarity))

    ai_signal = compute_ai_signal(document_text, model_name=model_name)

    return {
        "overall_similarity": round(overall_similarity, 1),
        "flagged_chunks": flagged_chunks,
        "sources": list(sources_map.values()),
        "ai_indicator": ai_signal,
        "total_chunks_checked": len(doc_chunks)
    }
