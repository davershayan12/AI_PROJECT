import json
from unittest.mock import patch, MagicMock


@patch("app.services.llm.httpx.Client")
def test_generate_disables_thinking_at_top_level(mock_client_cls):
    """Qwen3 disables thinking only when "think" is at top level, not inside options."""
    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = {
        "message": {"role": "assistant", "content": "Hello!"},
        "done_reason": "stop",
    }
    mock_client = MagicMock()
    mock_client.post.return_value = mock_response
    mock_client_cls.return_value.__enter__.return_value = mock_client

    from app.services.llm import generate

    generate("Say hi", think=False)

    # httpx.Client.post was called with a JSON payload
    call_kwargs = mock_client.post.call_args
    payload = call_kwargs.kwargs["json"]
    assert payload["think"] is False, f"Expected top-level think=False, got {payload.get('think')}"
    # thinking should NOT live inside options
    assert payload.get("options", {}).get("think") is not False


@patch("app.services.llm.httpx.Client")
def test_generate_uses_short_timeout(mock_client_cls):
    """The LLM client should not wait 120s per call on a CPU-only laptop."""
    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = {"message": {"content": "hi"}, "done_reason": "stop"}
    mock_client = MagicMock()
    mock_client.post.return_value = mock_response
    mock_client_cls.return_value.__enter__.return_value = mock_client

    from app.services.llm import generate

    generate("Say hi")
    client_kwargs = mock_client_cls.call_args.kwargs
    assert client_kwargs["timeout"] <= 30, f"Expected Client timeout <= 30s, got {client_kwargs['timeout']}"
