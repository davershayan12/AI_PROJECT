import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch
from app.main import app

client = TestClient(app)


@patch("app.routers.papers.extract_topic_and_queries")
@patch("app.routers.papers.embed")
@patch("app.routers.papers.store_user_docs")
def test_upload_endpoint(mock_store, mock_embed, mock_extract):
    mock_extract.return_value = {
        "title": "Quantum Computing Study",
        "queries": ["quantum computing qubits", "quantum algorithms"]
    }
    mock_embed.return_value = [[0.1] * 384]

    response = client.post(
        "/api/papers/upload",
        files={"file": ("sample.txt", b"Quantum computing leverages superposition and entanglement.", "text/plain")}
    )
    assert response.status_code == 200
    data = response.json()
    assert "doc_id" in data
    assert data["title"] == "Quantum Computing Study"
    assert len(data["queries"]) == 2


@patch("app.routers.papers.fetch_papers")
@patch("app.routers.papers.embed")
@patch("app.routers.papers.get_user_doc_centroid")
def test_related_endpoint(mock_centroid, mock_embed, mock_fetch):
    mock_centroid.return_value = [0.1] * 384
    mock_fetch.return_value = [
        {
            "title": "Quantum Supremacy",
            "authors": ["John Doe"],
            "year": "2019",
            "abstract": "We demonstrate quantum supremacy.",
            "url": "http://arxiv.org/abs/1910.11333",
            "source": "arXiv"
        }
    ]
    mock_embed.return_value = [[0.11] * 384]

    response = client.post(
        "/api/papers/related",
        json={"doc_id": "doc-123", "queries": ["quantum computing"]}
    )
    assert response.status_code == 200
    data = response.json()
    assert "papers" in data
    assert len(data["papers"]) == 1
    assert data["papers"][0]["title"] == "Quantum Supremacy"
    assert "similarity_score" in data["papers"][0]
