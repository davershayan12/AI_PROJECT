"""Stream paragraph-level Qwen edits; never rewrite a complete document."""
from __future__ import annotations

import json
import re
import httpx

from app.core.config import settings
from app.services.llm import strip_thinking_tags


_META_OPENING = re.compile(
    r"^\s*(?:okay[,!]?\s*)?(?:the user|user wants|i need to|i should|i'll|let me|looking at|hmm[,!]?)\b|"
    r"^\s*(?:here(?:'s| is) (?:the|an?)|as an ai|to clarify)\b",
    re.IGNORECASE,
)


def _is_model_commentary(text: str) -> bool:
    return bool(_META_OPENING.search(text[:240]))


def rewrite_paragraph(paragraph: str, reason: str, on_delta=lambda _text: None) -> str:
    if len(paragraph.split()) > 220:
        raise ValueError("Paragraph edits are limited to 220 words")
    prompt = f'''Edit this single academic paragraph directly for clarity and sentence flow while preserving its meaning, claims, uncertainty, and citations. Do not add facts, evidence, or citations. Return only the edited paragraph, with no explanation. Reason for edit: {reason}

Paragraph:
{paragraph}'''
    chunks = []
    streaming_enabled = False
    with httpx.stream(
        "POST",
        f"{settings.ollama_base_url}/api/chat",
        json={"model": "qwen3:4b", "messages": [{"role": "user", "content": prompt}], "stream": True, "think": False, "options": {"temperature": 0.2, "num_predict": 320}},
        timeout=settings.llm_timeout_seconds,
    ) as response:
        response.raise_for_status()
        for line in response.iter_lines():
            if not line:
                continue
            event = json.loads(line)
            piece = event.get("message", {}).get("content", "")
            if not piece:
                continue
            chunks.append(piece)
            raw = "".join(chunks)
            # Do not expose a partially streamed thinking tag or its contents.
            visible = raw
            while True:
                opening = visible.lower().find("<think>")
                if opening < 0:
                    break
                closing = visible.lower().find("</think>", opening + 7)
                if closing < 0:
                    visible = visible[:opening]
                    break
                visible = visible[:opening] + visible[closing + 8:]
            # Hold back tag fragments that may be split across stream events.
            lower_visible = visible.lower()
            for tag in ("<think>", "</think>"):
                for length in range(1, len(tag)):
                    if lower_visible.endswith(tag[:length]):
                        visible = visible[:-length]
                        lower_visible = visible.lower()
                        break
            if not streaming_enabled and len(visible.strip()) >= 80:
                if _is_model_commentary(visible):
                    raise RuntimeError("The local model returned commentary instead of an edited paragraph")
                streaming_enabled = True
            if streaming_enabled:
                on_delta(visible)
    rewritten = strip_thinking_tags("".join(chunks))
    if not rewritten:
        raise RuntimeError("The local model returned an empty rewrite")
    rewritten = rewritten.strip().strip('"')
    if _is_model_commentary(rewritten):
        raise RuntimeError("The local model returned commentary instead of an edited paragraph")
    return rewritten
