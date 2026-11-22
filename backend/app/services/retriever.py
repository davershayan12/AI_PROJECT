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
            return json.loads(row[0])
    except Exception:
        pass
    return None


def _set_cache(query: str, papers: list[dict]):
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


def fetch_papers_from_arxiv(query: str, max_results: int = 5) -> list[dict]:
    """Query arXiv API and parse Atom XML response."""
    cached = _get_cached(f"arxiv:{query}")
    if cached is not None:
        return cached

    url = f"http://export.arxiv.org/api/query?search_query=all:{httpx.QueryParams({'q': query}).get('q')}&max_results={max_results}"
    papers = []
    try:
        with httpx.Client(timeout=10.0, follow_redirects=True) as client:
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
                    url_str = id_el.text.strip() if id_el is not None and id_el.text else ""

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
                        "source": "arXiv"
                    })
    except Exception:
        pass

    _set_cache(f"arxiv:{query}", papers)
    return papers


def fetch_papers_from_openalex(query: str, max_results: int = 5) -> list[dict]:
    """Query OpenAlex API for works."""
    cached = _get_cached(f"openalex:{query}")
    if cached is not None:
        return cached

    url = f"https://api.openalex.org/works?search={httpx.QueryParams({'q': query}).get('q')}&per_page={max_results}"
    papers = []
    try:
        with httpx.Client(timeout=10.0, follow_redirects=True) as client:
            resp = client.get(url, headers={"User-Agent": "ResearchRadar/1.0 (Student Project)"})
            if resp.status_code == 200:
                data = resp.json()
                for work in data.get("results", []):
                    title = work.get("title", "Untitled")
                    publication_year = str(work.get("publication_year", "2024"))
                    doi_url = work.get("doi") or work.get("id") or ""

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
                        "url": doi_url,
                        "source": "OpenAlex"
                    })
    except Exception:
        pass

    _set_cache(f"openalex:{query}", papers)
    return papers


def fetch_papers(queries: list[str]) -> list[dict]:
    """Fetch papers across queries from arXiv and OpenAlex, deduplicating by title."""
    seen_titles = set()
    all_papers = []

    for q in queries:
        if not q:
            continue
        # Fetch from arXiv and OpenAlex
        arxiv_results = fetch_papers_from_arxiv(q, max_results=3)
        openalex_results = fetch_papers_from_openalex(q, max_results=3)

        for p in arxiv_results + openalex_results:
            t_lower = p["title"].lower()
            if t_lower not in seen_titles:
                seen_titles.add(t_lower)
                all_papers.append(p)

    return all_papers
