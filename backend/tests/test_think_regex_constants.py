import inspect


def test_llm_source_has_no_invisible_characters():
    """The think-tag handling must not depend on invisible unicode characters."""
    from app.services import llm

    source = inspect.getsource(llm)
    bad = []
    for lineno, line in enumerate(source.splitlines(), 1):
        if "think" in line.lower():
            for ch in line:
                if ord(ch) > 127:
                    bad.append((lineno, hex(ord(ch)), repr(ch)))
    assert not bad, f"Found non-ASCII characters on think-related lines: {bad}"


def test_strip_thinking_tags_with_real_tags():
    """A real <think>...</think> block from a qwen3 answer must be removed."""
    from app.services.llm import strip_thinking_tags

    lt = chr(60)
    gt = chr(62)
    slash = chr(47)
    open_tag = lt + "think" + gt
    close_tag = lt + slash + "think" + gt
    raw = f"{open_tag}\nThe user wants one word.\n{close_tag}\nhi"
    assert strip_thinking_tags(raw) == "hi"


def test_strip_unclosed_think_at_start():
    """If qwen3 leaks an unclosed <think> block at the start, it is stripped."""
    from app.services.llm import strip_thinking_tags

    lt = chr(60)
    gt = chr(62)
    open_tag = lt + "think" + gt
    raw = f"{open_tag}\nreasoning cut off..."
    assert strip_thinking_tags(raw) == ""
