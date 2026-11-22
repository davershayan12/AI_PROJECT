# ResearchRadar — Phased Build Guide (100% Open Source, Local-First)

> Hand this file to Claude Code. Work ONE phase at a time. Do not start the next phase until the current phase's "Done when" checklist passes.

## 0. Project Summary

ResearchRadar is a AI project for academic papers with 3 features:

1. **Related Paper Finder** — user uploads a document; the system finds and lists related papers.
2. **Plagiarism / Similarity Checker** — user uploads a document; the system checks how much text is copied from other sources (and gives an _indicative_ AI-written-text score).
3. **Q&A (Chat with Papers)** — user asks questions; the system answers from the uploaded document and retrieved papers, with citations.

## 1. Hard Rules

- **Only free + open-source** tools. No paid APIs, no API keys that cost money.
- Everything must run on a **laptop (Lenovo V15 G4)**. Assume **CPU-only, 16 GB RAM, no dedicated GPU**. Do not assume CUDA.
- Purpose is learning and demo only; licensing is not a concern, but still prefer permissive libraries.
- Local models run in the background through **Ollama**.
- Keep code simple, commented, and beginner-readable. Small files, clear folder structure.
- Commit to git after every working step.

## 2. Tech Stack (all open source)

| Layer                     | Tool                                                                                                 |
| ------------------------- | ---------------------------------------------------------------------------------------------------- |
| Backend                   | Python 3.11+, FastAPI, Uvicorn                                                                       |
| Frontend                  | React + Vite + Tailwind CSS                                                                          |
| Local LLM                 | Ollama with `qwen3:4b` (default). Fallbacks if too slow or out of RAM: `qwen3:1.7b` or `llama3.2:3b` |
| Embeddings                | `sentence-transformers` — `all-MiniLM-L6-v2` (fast on CPU)                                           |
| Vector DB                 | ChromaDB (local, persistent)                                                                         |
| PDF/DOCX parsing          | PyMuPDF (`pymupdf`), `python-docx`                                                                   |
| Paper sources (free APIs) | arXiv API, OpenAlex API, Semantic Scholar API (public, rate-limited), CrossRef                       |
| Text matching             | `datasketch` (MinHash) + n-gram shingling, `rapidfuzz`                                               |
| AI-text signal            | Perplexity-based score using a small local model, plus an open-source classifier from Hugging Face   |
| Storage                   | SQLite                                                                                               |
| Tests                     | pytest                                                                                               |

## 3. Folder Structure

```
researchradar/
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── routers/        # papers.py, plagiarism.py, chat.py
│   │   ├── services/       # parser.py, retriever.py, embeddings.py, similarity.py, llm.py
│   │   ├── models/         # pydantic schemas
│   │   └── core/config.py
│   ├── tests/
│   └── requirements.txt
├── frontend/
├── data/                   # chroma db, uploads (gitignored)
├── CLAUDE.md
└── README.md
```

---

## PHASE 0 — Setup & Foundation

**Goal:** A working skeleton that proves every tool runs on the laptop.

Tasks:

1. Create the repo, folder structure above, `.gitignore`, `README.md`, and a `CLAUDE.md` (copy Rules from section 1).
2. Backend: Python venv, install FastAPI, Uvicorn, PyMuPDF, python-docx, sentence-transformers, chromadb, httpx. Create `GET /health`.
3. Install Ollama; pull `qwen3:4b`. Write `services/llm.py` with one function `generate(prompt) -> str` that calls the Ollama HTTP API (`localhost:11434`). Qwen3 has a "thinking" mode that makes answers much slower on CPU: **disable thinking by default** (pass `"think": false` in the Ollama chat API request, or add `/no_think` to the prompt) and make it a config option so it can be turned on only for hard questions. Strip any `<think>...</think>` text from the output before showing it. Keep the model name in `core/config.py` so it is easy to swap.
4. Write `services/embeddings.py` with `embed(texts) -> vectors` using MiniLM.
5. Frontend: Vite + React + Tailwind with a single page that calls `/health` and shows the result.
6. Add a simple benchmark script that prints: LLM tokens/sec, embedding speed for 100 chunks, RAM usage. Save the numbers in `README.md` so we know the laptop's limits.

**Done when:**

- [ ] `GET /health` works and the frontend displays it
- [ ] `llm.generate("Say hi")` returns text from the local model
- [ ] `embed(["hello"])` returns a vector
- [ ] Benchmark numbers are saved

