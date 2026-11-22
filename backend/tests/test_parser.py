import os
import pytest
from app.services.parser import chunk_text, extract_text_from_string


def test_chunk_text_basic():
    # Create a text with 100 words
    words = [f"word{i}" for i in range(100)]
    text = " ".join(words)
    chunks = chunk_text(text, chunk_size=30, overlap=10)
    assert len(chunks) > 1
    # Verify chunk size approximately matches
    for chunk in chunks:
        assert len(chunk.split()) <= 35


def test_chunk_text_empty():
    assert chunk_text("") == []


def test_extract_text_from_string():
    raw = "   Some   messy \n text \t here!   "
    cleaned = extract_text_from_string(raw)
    assert cleaned == "Some messy text here!"
