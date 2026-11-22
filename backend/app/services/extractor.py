import json
import re
from app.services.llm import generate


def extract_topic_and_queries(text_sample: str) -> dict:
    """Ask the local LLM to extract a title and 5 search queries from document sample."""
    prompt = f"""Analyze this academic text snippet and return a JSON object with EXACTLY two keys:
1. "title": A short inferred title or topic name (string).
2. "queries": A list of 5 academic search queries for finding related papers (array of 5 strings).

Snippet:
{text_sample[:3000]}

Return ONLY valid JSON with no markdown wrapping or extra text."""

    try:
        response_text = generate(prompt, think=False)
        # Clean potential markdown code blocks
        clean_json = re.sub(r"```json|```", "", response_text).strip()
        data = json.loads(clean_json)
        if "title" in data and "queries" in data and isinstance(data["queries"], list):
            return {
                "title": str(data["title"]),
                "queries": [str(q) for q in data["queries"][:5]]
            }
    except Exception:
        pass

    # Fallback if LLM output fails JSON parsing
    words = text_sample.split()[:20]
    fallback_title = " ".join(words) if words else "Academic Research Document"
    return {
        "title": fallback_title[:50],
        "queries": [
            fallback_title[:50],
            "machine learning research papers",
            "artificial intelligence academic study",
            "neural networks state of the art",
            "deep learning methodology"
        ]
    }
