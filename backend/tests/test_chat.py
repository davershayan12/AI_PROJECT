import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch
from app.main import app

client = TestClient(app)


@patch("app.routers.chat.retrieve_rag_context")
@patch("app.routers.chat.stream_chat")
def test_chat_endpoint_streaming(mock_stream, mock_retrieve):
    mock_retrieve.return_value = ("Context text", [{"title": "Source 1", "type": "user_doc"}])
    mock_stream.return_value = iter(["Hello", " world"])

    response = client.post(
        "/api/chat",
        json={"question": "What is attention?", "include_related": True}
    )
    assert response.status_code == 200
    assert "text/event-stream" in response.headers["content-type"]
    body = response.text
    assert "sources" in body
    assert "Hello" in body
    assert "world" in body
