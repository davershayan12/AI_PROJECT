import time
import os
import psutil
from app.services.llm import generate
from app.services.embeddings import embed


def run_benchmark():
    print("=== ResearchRadar Laptop Benchmark ===")
    process = psutil.Process(os.getpid())
    ram_before = process.memory_info().rss / (1024 * 1024)
    print(f"RAM before load: {ram_before:.2f} MB")

    # 1. Embedding speed for 100 chunks
    print("\n[1/3] Benchmarking embeddings (100 chunks)...")
    sample_chunks = [
        f"This is academic paper chunk number {i} discussing deep learning, transformers, and vector search on CPU hardware."
        for i in range(100)
    ]
    t0 = time.time()
    vectors = embed(sample_chunks)
    t1 = time.time()
    embed_time = t1 - t0
    print(f"Embedded 100 chunks in {embed_time:.3f} seconds ({100 / embed_time:.1f} chunks/sec)")
    assert len(vectors) == 100

    # 2. LLM tokens/sec benchmark
    print("\n[2/3] Benchmarking LLM (qwen3:4b)...")
    prompt = "Explain quantum computing in exactly two sentences."
    t0 = time.time()
    try:
        response_text = generate(prompt)
        t1 = time.time()
        llm_time = t1 - t0
        # Estimate token count roughly by words * 1.3
        words = len(response_text.split())
        est_tokens = int(words * 1.3)
        tokens_per_sec = est_tokens / llm_time if llm_time > 0 else 0
        print(f"LLM Response: {response_text}")
        print(f"LLM Time: {llm_time:.3f}s (~{est_tokens} tokens, {tokens_per_sec:.2f} tokens/sec)")
    except Exception as e:
        print(f"LLM Benchmark skipped or failed (Ollama not running?): {e}")
        llm_time = 0
        tokens_per_sec = 0

    # 3. Final RAM
    ram_after = process.memory_info().rss / (1024 * 1024)
    print(f"\n[3/3] RAM after models loaded: {ram_after:.2f} MB (Delta: +{ram_after - ram_before:.2f} MB)")

    print("\n=== Benchmark Complete ===")
    return {
        "tokens_per_sec": f"{tokens_per_sec:.2f}" if tokens_per_sec else "N/A",
        "embed_speed": f"{100 / embed_time:.1f} chunks/sec",
        "ram_usage": f"{ram_after:.1f} MB"
    }


if __name__ == "__main__":
    run_benchmark()
