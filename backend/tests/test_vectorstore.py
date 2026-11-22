import pytest
from app.services.vectorstore import store_user_docs, get_user_doc_centroid


def test_vectorstore_storage_and_centroid():
    doc_id = "test-doc-123"
    chunks = ["Artificial intelligence in academic research", "Neural networks and transformers"]
    embeddings = [
        [0.1] * 384,
        [0.3] * 384
    ]

    store_user_docs(doc_id, chunks, embeddings)
    centroid = get_user_doc_centroid(doc_id)
    assert isinstance(centroid, list)
    assert len(centroid) == 384
    # Expected centroid of [0.1]*384 and [0.3]*384 is [0.2]*384
    assert pytest.approx(centroid[0], abs=1e-3) == 0.2