---

## PHASE 1 — Document Ingestion + Related Paper Finder (Feature 1)

**Goal:** Upload a document, get a list of related papers printed in the UI.

Tasks:

1. `services/parser.py`: extract text from PDF/DOCX/TXT; clean it; split into chunks (~300 words, 50 overlap).
2. `POST /upload`: save file, parse, embed chunks, store in ChromaDB collection `user_docs`.
3. Extract keywords/topic: ask the local LLM for the title/topic + 5 search queries (keep prompt short, ask for JSON).
4. `services/retriever.py`: query arXiv + OpenAlex (and Semantic Scholar if rate limits allow) with those queries; return title, authors, year, abstract, URL. Handle timeouts and rate limits gracefully; cache results in SQLite.
5. Rank the fetched papers by cosine similarity between the document embedding and each abstract embedding; return the top 10.
6. `POST /related` + frontend page: upload box → list of related papers with title, year, similarity score, link.
7. Tests for parser, chunker, and ranking.

**Done when:**

- [ ] A real PDF upload returns 10 sensible related papers with links
- [ ] Results are cached, so a repeated query is instant
- [ ] Tests pass

---

## PHASE 2 — Plagiarism / Similarity Checker (Feature 2)

**Goal:** Upload a document and get a similarity report highlighting suspicious passages.

Tasks:

1. Build a **reference corpus** at check time: use Phase 1 retriever to fetch related papers, download open-access full texts or abstracts where available (arXiv PDFs are free), chunk and embed them into a `reference_docs` collection.
2. **Exact/near-copy detection:** word n-gram shingling (n=5) + MinHash (`datasketch`) to catch copy-paste; `rapidfuzz` to confirm.
3. **Paraphrase detection:** embedding similarity per chunk against the reference corpus; flag chunks above a threshold (start at 0.85, make it configurable).
4. Output a report: overall similarity %, list of flagged chunks with matched source (title + URL), type (exact / paraphrase), and score.
5. **AI-written-text indicator:** compute a perplexity-based score with a small local model and optionally an open-source HF detector. Present it as an **indicative signal only**, with a clear disclaimer in the UI that AI-text detection is unreliable and must not be treated as proof.
6. Frontend: show the document with flagged passages highlighted, a sidebar with sources, and the overall score.
7. Tests with: a copied paragraph, a paraphrased paragraph, and an original paragraph.

**Done when:**

- [ ] Copied text is flagged as exact match with the correct source
- [ ] Paraphrased text is flagged as paraphrase
- [ ] Original text is mostly not flagged
- [ ] Report page works end-to-end on the laptop without freezing (process in a background task with a progress indicator)

---

## PHASE 3 — Q&A / Chat with Papers (Feature 3)

**Goal:** Ask questions, get answers grounded in the uploaded document + related papers, with citations.

Tasks:

1. RAG pipeline: embed the question → retrieve top-k chunks from `user_docs` and `reference_docs` → build a prompt with the chunks → local LLM answers.
2. Prompt rule: answer ONLY from the provided context; if not found, say so; cite as `[Source: title, chunk id]`.
3. `POST /chat` with streaming responses (Server-Sent Events) so the UI feels fast on CPU.
4. Frontend chat UI with a conversation history, a source panel, and a toggle: "only my document" vs "include related papers".
5. Keep the context small (3–5 chunks) to stay fast on CPU.

**Done when:**

- [ ] Answers cite real chunks
- [ ] Out-of-scope questions get "not found in the documents"
- [ ] Streaming works in the UI

---

## PHASE 4 — Polish & Showcase

1. Unified UI with 3 tabs: Find Papers, Check Plagiarism, Ask Questions.
2. Settings page: choose model, similarity threshold.
3. Error handling, loading states, empty states.
4. README with screenshots, architecture diagram, setup steps, and known limitations (CPU speed, AI-detection accuracy).
5. Docker Compose (optional) and a short demo script for presentation.
6. Optional improvements: a research-gap analyzer (summarize limitations across the top papers), a export-report-to-PDF feature.

**Done when:** a fresh clone can be set up by following the README only.

---

## Known Limitations (put these in README)

- CPU-only inference is slow (even `qwen3:4b` may take several seconds per answer); small models give simpler answers.
- Plagiarism checking only covers the papers we can fetch from free sources, not the whole internet.
- AI-text detection is probabilistic and can give false positives; treat as a hint.
- Free APIs have rate limits.
