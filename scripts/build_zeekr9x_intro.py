"""Refresh the first-screen assets and the matching Tilda HTML block."""
import argparse
import base64
import html
from pathlib import Path

MODEL = Path(__file__).resolve().parents[1] / "zeekr-9x"
ORIGIN = "https://dmitryiudin-web.github.io/zeekr-9x/"


def inline(source, marker, value):
    start = f"<!-- {marker} -->"
    end = f"<!-- /{marker} -->"
    if source.count(start) != 1 or source.count(end) != 1:
        raise ValueError(f"Expected one region for {marker}")
    before, _, previous = source.partition(start)
    _, _, after = previous.partition(end)
    return before + start + "\n" + value + "\n" + end + after


def build():
    index = MODEL / "index.html"
    source = index.read_text()
    photo = base64.b64encode((MODEL / "photos/exterior-mobile.webp").read_bytes()).decode()
    source = inline(source, "mobile photo", f'<source media="(max-width: 800px)" srcset="data:image/webp;base64,{photo}">')
    source = inline(source, "critical css", "<style>\n" + (MODEL / "review.css").read_text().rstrip() + "\n</style>")
    source = inline(source, "quote bridge", "<script>\n" + (MODEL / "review.js").read_text().rstrip() + "\n</script>")
    # srcdoc inherits the parent URL. Resolve the gallery and full-review links
    # against the real model directory, while the parent keeps the Tilda form.
    embedded = source.replace("<head>", f'<head><base href="{ORIGIN}">', 1)
    template = (MODEL / "tilda-frame.html.in").read_text()
    return {index: source, MODEL / "tilda-fragment.txt": template.replace("{{OVERVIEW}}", html.escape(embedded, quote=True).replace("\n", "&#10;"))}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    for path, content in build().items():
        if args.check:
            if not path.exists() or path.read_text() != content:
                parser.exit(1, f"Stale generated file: {path.name}\n")
        else:
            path.write_text(content)
