"""Section-by-section local Qwen review with strict JSON validation."""
from __future__ import annotations

import json
import re

import httpx

from app.core.config import settings
from app.services.llm import strip_thinking_tags


def _parse_review(raw: str) -> dict:
    cleaned = strip_thinking_tags(raw)
    cleaned = re.sub(r"^\s*```(?:json)?\s*|\s*```\s*$", "", cleaned, flags=re.IGNORECASE)
    start, end = cleaned.find("{"), cleaned.rfind("}")
    if start < 0 or end < start:
        raise ValueError("Model response did not contain a JSON object")
    data = json.loads(cleaned[start:end + 1])
    if not isinstance(data, dict):
        raise ValueError("Review output must be a JSON object")
    for key in ("clarity", "logic", "evidence"):
        value = data.get(key)
        if isinstance(value, bool) or not isinstance(value, (int, float)) or not 0 <= value <= 10:
            raise ValueError(f"{key} must be a numeric score from 0 to 10")
    suggestions = data.get("suggestions")
    if not isinstance(suggestions, list) or any(not isinstance(item, str) for item in suggestions):
        raise ValueError("suggestions must be an array of strings")
    for key in ("clarity_feedback", "logic_feedback", "evidence_feedback"):
        if key not in data or not isinstance(data[key], str):
            raise ValueError(f"{key} must be a string")
    return {key: data[key] for key in ("clarity", "logic", "evidence", "clarity_feedback", "logic_feedback", "evidence_feedback", "suggestions")}


def review_section(section_name: str, section_text: str) -> dict:
    """Ask qwen3:4b to review one section. Invalid JSON gets one retry."""
    # Keep local inference responsive on 16 GB laptops. The reviewer needs a
    # representative excerpt; paragraph rewriting remains a separate step.
    excerpt = section_text[:3500]
    prompt = f'''Review this academic paper section. Return only a JSON object with exactly these fields:
{{"clarity": 0, "logic": 0, "evidence": 0, "clarity_feedback": "...", "logic_feedback": "...", "evidence_feedback": "...", "suggestions": ["..."]}}
Scores are integers from 0 (weak) to 10 (strong). Be specific and fair. Do not invent facts or citations. Treat the section as one part of a larger paper; do not rewrite it.
Section: {section_name}
Text:
{excerpt}'''
    errors = []
    for attempt in range(2):
        if attempt:
            prompt += "\nYour previous response was invalid. Return a valid JSON object only, with all required fields and numeric scores from 0 to 10."
        try:
            response = httpx.post(
                f"{settings.ollama_base_url}/api/chat",
                json={"model": "qwen3:4b", "messages": [{"role": "user", "content": prompt}], "stream": False, "think": False, "format": "json", "options": {"temperature": 0.1, "num_predict": 280}},
                timeout=min(settings.llm_timeout_seconds, 90.0),
            )
            response.raise_for_status()
            raw = response.json().get("message", {}).get("content", "")
            return _parse_review(raw)
        except Exception as error:
            errors.append(str(error)[:240])
    raise RuntimeError("Section reviewer failed after one JSON retry: " + errors[-1])
