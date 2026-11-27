"""Orchestrate structure, language, citations and local section reviews."""
from __future__ import annotations

import re
import uuid

from app.services.citations import analyze_citations
from app.services.language import analyze_language
from app.services.reviewer import review_section
from app.services.rewriter import rewrite_paragraph
from app.services.structure import detect_sections


def _section_for_offset(sections: list[dict], offset: int) -> str | None:
    return next((section["id"] for section in sections if section["start"] <= offset <= section["end"]), None)


def _paragraphs(section: dict) -> list[dict]:
    content = section["text"]
    matches = list(re.finditer(r"\S(?:.*?\S)?(?=\n\s*\n|\Z)", content, flags=re.DOTALL))
    if not matches and content.strip():
        matches = [re.match(r"[\s\S]+", content)]
    paragraphs = []
    for index, match in enumerate(matches):
        if not match:
            continue
        value = match.group().strip()
        leading = len(match.group()) - len(match.group().lstrip())
        start = section["body_start"] + match.start() + leading
        if len(value.split()) >= 12:
            paragraphs.append({"id": f"{section['id']}-p{index + 1}", "start": start, "end": start + len(value), "text": value})
    return paragraphs


def analyze_document(text: str, progress=lambda *_: None, on_rewrite=lambda *_: None) -> dict:
    """Analyze one document and suggest edits to selected paragraphs only."""
    progress("structure", "Finding paper sections", 5)
    structure = detect_sections(text)
    sections = structure["sections"]
    issues = list(structure["issues"])

    progress("language", "Checking grammar, sentence length, and readability", 16)
    language_results = []
    language_statuses = set()
    for index, section in enumerate(sections):
        if section["id"] == "references":
            continue
        result = analyze_language(section["text"], section["body_start"], section["id"])
        language_results.append(result)
        language_statuses.add(result["language_tool_status"])
        issues.extend(result["issues"])
        progress("language", f"Checked {section['name']} ({index + 1}/{len(sections)})", min(30, 16 + int(14 * (index + 1) / max(1, len(sections)))))

    progress("citations", "Matching citations to the reference list", 33)
    citation_result = analyze_citations(text)
    for issue in citation_result["issues"]:
        issue["section_id"] = _section_for_offset(sections, issue["start"])
    issues.extend(citation_result["issues"])

    reviews = {}
    review_errors = []
    reviewable = [section for section in sections if section["id"] != "references" and section["text"].strip()]
    for index, section in enumerate(reviewable):
        percent = 37 + int(35 * index / max(1, len(reviewable)))
        progress("review", f"Reviewing {section['name']} ({index + 1}/{len(reviewable)}) with qwen3:4b", percent)
        try:
            reviews[section["id"]] = review_section(section["name"], section["text"])
        except Exception as error:
            review_errors.append(f"{section['name']}: {str(error)[:240]}")

    section_results = []
    section_scores = {}
    for section in sections:
        section_issues = [item for item in issues if item.get("section_id") == section["id"]]
        rule_score = max(1.0, 10.0 - 0.4 * len(section_issues))
        review = reviews.get(section["id"])
        if review:
            model_score = (review["clarity"] + review["logic"] + review["evidence"]) / 3
            score = 0.75 * model_score + 0.25 * rule_score
        else:
            model_score = None
            score = rule_score
        section_scores[section["id"]] = round(score, 1)
        section_results.append({"id": section["id"], "name": section["name"], "start": section["start"], "end": section["end"], "body_start": section["body_start"], "word_count": section["word_count"], "score": round(score, 1), "rule_score": round(rule_score, 1), "review_score": round(model_score, 1) if model_score is not None else None, "clarity": review.get("clarity") if review else None, "logic": review.get("logic") if review else None, "evidence": review.get("evidence") if review else None, "feedback": {"clarity": review.get("clarity_feedback"), "logic": review.get("logic_feedback"), "evidence": review.get("evidence_feedback")} if review else None, "review_status": "complete" if review else "unavailable"})
    rewrites = []
    weak_paragraphs = []
    paragraph_count = 0
    for section in sections:
        if section["id"] == "references":
            continue
        for paragraph in _paragraphs(section):
            paragraph_count += 1
            local_issues = [item for item in issues if item.get("section_id") == section["id"] and item.get("start", 0) < paragraph["end"] and item.get("end", 0) > paragraph["start"]]
            section_weak = section_scores.get(section["id"], 10) < 7.0
            if not local_issues and not section_weak:
                continue
            weak_paragraphs.append((section, paragraph, local_issues))

    # Keep the edited draft focused: never rewrite every paragraph in a paper.
    max_edits = max(1, min(8, (paragraph_count + 3) // 4))
    weak_paragraphs.sort(key=lambda item: (len(item[2]), section_scores.get(item[0]["id"], 10)), reverse=True)
    weak_paragraphs = weak_paragraphs[:max_edits]

    for index, (section, paragraph, local_issues) in enumerate(weak_paragraphs):
        progress("rewrite", f"Qwen is editing paragraph {index + 1} of {len(weak_paragraphs)}", min(94, 74 + int(20 * index / max(1, len(weak_paragraphs)))))
        reason = "; ".join(dict.fromkeys(item["message"] for item in local_issues[:3])) or "Section review identified clarity or reasoning concerns"
        rewrite_item = {"id": f"rewrite-{paragraph['id']}", "paragraph_id": paragraph["id"], "section_id": section["id"], "section_name": section["name"], "start": paragraph["start"], "end": paragraph["end"], "before": paragraph["text"], "after": "", "reason": reason, "status": "editing"}
        rewrites.append(rewrite_item)
        on_rewrite(dict(rewrite_item))
        try:
            after = rewrite_paragraph(
                paragraph["text"],
                reason,
                on_delta=lambda partial: on_rewrite({**rewrite_item, "after": partial, "status": "editing"}),
            )
            rewrite_item.update({"after": after, "status": "applied"})
        except Exception as error:
            rewrite_item.update({"after": "", "status": "failed", "error": str(error)[:200]})
        on_rewrite(dict(rewrite_item))

    if weak_paragraphs and not any(item["status"] == "applied" and item["after"] for item in rewrites):
        failures = [item.get("error", "Unknown rewrite error") for item in rewrites if item["status"] == "failed"]
        detail = "; ".join(dict.fromkeys(failures)) or "No paragraph was eligible for editing."
        raise RuntimeError(f"Qwen review finished, but no paragraph edit was applied: {detail}")

    total_words = sum(max(1, item["word_count"]) for item in section_results)
    overall_score = sum(item["score"] * max(1, item["word_count"]) for item in section_results) / max(1, total_words)
    progress("complete", "Qwen edits complete", 100)
    return {
        "id": str(uuid.uuid4()),
        "status": "completed",
        "overall_score": round(overall_score, 1),
        "score_basis": "Section scores combine the local model review (when available) with a rule-based issue count. They are guidance, not a grade.",
        "sections": section_results,
        "issues": sorted(issues, key=lambda item: (item.get("start", 0), item.get("end", 0))),
        "rewrites": rewrites,
        "readability": [result["readability"] for result in language_results],
        "language_tool_status": sorted(language_statuses),
        "citation_summary": {"in_text_citations": len(citation_result["citations"]), "reference_entries": len(citation_result["references"]), "reference_list_found": citation_result["reference_list_found"]},
        "reviewer_status": "available" if reviews else "unavailable",
        "reviewer_errors": review_errors,
        "disclaimer": "Qwen edits are added to a separate draft. The source document is preserved unchanged."
    }
