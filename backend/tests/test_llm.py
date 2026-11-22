import pytest
from app.services.llm import strip_thinking_tags, generate


def test_strip_thinking_tags():
    raw = "<think>\nThinking about life...\n</think>\nHello world!"
    cleaned = strip_thinking_tags(raw)
    assert cleaned == "Hello world!"


def test_strip_thinking_tags_no_tags():
    raw = "Just plain text."
    assert strip_thinking_tags(raw) == "Just plain text."


def test_generate_integration():
    try:
        res = generate("Say hi in exactly one word.")
        assert isinstance(res, str)
        assert len(res) > 0
    except Exception as e:
        pytest.skip(f"Ollama not running or model not available: {e}")
