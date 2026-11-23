import pytest
from unittest.mock import patch, MagicMock
from app.services.retriever import fetch_papers, _get_cached, _set_cache


@patch("app.services.retriever.httpx.Client")
def test_fetch_papers_caching_and_parsing(mock_client_cls):
    # Mock arXiv response
    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.text = """<?xml version="1.0" encoding="UTF-8"?>
    <feed xmlns="http://www.w3.org/2005/Atom">
      <entry>
        <title>Attention Is All You Need</title>
        <summary>We propose the Transformer architecture.</summary>
        <published>2017-06-12T00:00:00Z</published>
        <id>http://arxiv.org/abs/1706.03762</id>
        <author><name>Ashish Vaswani</name></author>
      </entry>
    </feed>"""

    mock_client = MagicMock()
    mock_client.get.return_value = mock_response
    mock_client_cls.return_value.__enter__.return_value = mock_client

    papers = fetch_papers(["transformers attention"])
    assert isinstance(papers, list)
    assert len(papers) >= 1
    assert papers[0]["title"] == "Attention Is All You Need"
    assert "Transformer" in papers[0]["abstract"]
    assert papers[0]["year"] == "2017"
    assert papers[0]["url"] == "http://arxiv.org/abs/1706.03762"


def test_empty_results_are_not_cached_forever():
    """A failed/empty fetch must not poison the cache, or that query never retries."""
    q = "poison-canary-query"
    _set_cache(f"openalex:{q}", [])
    # Empty lists must be treated as a miss so the next run retries the API.
    assert _get_cached(f"openalex:{q}") is None
