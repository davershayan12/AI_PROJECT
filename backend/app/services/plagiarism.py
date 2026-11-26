import os
import re
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[3]
HF_CACHE_DIR = PROJECT_ROOT / "data" / "huggingface" / "hub"
os.environ.setdefault("HF_HOME", str(HF_CACHE_DIR.parent))
os.environ.setdefault("HF_HUB_CACHE", str(HF_CACHE_DIR))

import chromadb
import numpy as np
from datasketch import MinHash
from app.services.retriever import FALLBACK_PAPERS, fetch_papers
from app.services.parser import chunk_text
from app.services.embeddings import embed

CHROMA_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../data/chroma_db"))
_client = chromadb.PersistentClient(path=CHROMA_DIR)
_ref_collection = _client.get_or_create_collection(name="reference_docs")

_model_cache = {}


def _existing_hf_snapshot(repo_id: str) -> str | None:
    """Reuse weights already cached in the Windows profile without writing there."""
    cache_root = Path.home() / ".cache" / "huggingface" / "hub" / f"models--{repo_id.replace('/', '--')}" / "snapshots"
    if not cache_root.is_dir():
        return None
    snapshots = sorted(cache_root.iterdir(), key=lambda item: item.stat().st_mtime, reverse=True)
    for snapshot in snapshots:
        if (snapshot / "config.json").is_file() and (snapshot / "model.safetensors").is_file():
            return str(snapshot)
    return None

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
        if model_name.startswith("desklib-"):
            # Desklib uses a custom one-logit mean-pooling head. Loading it with the
            # generic text-classification pipeline silently reinitializes that head.
            import torch
            from torch import nn
            from transformers import AutoConfig, AutoModel, AutoTokenizer, PreTrainedModel
            from transformers.modeling_outputs import SequenceClassifierOutput
            model_source = _existing_hf_snapshot(repo_id) or repo_id

            class DesklibAIDetectionModel(PreTrainedModel):
                config_class = None

                def __init__(self, config):
                    super().__init__(config)
                    self.model = AutoModel.from_config(config)
                    self.classifier = nn.Linear(config.hidden_size, 1)
                    # Newer Transformers 5.x loading expects this mapping even when
                    # the custom classifier has no tied weights.
                    self.all_tied_weights_keys = {}
                    self.init_weights()

                def forward(self, input_ids=None, attention_mask=None, **kwargs):
                    output = self.model(input_ids=input_ids, attention_mask=attention_mask)
                    hidden = output.last_hidden_state
                    mask = attention_mask.unsqueeze(-1).expand(hidden.size()).float()
                    pooled = (hidden * mask).sum(dim=1) / mask.sum(dim=1).clamp(min=1e-9)
                    return SequenceClassifierOutput(logits=self.classifier(pooled))

            config = AutoConfig.from_pretrained(model_source, cache_dir=str(HF_CACHE_DIR))
            DesklibAIDetectionModel.config_class = config.__class__
            tokenizer = AutoTokenizer.from_pretrained(repo_id, cache_dir=str(HF_CACHE_DIR))
            model = DesklibAIDetectionModel.from_pretrained(model_source, config=config, cache_dir=str(HF_CACHE_DIR))
            model.to(torch.device("cpu"))
            model.eval()
            from types import SimpleNamespace
            pipe = SimpleNamespace(model=model, tokenizer=tokenizer)
        else:
            from transformers import pipeline
            pipe = pipeline("text-classification", model=repo_id, device=-1)
        _model_cache[model_name] = pipe
        return pipe
    except Exception as e:
        print(f"Warning: Failed to load transformer model {repo_id}: {e}")
        return None


def _text_windows(text: str, max_words: int = 180) -> list[dict]:
    """Return non-overlapping windows with offsets into the original document."""
    words = list(re.finditer(r"\S+", text))
    windows = []
    for first in range(0, len(words), max_words):
        last = min(first + max_words, len(words))
        start, end = words[first].start(), words[last - 1].end()
        windows.append({"text": text[start:end], "start": start, "end": end, "word_count": last - first})
    return windows


