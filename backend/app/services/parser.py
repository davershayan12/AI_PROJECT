import os
import re
import fitz  # PyMuPDF
from docx import Document


def extract_text_from_string(text: str) -> str:
    """Clean whitespace and formatting from raw text."""
    if not text:
        return ""
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r" *\n *", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def extract_text(file_path: str, filename: str) -> str:
    """Extract text from PDF, DOCX, or TXT files."""
    ext = filename.lower().split(".")[-1]
    text = ""

    if ext == "pdf":
        try:
            doc = fitz.open(file_path)
            for page in doc:
                text += page.get_text() + "\n"
            doc.close()
        except Exception as e:
            raise ValueError(f"Failed to parse PDF file: {e}")
    elif ext == "docx":
        try:
            doc = Document(file_path)
            for para in doc.paragraphs:
                if para.text:
                    text += para.text + "\n"
        except Exception as e:
            raise ValueError(f"Failed to parse DOCX file: {e}")
    elif ext == "txt":
        try:
            with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                text = f.read()
        except Exception as e:
            raise ValueError(f"Failed to read TXT file: {e}")
    else:
        raise ValueError(f"Unsupported file extension: .{ext}. Use PDF, DOCX, or TXT.")

    return extract_text_from_string(text)


def chunk_text(text: str, chunk_size: int = 300, overlap: int = 50) -> list[str]:
    """Split text into overlapping word chunks."""
    if not text:
        return []
    words = text.split()
    if not words:
        return []

    chunks = []
    start = 0
    while start < len(words):
        end = start + chunk_size
        chunk_words = words[start:end]
        chunks.append(" ".join(chunk_words))
        if end >= len(words):
            break
        start += chunk_size - overlap

    return chunks
