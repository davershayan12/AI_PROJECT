"""Local language and readability checks for academic drafts."""
from __future__ import annotations

import re
import threading
import os
import glob
import subprocess
from pathlib import Path

_tool = None
_tool_attempted = False
_tool_error = None
_tool_lock = threading.Lock()
_PROJECT_ROOT = Path(__file__).resolve().parents[3]
os.environ.setdefault("LTP_PATH", str(_PROJECT_ROOT / "data" / "language_tool"))
os.environ.setdefault("NLTK_DATA", str(_PROJECT_ROOT / "data" / "nltk"))
_PASSIVE = re.compile(r"\b(?:am|is|are|was|were|be|been|being|get|gets|got)\s+(?:being\s+)?([a-z]+(?:ed|en)|known|shown|made|seen|done|built|found|given|taken|written|set|put|held|left|kept)\b", re.IGNORECASE)
_SENTENCE = re.compile(r"[^.!?]+(?:[.!?]+|$)")


def _configure_java() -> None:
    """Prefer a readable Java 17+ runtime; system PATH may point to a locked user install."""
    candidates = []
    configured = os.environ.get("LANGUAGETOOL_JAVA")
    if configured:
        candidates.append(Path(configured))
    program_files = Path(os.environ.get("ProgramFiles", r"C:\Program Files"))
    program_files_x86 = Path(os.environ.get("ProgramFiles(x86)", r"C:\Program Files (x86)"))
    candidates.extend(Path(item) for item in glob.glob(str(program_files / "Java" / "jdk*" / "bin" / "java.exe")))
    candidates.extend([program_files / "Common Files" / "Oracle" / "Java" / "javapath" / "java.exe", program_files_x86 / "Common Files" / "Oracle" / "Java" / "javapath" / "java.exe"])
    current_path_java = __import__("shutil").which("java")
    if current_path_java:
        candidates.append(Path(current_path_java))

    for candidate in candidates:
        try:
            if not candidate.is_file():
                continue
            result = subprocess.run([str(candidate), "-XshowSettings:properties", "-version"], capture_output=True, text=True, timeout=6)
            output = result.stdout + result.stderr
            home_match = re.search(r"java\.home\s*=\s*(.+)", output)
            version_match = re.search(r'java\.version\s*=\s*"?([\d.]+)', output)
            if result.returncode != 0 or not home_match or not version_match or int(version_match.group(1).split(".")[0]) < 17:
                continue
            java_home = Path(home_match.group(1).strip())
            security_file = java_home / "conf" / "security" / "java.security"
            with security_file.open("rb"):
                pass
            os.environ["JAVA_HOME"] = str(java_home)
            os.environ["PATH"] = str(candidate.parent) + os.pathsep + os.environ.get("PATH", "")
            return
        except Exception:
            continue


def _language_tool():
    global _tool, _tool_attempted, _tool_error
    if _tool_attempted:
        return _tool
    with _tool_lock:
        if _tool_attempted:
            return _tool
        _tool_attempted = True
        try:
            _configure_java()
            import language_tool_python
            _tool = language_tool_python.LanguageTool("en-US", config={"cacheSize": 128, "pipelineCaching": True})
        except Exception as error:
            _tool = None
            _tool_error = str(error)[:180]
    return _tool


def _readability(text: str) -> dict:
    try:
        import textstat
        return {
            "word_count": textstat.lexicon_count(text, removepunct=True),
            "sentence_count": textstat.sentence_count(text),
            "flesch_reading_ease": round(textstat.flesch_reading_ease(text), 1),
            "grade_level": round(textstat.flesch_kincaid_grade(text), 1),
            "method": "textstat"
        }
    except Exception:
        words = re.findall(r"\b[\w'-]+\b", text)
        sentences = [match.group().strip() for match in _SENTENCE.finditer(text) if match.group().strip()]
        return {"word_count": len(words), "sentence_count": len(sentences), "flesch_reading_ease": None, "grade_level": None, "method": "textstat unavailable"}


def analyze_language(text: str, base_offset: int = 0, section_id: str = "document") -> dict:
    """Run LanguageTool when installed and deterministic length/voice checks."""
    issues = []
    for sentence_match in _SENTENCE.finditer(text):
        sentence = sentence_match.group().strip()
        if not sentence:
            continue
        word_count = len(sentence.split())
        local_start = sentence_match.start() + (len(sentence_match.group()) - len(sentence_match.group().lstrip()))
        if word_count > 35:
            issues.append({"id": f"long-{base_offset + local_start}", "category": "Sentence length", "severity": "warning", "message": f"Long sentence ({word_count} words) may be hard to follow.", "start": base_offset + local_start, "end": base_offset + sentence_match.end(), "section_id": section_id, "suggestion": "Consider splitting this sentence while preserving the relationship between its ideas."})
    for match in _PASSIVE.finditer(text):
        issues.append({"id": f"passive-{base_offset + match.start()}", "category": "Voice", "severity": "info", "message": "Possible passive-voice construction.", "start": base_offset + match.start(), "end": base_offset + match.end(), "section_id": section_id, "suggestion": "If the actor matters, name it and consider an active construction. Passive voice can be appropriate in research writing."})

    tool = _language_tool()
    language_tool_status = "available" if tool else f"unavailable; deterministic checks still ran{': ' + _tool_error if _tool_error else ''}"
    if tool:
        try:
            for match in tool.check(text)[:80]:
                start = int(match.offset)
                end = start + max(1, int(match.error_length))
                replacements = getattr(match, "replacements", []) or []
                category_obj = getattr(match, "category", None)
                category = getattr(category_obj, "category_id", None) or "Grammar"
                rule = getattr(match, "rule_id", "")
                issues.append({"id": f"grammar-{base_offset + start}-{rule}", "category": category.title().replace("_", " "), "severity": "warning", "message": match.message, "start": base_offset + start, "end": base_offset + end, "section_id": section_id, "suggestion": f"Possible replacement: {', '.join(replacements[:3])}" if replacements else "Review this LanguageTool suggestion in context."})
        except Exception as error:
            language_tool_status = f"error: {str(error)[:160]}"

    return {"issues": sorted(issues, key=lambda item: item["start"]), "readability": _readability(text), "language_tool_status": language_tool_status}
