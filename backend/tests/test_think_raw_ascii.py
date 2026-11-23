def test_strip_with_programmatically_built_tags():
    """Build <think> and </think> from ASCII code points to avoid invisible chars."""
    from app.services.llm import strip_thinking_tags

    lt = chr(60)   # <
    gt = chr(62)   # >
    slash = chr(47)  # /
    open_tag = lt + "think" + gt
    close_tag = lt + slash + "think" + gt

    raw = open_tag + "\ninternal reasoning\n" + close_tag + "\nreal answer"
    result = strip_thinking_tags(raw)

    assert "internal reasoning" not in result, f"Thinking block leaked: {result!r}"
    assert "real answer" in result, f"Answer lost: {result!r}"


def test_strip_leaked_prefix_without_tags():
    """If a model leaks reasoning without tags, the cleaner must not crash."""
    from app.services.llm import strip_thinking_tags

    result = strip_thinking_tags("plain answer")
    assert result == "plain answer"
