import re
import httpx
from app.core.config import settings

_LT = chr(60)
_GT = chr(62)
_SLASH = chr(47)
_OPEN = _LT + "think" + _GT
_CLOSE = _LT + _SLASH + "think" + _GT
_BLOCK = re.compile(re.escape(_OPEN) + r".*?" + re.escape(_CLOSE), re.DOTALL)
# Only strip unclosed <think> if it starts right at the beginning of the text
_UNCLOSED_START = re.compile(r"^\s*" + re.escape(_OPEN) + r".*", re.DOTALL)


def strip_thinking_tags(text: str) -> str:
    """Remove <think>...</think> blocks from Ollama model outputs."""
    cleaned = _BLOCK.sub("", text)
    cleaned = _UNCLOSED_START.sub("", cleaned)
    return cleaned.strip()


def generate(prompt: str, think: bool | None = None) -> str:
    """Generate text from the local Ollama LLM, with thinking off by default."""
    use_think = think if think is not None else settings.llm_think
    url = f"{settings.ollama_base_url}/api/chat"

    payload = {
        "model": settings.llm_model,
        "messages": [{"role": "user", "content": prompt}],
        "stream": False,
        "think": use_think,
        "options": {"num_predict": 256},
    }

    with httpx.Client(timeout=settings.llm_timeout_seconds) as client:
        response = client.post(url, json=payload)
        response.raise_for_status()
        data = response.json()
        content = data.get("message", {}).get("content", "")
        return strip_thinking_tags(content)
