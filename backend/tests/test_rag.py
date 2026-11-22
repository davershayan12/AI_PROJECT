import pytest
from app.services.rag import build_rag_prompt


def test_build_rag_prompt():
    context = "[Source: Attention Is All You Need]\nWe propose the transformer architecture."
    question = "What is proposed?"
    prompt = build_rag_prompt(question, context)
    assert "Strict Rules" in prompt
    assert "Attention Is All You Need" in prompt
    assert "What is proposed?" in prompt
    assert "Not found in the documents" in prompt
