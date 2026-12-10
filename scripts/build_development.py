#!/usr/bin/env python3
"""Build the additive development page from curated public inputs only."""
import argparse
from hashlib import sha256
import html
import json
from pathlib import Path

from development_analysis import analyze_development
from development_public import ARTICLE_REPRESENTATION, public_article
from development_statistics import analyze_statistics


ROOT = Path(__file__).resolve().parents[1]


def embedded_json(value):
    return (json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
            .replace("&", "\\u0026").replace("<", "\\u003c").replace(">", "\\u003e")
            .replace("\u2028", "\\u2028").replace("\u2029", "\\u2029"))


def static_fallback(data):
    escape = lambda value: html.escape(str(value), quote=True)
    counts = data["metrics"]["counts"]
    content = ["<section class=\"development-static\"><h2>Public development record</h2>",
               "<p>" + str(counts["all_messages"]) + " message records; " + str(counts["eligible_messages"])
               + " eligible for descriptive analysis. Readability edits and omissions are labelled.</p>",
               "<p>" + escape(data.get("editing_note", "")) + "</p>",
               "<p><a href=\"data/development-analysis.json\">Download the public analysis and source records</a></p>"]
    for message in data["messages"]:
        content.append("<details><summary>" + escape(message["id"]) + " · " + escape(message["actor"])
                       + " · " + escape(message.get("title", "Message")) + "</summary><p>"
                       + escape(message.get("representation", "")) + "</p><p>"
                       + escape(message["display_text"]).replace("\n", "<br>") + "</p></details>")
    content.append("</section>")
    return "\n".join(content)


def build(root=ROOT):
    root = Path(root)
    inputs = {"messages": root / "data/development-messages.json",
              "drafts": root / "data/development-drafts.json",
              "article": root / "site/data/research-record.json"}
    loaded = {key: json.loads(path.read_text(encoding="utf-8")) for key, path in inputs.items()}
    embeddings_path = root / "data/development-embeddings.json"
    embeddings = None
    if embeddings_path.exists():
        inputs["embeddings"] = embeddings_path
        embeddings = json.loads(embeddings_path.read_text(encoding="utf-8"))
    article = public_article(loaded["article"]["original_analysis"]["article"]["blocks"])
    data = analyze_development(loaded["messages"], loaded["drafts"], article, embeddings,
                               expected_message_ids=["B" + str(index).zfill(3) for index in range(1, 64)])
    data["article_representation"] = ARTICLE_REPRESENTATION
    data["metrics"]["statistics"] = analyze_statistics(
        data["messages"], data["codebook"], data["relations"],
        data["metrics"]["semantic"], embeddings)
    data["input_sha256"] = {key: sha256(path.read_bytes()).hexdigest() for key, path in inputs.items()}
    template = (root / "site/development-template.html").read_text(encoding="utf-8")
    marker = "<!--DEVELOPMENT_DATA-->"
    if template.count(marker) != 1:
        raise ValueError("Development template must contain exactly one data placeholder")
    page = template.replace(marker, '<script id="development-data" type="application/json">' + embedded_json(data) + '</script>')
    page = page.replace("<!--DEVELOPMENT_STATIC-->", static_fallback(data))
    output = root / "site/data/development-analysis.json"
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    (root / "site/development.html").write_text(page, encoding="utf-8")
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=ROOT, help="Repository root with curated public inputs")
    args = parser.parse_args()
    result = build(args.root)
    count = result["metrics"]["counts"]
    print("Built development edition: " + str(count["all_messages"]) + " records, "
          + str(count["eligible_messages"]) + " eligible; semantic embeddings "
          + ("verified" if result["metrics"]["semantic"]["available"] else "unavailable") + ".")


if __name__ == "__main__":
    main()