def _model_ai_probability(pipe, text: str) -> dict:
    """Score the whole document and return high-signal passage ranges from the model."""
    import torch

    windows = _text_windows(text)
    tokenizer = pipe.tokenizer
    model = pipe.model
    model.eval()
    predictions = []
    with torch.inference_mode():
        for start in range(0, len(windows), 8):
            batch = windows[start:start + 8]
            inputs = tokenizer([window["text"] for window in batch], padding=True, truncation=True, max_length=512, return_tensors="pt")
            logits = model(**inputs).logits
            if logits.shape[-1] == 1:
                # Desklib's documented architecture returns a single AI logit.
                probabilities = torch.sigmoid(logits).squeeze(-1)
            else:
                labels = model.config.id2label
                label_pairs = [(int(index), str(label).lower()) for index, label in labels.items()]
                ai_indexes = [i for i, label in label_pairs if any(term in label for term in ("ai-generated", "ai generated", "artificial", "generated", "machine"))]
                if not ai_indexes and any(label in ("label_0", "label_1") for _, label in label_pairs):
                    # The e5 detector card defines LABEL_1 as AI-generated.
                    ai_indexes = [i for i, label in label_pairs if label == "label_1"]
                if not ai_indexes:
                    human_indexes = [i for i, label in label_pairs if any(term in label for term in ("human", "real", "written by a person"))]
                    if len(human_indexes) == 1:
                        ai_indexes = [i for i, _ in label_pairs if i != human_indexes[0]]
                if not ai_indexes:
                    raise ValueError(f"Could not identify the AI class in detector labels: {labels}")
                probabilities = torch.softmax(logits, dim=-1)[:, ai_indexes].sum(dim=-1)
            predictions.extend({**window, "score": float(score)} for window, score in zip(batch, probabilities.tolist()))
    if not predictions:
        raise ValueError("The document did not contain enough text to classify")

    total_words = sum(item["word_count"] for item in predictions)
    document_score = sum(item["score"] * item["word_count"] for item in predictions) / total_words
    highlights = []
    for item in predictions:
        score = item["score"]
        if score < 0.40:
            continue
        level = "high" if score >= 0.70 else "moderate"
        highlights.append({
            "start": item["start"],
            "end": item["end"],
            "score": round(score, 2),
            "level": level,
            "reason": f"The detector assigned this passage a {round(score * 100)}% AI-likeness score. It is a writing-pattern signal, not proof of authorship."
        })
    return {"score": document_score, "highlights": highlights}


def compute_ai_signal(text: str, model_name: str = "desklib-academic") -> dict:
    """Compute an indicative AI-writing signal with a detector or the explicitly labeled fast heuristic."""
    words = text.split()
    if not words or len(words) < 5:
        return {
            "score": 0.0,
            "label": "Low",
            "disclaimer": "AI-text detection is probabilistic and unreliable. Treat as an indicative hint only, not proof.",
            "model_used": model_name,
            "requested_model": model_name,
            "highlights": []
        }

    ai_score = None
    ai_highlights = []
    fallback_reason = None

    if model_name != "fast":
        pipe = get_detector_pipeline(model_name)
        if pipe:
            try:
                model_result = _model_ai_probability(pipe, text)
                ai_score = model_result["score"]
                ai_highlights = model_result["highlights"]
            except Exception as e:
                print(f"Transformer inference error for {model_name}: {e}, falling back to fast heuristic.")
                fallback_reason = str(e)
        else:
            fallback_reason = "The selected detector could not be loaded. Check the backend connection and model download access."

    actual_model = model_name if ai_score is not None else "fast"
    if ai_score is None:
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
            # This is a rough style heuristic, not a calibrated probability.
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
        "model_used": actual_model,
        "requested_model": model_name,
        "fallback_reason": fallback_reason,
        "highlights": ai_highlights,
        "highlight_thresholds": {"moderate": 0.40, "high": 0.70}
    }


def _normalized_words(text: str) -> list[str]:
    return re.findall(r"[a-z0-9]+", text.lower())


def _shared_ngram_ratio(left: str, right: str, n: int = 8) -> float:
    """Fraction of left-side words covered by shared runs of at least eight words."""
    left_words, right_words = _normalized_words(left), _normalized_words(right)
    if len(left_words) < n or len(right_words) < n:
        return 0.0
    right_grams = {tuple(right_words[i:i + n]) for i in range(len(right_words) - n + 1)}
    covered_positions = set()
    for index in range(len(left_words) - n + 1):
        if tuple(left_words[index:index + n]) in right_grams:
            covered_positions.update(range(index, index + n))
    return len(covered_positions) / max(1, len(left_words))


def _compute_ai_consensus(text: str) -> dict:
    """Compare the academic and general models and expose their disagreement."""
    results = []
    for name in ("desklib-academic", "desklib-general"):
        result = compute_ai_signal(text, name)
        if result.get("model_used") == name:
            results.append(result)
    if not results:
        fallback = compute_ai_signal(text, "desklib-general")
        fallback["requested_model"] = "desklib-consensus"
        fallback["consensus"] = {"available_models": [], "note": "Neither detector loaded; showing the fallback signal."}
        return fallback

    scores = [result["score"] for result in results]
    score = sum(scores) / len(scores)
    label = "High" if score >= .70 else "Moderate" if score >= .40 else "Low"
    selected = next((result for result in results if result["model_used"] == "desklib-general"), results[0])
    return {
        **selected,
        "score": round(score, 2),
        "label": label,
        "requested_model": "desklib-consensus",
        "model_used": " + ".join(result["model_used"] for result in results),
        "consensus": {
            "available_models": [{"model": result["model_used"], "score": result["score"]} for result in results],
            "disagreement": round(max(scores) - min(scores), 2),
            "note": "Mean of available detector scores; not a calibrated probability of authorship."
        },
        "disclaimer": "Indicative estimate only. Detectors can disagree and do not prove authorship or misconduct."
    }


