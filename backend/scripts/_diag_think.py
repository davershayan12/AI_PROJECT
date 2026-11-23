import json
import time
import httpx

URL = "http://localhost:11434/api/chat"
PROMPT = "Reply with exactly: {\"title\": \"test\", \"queries\": [\"a\", \"b\"]}"

CASES = {
    "think_in_options": {"options": {"think": False}},
    "think_top_level": {"think": False},
    "no_think_field": {},
}

for name, extra in CASES.items():
    payload = {
        "model": "qwen3:4b",
        "messages": [{"role": "user", "content": PROMPT}],
        "stream": False,
        "options": {"num_predict": 40, **extra.pop("options", {})},
        **extra,
    }
    t0 = time.time()
    try:
        with httpx.Client(timeout=180.0) as client:
            r = client.post(URL, json=payload)
            r.raise_for_status()
            data = r.json()
        elapsed = time.time() - t0
        msg = data.get("message", {})
        print(
            f"{name}: {elapsed:.1f}s | done_reason={data.get('done_reason')} | "
            f"eval_count={data.get('eval_count')} | thinking_field={'thinking' in msg} | "
            f"content_len={len(msg.get('content', ''))}"
        )
    except Exception as e:
        print(f"{name}: FAILED after {time.time() - t0:.1f}s -> {e}")
