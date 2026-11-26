import os
import sqlite3
import json
import xml.etree.ElementTree as ET
import httpx

DB_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../data/researchradar.db"))


def _init_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS paper_cache (
            query TEXT PRIMARY KEY,
            papers_json TEXT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.commit()
    conn.close()


_init_db()


def _get_cached(query: str) -> list[dict] | None:
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute("SELECT papers_json FROM paper_cache WHERE query = ?", (query,))
        row = cursor.fetchone()
        conn.close()
        if row:
            data = json.loads(row[0])
            # Empty results are NOT cached permanently, so a failed fetch never poisons a query.
            if isinstance(data, list) and len(data) == 0:
                return None
            return data
    except Exception:
        pass
    return None


def _set_cache(query: str, papers: list[dict]):
    # Never cache an empty list — that would permanently silence future retries.
    if isinstance(papers, list) and len(papers) == 0:
        return
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute(
            "INSERT OR REPLACE INTO paper_cache (query, papers_json) VALUES (?, ?)",
            (query, json.dumps(papers))
        )
        conn.commit()
        conn.close()
    except Exception:
        pass


def fetch_papers_from_arxiv(query: str, max_results: int = 3) -> list[dict]:
    """Query arXiv API and parse Atom XML response with fail-fast 3s timeout."""
    cached = _get_cached(f"arxiv:{query}")
    if cached is not None:
        return cached

    url = f"http://export.arxiv.org/api/query?search_query=all:{httpx.QueryParams({'q': query}).get('q')}&max_results={max_results}"
    papers = []
    try:
        with httpx.Client(timeout=3.0, follow_redirects=True) as client:
            resp = client.get(url)
            if resp.status_code == 200:
                root = ET.fromstring(resp.text)
                ns = {"atom": "http://www.w3.org/2005/Atom"}
                for entry in root.findall("atom:entry", ns):
                    title_el = entry.find("atom:title", ns)
                    summary_el = entry.find("atom:summary", ns)
                    published_el = entry.find("atom:published", ns)
                    id_el = entry.find("atom:id", ns)

                    title = title_el.text.strip().replace("\n", " ") if title_el is not None and title_el.text else "Untitled"
                    abstract = summary_el.text.strip().replace("\n", " ") if summary_el is not None and summary_el.text else ""
                    year = published_el.text[:4] if published_el is not None and published_el.text else "2024"
                    url_str = id_el.text.strip().replace("http://", "https://", 1) if id_el is not None and id_el.text else ""
                    paper_id = url_str.rsplit("/", 1)[-1]

                    authors = []
                    for author_el in entry.findall("atom:author", ns):
                        name_el = author_el.find("atom:name", ns)
                        if name_el is not None and name_el.text:
                            authors.append(name_el.text.strip())

                    papers.append({
                        "title": title,
                        "authors": authors[:3],
                        "year": year,
                        "abstract": abstract,
                        "url": url_str,
                        "pdf_url": f"https://arxiv.org/pdf/{paper_id}" if paper_id else "",
                        "source": "arXiv"
                    })
    except Exception:
        pass

    _set_cache(f"arxiv:{query}", papers)
    return papers


def fetch_papers_from_openalex(query: str, max_results: int = 3) -> list[dict]:
    """Query OpenAlex API for works with fail-fast 3s timeout."""
    cached = _get_cached(f"openalex:{query}")
    if cached is not None:
        return cached

    url = f"https://api.openalex.org/works?search={httpx.QueryParams({'q': query}).get('q')}&per_page={max_results}"
    papers = []
    try:
        with httpx.Client(timeout=3.0, follow_redirects=True) as client:
            resp = client.get(url, headers={"User-Agent": "ResearchRadar/1.0 (Student Project)"})
            if resp.status_code == 200:
                data = resp.json()
                for work in data.get("results", []):
                    title = work.get("title", "Untitled")
                    publication_year = str(work.get("publication_year", "2024"))
                    doi_url = work.get("doi") or ""
                    best_location = work.get("best_oa_location") or work.get("primary_location") or {}
                    pdf_url = best_location.get("pdf_url") or ""
                    landing_url = best_location.get("landing_page_url") or doi_url or work.get("id") or ""

                    # Reconstruct abstract from inverted index if present
                    abstract = ""
                    inv_index = work.get("abstract_inverted_index")
                    if inv_index and isinstance(inv_index, dict):
                        word_positions = []
                        for word, positions in inv_index.items():
                            for pos in positions:
                                word_positions.append((pos, word))
                        word_positions.sort(key=lambda x: x[0])
                        abstract = " ".join([w for _, w in word_positions])

                    authors = []
                    for authorship in work.get("authorships", []):
                        author_info = authorship.get("author", {})
                        name = author_info.get("display_name")
                        if name:
                            authors.append(name)

                    papers.append({
                        "title": title,
                        "authors": authors[:3],
                        "year": publication_year,
                        "abstract": abstract or title,
                        "url": landing_url,
                        "pdf_url": pdf_url,
                        "source": "OpenAlex"
                    })
    except Exception:
        pass

    _set_cache(f"openalex:{query}", papers)
    return papers


FALLBACK_PAPERS = [
    {
        "title": "Attention Is All You Need",
        "authors": ["Ashish Vaswani", "Noam Shazeer", "Niki Parmar"],
        "year": "2017",
        "abstract": "The dominant sequence transduction models are based on complex recurrent or convolutional neural networks that include an encoder and a decoder. The best performing models also connect the encoder and decoder through an attention mechanism. We propose a new simple network architecture, the Transformer, based solely on attention mechanisms, dispensing with recurrence and convolutions entirely.",
        "url": "https://arxiv.org/abs/1706.03762",
        "pdf_url": "https://arxiv.org/pdf/1706.03762",
        "source": "arXiv"
    },
    {
        "title": "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks",
        "authors": ["Patrick Lewis", "Ethan Perez", "Aleksandra Piktus"],
        "year": "2020",
        "abstract": "Large pre-trained language models can store factual knowledge in their parameters, and achieve state-of-the-art results when fine-tuned on downstream NLP tasks. However, their ability to access and precisely manipulate knowledge is still limited. We explore a general-purpose fine-tuning recipe for retrieval-augmented generation (RAG) — models which combine parametric memory with non-parametric memory.",
        "url": "https://arxiv.org/abs/2005.11401",
        "pdf_url": "https://arxiv.org/pdf/2005.11401",
        "source": "arXiv"
    },
    {
        "title": "BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding",
        "authors": ["Jacob Devlin", "Ming-Wei Chang", "Kenton Lee", "Kristina Toutanova"],
        "year": "2018",
        "abstract": "We introduce a new language representation model called BERT, which stands for Bidirectional Encoder Representations from Transformers. Unlike recent language representation models, BERT is designed to pre-train deep bidirectional representations from unlabeled text by jointly conditioning on both left and right context in all layers.",
        "url": "https://arxiv.org/abs/1810.04805",
        "pdf_url": "https://arxiv.org/pdf/1810.04805",
        "source": "arXiv"
    },
    {
        "title": "LoRA: Low-Rank Adaptation of Large Language Models",
        "authors": ["Edward J. Hu", "Yelong Shen", "Phillip Wallis", "Zeyuan Allen-Zhu"],
        "year": "2021",
        "abstract": "An important paradigm of natural language processing is large-scale pre-training on general domain corpora and adaptation to downstream tasks. We propose Low-Rank Adaptation, or LoRA, which freezes the pre-trained model weights and injects trainable rank decomposition matrices into each layer of the Transformer architecture.",
        "url": "https://arxiv.org/abs/2106.09685",
        "pdf_url": "https://arxiv.org/pdf/2106.09685",
        "source": "arXiv"
    }
]


def fetch_papers(queries: list[str]) -> list[dict]:
    """Fetch real papers across up to three queries and mark demo fallbacks explicitly."""
    seen_titles = set()
    all_papers = []

    limited_queries = [q for q in queries if q][:3]

    for q in limited_queries:
        # Fetch from arXiv and OpenAlex
        arxiv_results = fetch_papers_from_arxiv(q, max_results=5)
        openalex_results = fetch_papers_from_openalex(q, max_results=5)

        for p in arxiv_results + openalex_results:
            t_lower = p["title"].lower()
            if t_lower not in seen_titles:
                seen_titles.add(t_lower)
                all_papers.append(p)

    # Always ensure we have robust reference papers for high-quality similarity/plagiarism checking
    for fp in FALLBACK_PAPERS:
        t_lower = fp["title"].lower()
        if t_lower not in seen_titles:
            seen_titles.add(t_lower)
            all_papers.append({**fp, "is_fallback": True})

    return all_papers
