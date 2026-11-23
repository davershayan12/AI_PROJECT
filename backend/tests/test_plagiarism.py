import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch
from app.main import app

client = TestClient(app)


def test_compute_ai_signal_human_text():
    from app.services.plagiarism import compute_ai_signal
    human = "We ran the experiment twice because the first batch of sensors kept dropping readings. The second run was cleaner and showed temperature climbing faster than expected."
    res = compute_ai_signal(human, model_name="fast")
    assert res["score"] < 0.40
    assert res["label"] == "Low"


def test_plagiarism_request_with_model():
    response = client.post("/api/plagiarism/check", json={
        "text": "Short test passage for AI detection.",
        "model_name": "fast",
        "queries": ["test"]
    })
    assert response.status_code == 200
    data = response.json()
    assert "ai_indicator" in data
    assert data["ai_indicator"].get("model_used") == "fast"
