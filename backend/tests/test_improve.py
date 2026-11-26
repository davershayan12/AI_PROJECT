from app.services.language import analyze_language
from app.services.reviewer import _parse_review
from app.services.structure import detect_sections
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


GOOD_PARAGRAPH = (
    "We measured soil moisture at three sites over six weeks. We stored readings at the end of each day. "
    "Rainfall explained most of the changes, while shaded plots remained wetter. These observations support the revised irrigation schedule."
)

BAD_PARAGRAPH = (
    "The results were analyzed by the team after several additional measurements were collected across the study area, "
    "and the pattern was compared with previous reports because the first estimate was considered unreliable, "
    "which means the final interpretation requires careful review by readers."
)


def test_good_paragraph_avoids_long_sentence_and_passive_flags():
    result = analyze_language(GOOD_PARAGRAPH)
    rule_categories = {item["category"] for item in result["issues"]}
    assert "Sentence length" not in rule_categories
    assert "Voice" not in rule_categories


def test_bad_paragraph_gets_long_sentence_and_passive_flags():
    result = analyze_language(BAD_PARAGRAPH)
    rule_categories = {item["category"] for item in result["issues"]}
    assert "Sentence length" in rule_categories
    assert "Voice" in rule_categories


def test_section_detection_reports_missing_sections():
    result = detect_sections("Introduction\nA short opening paragraph.")
    assert any(item["id"] == "introduction" for item in result["sections"])
    assert any("Methods" in item["message"] for item in result["issues"])


def test_reviewer_strips_think_tags_and_validates_json_fields():
    raw = '<think>internal reasoning</think>{"clarity":8,"logic":7,"evidence":6,"clarity_feedback":"Clear.","logic_feedback":"Follows.","evidence_feedback":"Add a source.","suggestions":[]}'
    parsed = _parse_review(raw)
    assert parsed["clarity"] == 8
    assert parsed["suggestions"] == []


def test_improve_job_exposes_progress_and_result(monkeypatch):
    def fake_analyze(text, progress, on_rewrite):
        progress("review", "Reviewing Introduction", 70)
        on_rewrite({"id": "rewrite-1", "status": "suggested", "after": "Improved paragraph"})
        return {"overall_score": 8.1, "sections": [], "issues": [], "rewrites": [], "disclaimer": "Suggestions are hints."}

    monkeypatch.setattr("app.routers.improve.analyze_document", fake_analyze)
    started = client.post("/api/improve", json={"text": GOOD_PARAGRAPH})
    assert started.status_code == 200
    job_id = started.json()["job_id"]
    completed = client.get(f"/api/improve/{job_id}")
    assert completed.status_code == 200
    assert completed.json()["status"] == "completed"
    assert completed.json()["result"]["overall_score"] == 8.1
    assert completed.json()["rewrites"][0]["after"] == "Improved paragraph"


def test_docx_export_returns_word_document():
    response = client.post("/api/improve/export-docx", json={"text": GOOD_PARAGRAPH, "filename": "sample-improved.docx"})
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/vnd.openxmlformats-officedocument.wordprocessingml.document")
    assert response.content[:2] == b"PK"
