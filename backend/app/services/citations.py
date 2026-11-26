"""Conservative citation matching and evidence-style claim prompts."""
from __future__ import annotations

import re

_REFERENCE_HEADING = re.compile(r"(?im)^\s*(?:references|bibliography|works cited|literature cited)\s*:?\s*$")
_YEAR = re.compile(r"\b(?:19|20)\d{2}[a-z]?\b", re.IGNORECASE)
_NUMERIC_CITE = re.compile(r"\[(\d+(?:\s*[,;–-]\s*\d+)*)\]")
_AUTHOR_YEAR = re.compile(r"\(([^()]{1,100}?\b(?:19|20)\d{2}[a-z]?(?:\s*[,;][^()]*)?)\)", re.IGNORECASE)
_NARRATIVE_YEAR = re.compile(r"\b([A-Z][A-Za-z'’-]+)(?:\s+et\s+al\.)?\s*\(((?:19|20)\d{2}[a-z]?)\)")
_CLAIM_CUES = re.compile(r"\b(?:studies? (?:show|find|demonstrate|suggest)|research (?:shows|finds|indicates|demonstrates)|evidence (?:shows|suggests|indicates)|has been shown|significantly (?:increased|reduced|improved|affects?)|according to|reported that)\b|\b\d+(?:\.\d+)?\s*%", re.IGNORECASE)
_CITATION_MARKER = re.compile(r"\[[0-9,;\s–-]+\]|\([^()]*\b(?:19|20)\d{2}[a-z]?[^()]*\)|\b[A-Z][A-Za-z'’-]+(?:\s+et\s+al\.)?\s*\((?:19|20)\d{2}[a-z]?\)")


def analyze_citations(text: str) -> dict:
    heading = _REFERENCE_HEADING.search(text)
    body = text[:heading.start()] if heading else text
    references_text = text[heading.end():] if heading else ""
    reference_offset = heading.end() if heading else len(text)
    refs = []
    for index, line in enumerate((line.strip() for line in references_text.splitlines()), start=1):
        if not line:
            continue
        number_match = re.match(r"\s*\[(\d+)\]|\s*(\d+)[.)]\s+", line)
        year_match = _YEAR.search(line)
        author_match = re.search(r"[A-Z][A-Za-z'’-]+", line)
        number = int(number_match.group(1) or number_match.group(2)) if number_match else index
        refs.append({"number": number, "year": year_match.group(0).lower() if year_match else None, "author": author_match.group(0).lower() if author_match else None, "text": line})

    issues = []
    citations = []
    for match in _NUMERIC_CITE.finditer(body):
        for number in re.findall(r"\d+", match.group(1)):
            citations.append({"kind": "numeric", "key": number, "start": match.start(), "end": match.end()})
            if not any(ref["number"] == int(number) for ref in refs):
                issues.append({"id": f"citation-missing-{match.start()}-{number}", "category": "Citation", "severity": "warning", "message": f"Citation [{number}] has no matching numbered reference entry.", "start": match.start(), "end": match.end(), "section_id": None, "suggestion": "Add the matching reference or correct the citation number."})

    author_year_matches = [(match, "parenthetical") for match in _AUTHOR_YEAR.finditer(body)] + [(match, "narrative") for match in _NARRATIVE_YEAR.finditer(body)]
    for match, kind in author_year_matches:
        citation_text = match.group(1) if kind == "parenthetical" else f"{match.group(1)} {match.group(2)}"
        year_match = _YEAR.search(citation_text)
        author_match = re.search(r"[A-Z][A-Za-z'’-]+", citation_text)
        year = year_match.group(0).lower() if year_match else None
        author = author_match.group(0).lower() if author_match else None
        citations.append({"kind": "author-year", "key": f"{author or '?'} {year or '?'}", "start": match.start(), "end": match.end()})
        if not any(ref.get("year") == year and (not author or (ref.get("author") or "").startswith(author)) for ref in refs):
            issues.append({"id": f"citation-unmatched-{match.start()}", "category": "Citation", "severity": "warning", "message": f"In-text citation {match.group(0)} was not matched to a reference entry.", "start": match.start(), "end": match.end(), "section_id": None, "suggestion": "Check author and year consistency or add the full reference."})

    for sentence_match in re.finditer(r"[^.!?]+[.!?]", body):
        sentence = sentence_match.group().strip()
        if not _CLAIM_CUES.search(sentence) or _CITATION_MARKER.search(sentence):
            continue
        start = sentence_match.start() + len(sentence_match.group()) - len(sentence_match.group().lstrip())
        issues.append({"id": f"claim-source-{start}", "category": "Evidence", "severity": "info", "message": "This evidence-style statement may need a source citation.", "start": start, "end": sentence_match.end(), "section_id": None, "suggestion": "Verify the claim and cite the supporting source. This check cannot determine whether a claim is true."})

    return {"citations": citations, "references": refs, "reference_list_found": bool(heading), "issues": issues, "reference_list_start": reference_offset}
