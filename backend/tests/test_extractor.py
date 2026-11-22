import pytest
from unittest.mock import patch
from app.services.extractor import extract_topic_and_queries


@patch("app.services.extractor.generate")
def test_extract_topic_and_queries(mock_generate):
    mock_generate.return_value = '{"title": "Deep Learning in Vision", "queries": ["computer vision transformers", "convolutional neural networks", "image classification", "object detection", "self-attention mechanisms"]}'

    result = extract_topic_and_queries("This paper explores deep learning and transformers in computer vision.")
    assert result["title"] == "Deep Learning in Vision"
    assert len(result["queries"]) == 5
    assert "computer vision transformers" in result["queries"]
