"""Lightweight academic-paper structure detection."""
from __future__ import annotations

import re

_HEADING_PATTERNS = [
    ("abstract", r"abstract|summary"),
    ("introduction", r"introduction|background"),
    ("methods", r"method(?:s|ology)?|materials\s+and\s+methods|experimental\s+setup"),
    ("results", r"results|findings|observations"),
    ("discussion", r"discussion|analysis"),
    ("conclusion", r"conclusions?|summary\s+and\s+future\s+work"),
    ("references", r"references|bibliography|works\s+cited|literature\s+cited"),
]
_REQUIRED = ("introduction", "methods", "results", "discussion", "conclusion", "references")
_SHORT_LIMITS = {"abstract": 80, "introduction": 120, "methods": 100, "results": 100, "discussion": 100, "conclusion": 50, "references": 20}


def detect_sections(text: str) -> dict:
    """Find common research sections and report absent or unusually short sections."""
    lines = text.splitlines()
    headings: list[tuple[int, int, str, str]] = []
    for line_index, line in enumerate(lines):
        candidate = re.sub(r"^\s*(?:\d+(?:\.\d+)*[.)]?\s*)", "", line).strip().strip("#*: ")
        if not candidate or len(candidate.split()) > 8:
            continue
        for section_id, pattern in _HEADING_PATTERNS:
            if re.fullmatch(pattern, candidate, flags=re.IGNORECASE):
                char_offset = sum(len(part) + 1 for part in lines[:line_index])
                label_offset = max(0, line.lower().find(candidate.lower()))
                headings.append((char_offset, char_offset + label_offset + len(candidate), section_id, candidate))
                break

    # Text extracted from PDFs can have collapsed newlines. Recover headings that
    # remain clearly delimited by sentence punctuation or section numbering.
    if len(headings) < 2 and len(lines) <= 2:
        for section_id, pattern in _HEADING_PATTERNS:
            candidates = re.finditer(rf"(?<![A-Za-z])(?:\d+(?:\.\d+)*[.)]?\s+)?({pattern})(?=\s|[.:])", text, re.IGNORECASE)
            for match in candidates:
                prefix = text[match.start():match.start(1)]
                before = text[:match.start()].rstrip()
                looks_like_heading = match.group(1)[:1].isupper() and (bool(re.search(r"\d", prefix)) or not before or before[-1] in ".!?;:\n")
                if looks_like_heading and all(item[2] != section_id for item in headings):
                    headings.append((match.start(), match.end(1), section_id, match.group(1)))
                    break
        headings.sort(key=lambda item: item[0])

    sections = []
    for index, (start, heading_end, section_id, label) in enumerate(headings):
        end = headings[index + 1][0] if index + 1 < len(headings) else len(text)
        body_start = min(len(text), heading_end)
        body_fragment = text[body_start:end]
        trim_left = len(body_fragment) - len(body_fragment.lstrip(" \t\r\n:.-"))
        body_start += trim_left
        body = body_fragment[trim_left:].rstrip()
        word_count = len(body.split())
        sections.append({"id": section_id, "name": label.title(), "start": start, "end": end, "body_start": body_start, "word_count": word_count, "text": body})

    issues = []
    found = {section["id"] for section in sections}
    for section_id in _REQUIRED:
        if section_id not in found:
            issues.append({"id": f"structure-missing-{section_id}", "category": "Structure", "severity": "warning", "message": f"No {section_id.title()} section heading was detected.", "start": 0, "end": 0, "section_id": section_id, "suggestion": "Add this section if it is required by your assignment or target journal."})
    for section in sections:
        minimum = _SHORT_LIMITS.get(section["id"], 0)
        if section["word_count"] < minimum:
            issues.append({"id": f"structure-short-{section['id']}", "category": "Structure", "severity": "info", "message": f"{section['name']} is short ({section['word_count']} words; a rough guide is {minimum}+).", "start": section["start"], "end": section["end"], "section_id": section["id"], "suggestion": "Check whether the section contains enough detail for your research question and assignment."})

    if not sections:
        sections = [{"id": "document", "name": "Document", "start": 0, "end": len(text), "body_start": 0, "word_count": len(text.split()), "text": text}]
    return {"sections": sections, "issues": issues}
