import pytest
from app.services.embeddings import embed


def test_embed_returns_vectors():
    texts = ["ResearchRadar paper similarity check", "FastAPI local AI"]
    vectors = embed(texts)
    assert isinstance(vectors, list)
    assert len(vectors) == 2
    assert isinstance(vectors[0], list)
    assert len(vectors[0]) > 0
    # MiniLM-L6-v2 produces 384-dimensional embeddings by default
    assert len(vectors[0]) == 384


def test_embed_empty_list():
    assert embed([]) == []
