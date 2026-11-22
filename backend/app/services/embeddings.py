from sentence_transformers import SentenceTransformer

# Load all-MiniLM-L6-v2 once on module import for fast CPU usage
_model = SentenceTransformer("all-MiniLM-L6-v2")


def embed(texts: list[str]) -> list[list[float]]:
    """Generate dense vector embeddings for a list of strings using MiniLM."""
    if not texts:
        return []
    embeddings = _model.encode(texts, convert_to_tensor=False)
    return embeddings.tolist()