def build_reference_corpus(queries: list[str]) -> list[dict]:
    """Fetch related papers and store real abstracts/texts in reference_docs collection."""
    papers = fetch_papers(queries)
    if not papers:
        return []

    ref_chunks = []
    ref_embeddings = []
    ref_metadatas = []
    ref_ids = []

    for i, paper in enumerate(papers):
        if paper.get("is_fallback"):
            continue
        abstract = paper.get("abstract", "")
        if not abstract:
            continue
        chunks = chunk_text(abstract, chunk_size=120, overlap=30)
        if not chunks:
            chunks = [abstract]

        embeddings = embed(chunks)
        for j, chunk in enumerate(chunks):
            ref_chunks.append(chunk)
            ref_embeddings.append(embeddings[j])
            ref_metadatas.append({
                "title": paper.get("title", "Unknown"),
                "url": paper.get("url", ""),
                "pdf_url": paper.get("pdf_url", ""),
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


def check_plagiarism(doc_id: str, document_text: str, queries: list[str], model_name: str = "desklib-academic") -> dict:
    """Check document against reference corpus for exact and paraphrase matches, returning matched reference excerpts."""
    papers = build_reference_corpus(queries)

    doc_chunks = chunk_text(document_text, chunk_size=120, overlap=0)
    if not doc_chunks:
        doc_chunks = [document_text]

    doc_embeddings = embed(doc_chunks)

    flagged_chunks = []
    copied_word_count = 0.0

    try:
        ref_data = _ref_collection.get(include=["documents", "metadatas", "embeddings"])
        ref_docs = ref_data.get("documents", [])
        ref_metas = ref_data.get("metadatas", [])
        ref_embs = ref_data.get("embeddings", [])
    except Exception:
        ref_docs, ref_metas, ref_embs = [], [], []

    sources_map = {}
    fallback_titles = {paper["title"].lower() for paper in FALLBACK_PAPERS}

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
            if title.lower() in fallback_titles:
                continue
            url = meta.get("url", "")

            emb_sim = 0.0
            if j < len(ref_embs) and chunk_norm > 0:
                ref_emb = np.array(ref_embs[j])
                ref_norm = np.linalg.norm(ref_emb)
                if ref_norm > 0:
                    emb_sim = float(np.dot(chunk_emb, ref_emb) / (chunk_norm * ref_norm))

            lexical_score = _shared_ngram_ratio(chunk, ref_doc)
            # Similarity of topic alone is not sufficient evidence of copied wording.
            match_score = max(lexical_score, emb_sim if emb_sim >= 0.91 and lexical_score >= 0.08 else 0.0)

            if match_score > best_match_score:
                best_match_score = match_score
                best_ref_text = ref_doc
                if lexical_score >= 0.20:
                    best_match_type = "exact"
                elif emb_sim >= 0.91:
                    best_match_type = "strong semantic overlap"
                else:
                    best_match_type = "phrase overlap"

                best_source = {
                    "title": title,
                    "url": url,
                    "pdf_url": meta.get("pdf_url", ""),
                    "score": round(match_score, 2),
                    "type": best_match_type
                }

        if best_match_score >= 0.05 and best_source:
            flagged_chunks.append({
                "chunk_index": i,
                "text": chunk,
                "reference_excerpt": best_ref_text,
                "match_type": best_source["type"],
                "score": best_source["score"],
                "source": best_source
            })
            sources_map[best_source["title"]] = best_source
            copied_word_count += len(_normalized_words(chunk)) * min(1.0, best_match_score)

    total_word_count = len(_normalized_words(document_text))
    overall_similarity = min(100.0, (copied_word_count / total_word_count) * 100) if total_word_count else 0.0
    overall_similarity = min(100.0, max(0.0, overall_similarity))

    ai_signal = _compute_ai_consensus(document_text) if model_name == "desklib-consensus" else compute_ai_signal(document_text, model_name=model_name)

    return {
        "overall_similarity": round(overall_similarity, 1),
        "flagged_chunks": flagged_chunks,
        "sources": list(sources_map.values()),
        "ai_indicator": ai_signal,
        "total_chunks_checked": len(doc_chunks)
    }
