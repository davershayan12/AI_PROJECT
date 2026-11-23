import time
import httpx

PROMPT = 'Return ONLY this JSON: {"title":"test","queries":["a","b"]}'
MODELS = ["qwen3:1.7b", "qwen3:4b", "qwen2.5:7b"]


def once(model: str, extra: dict) -> None:
    payload = {
        "model": model,
        "messages": [{"role": "user", "content": PROMPT}],
        "stream": False,
        "options": {"num_predict": 60},
        **extra,
    }
    started = time.time()
    try:
        with httpx.Client(timeout=90.0) as client:
            response = client.post("http://127.0.0.1:11434/api/chat", json=payload)
            response.raise_for_status()
            data = response.json()
        message = data.get("message", {})
        print(
            f"{model} extra={extra} time={time.time() - started:.1f}s "
            f"eval={data.get('eval_count')} content={message.get('content', '')[:60]!r}"
        )
    except Exception as error:
        print(f"{model} extra={extra} FAILED {time.time() - started:.1f}s {error}")


for m in MODELS:
    once(m, {"think": False})
    once(m, {})
