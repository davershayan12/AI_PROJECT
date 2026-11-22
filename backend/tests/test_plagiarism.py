import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch
from app.main import app

client = TestClient(app)


def test_ai_signal_disclaimer():
    from app.services.plagiarism import compute_ai_signal
    signal = compute_ai_signal("This is a sample text for AI detection testing.")
    assert "score" in signal
    assert "disclaimer" in signal
    assert isinstance(signal["score"], float)


@patch("app.routers.plagiarism.check_plagiarism")
def test_plagiarism_router_endpoint(mock_check):
    mock_check.return_value = {
        "overall_similarity": 12.5,
        "flagged_chunks": [],
        "sources": [],
        "ai_indicator": {"score": 0.2, "label": "Low", "disclaimer": "test"},
        "total_chunks_checked": 5
    }

    response = client.post(
        "/api/plagiarism/check",
        json={"doc_id": "doc-1", "text": "Some test text for plagiarism checking.", "queries": ["test"]}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["overall_similarity"] == 12.5
    assert "ai_indicator" in data
