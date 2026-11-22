import re
import httpx
from app.core.config import settings


def strip_thinking_tags(text: str) -> str:
    """Remove <think>...</think> blocks from Ollama model outputs."""
    # Remove complete think tags and their content
    cleaned = re.sub(r"<think>.*?</think>", "", text, flags=re.DOTALL)
    # If unclosed <think> tag exists, strip from <think> to end
    cleaned = re.sub(r"<think>.*", "", cleaned, flags=re.DOTALL)
    return cleaned.strip()


def generate(prompt: str, think: bool | None = None) -> str:
    """Generate text from the local Ollama LLM, with thinking off by default."""
    use_think = think if think is not None else settings.llm_think
    url = f"{settings.ollama_base_url}/api/chat"

    payload = {
        "model": settings.llm_model,
        "messages": [{"role": "user", "content": prompt}],
        "stream": False,
        "options": {
            "think": use_think
        }
    }

    with httpx.Client(timeout=120.0) as client:
        response = client.post(url, json=payload)
        response.raise_for_status()
        data = response.json()
        content = data.get("message", {}).get("content", "")
        return strip_thinking_tags(content)
