"""Mask identifying context in the Development copy of the published article.

The original published edition is retained. These edits are public reading
transformations, not a claim that the preserved article used anonymous wording.
"""
from copy import deepcopy
import re
from urllib.parse import urlparse


ARTICLE_REPRESENTATION = (
    "Public reading with institutional names, degree labels and identifying "
    "institutional source links masked. The separate published edition retains "
    "its original wording and references."
)


def public_article(blocks):
    result = deepcopy(blocks)
    for block in result:
        text = block.get("text", "")
        text = text.replace("at KU Leuven", "at my previous institution")
        text = re.sub(r"\bUniversity of Oxford\b|\bOxford University\b|\bOxford\b", "[institution]", text)
        text = re.sub(r"\bKU Leuven\b", "[previous institution]", text)
        text = re.sub(r"\ban MSt\b", "a master’s dissertation", text)
        text = re.sub(r"\bMSt\b", "master’s dissertation", text)
        text = re.sub(r"\bDPhil\b", "doctorate", text)
        block["text"] = text
        links = []
        for link in block.get("links", []):
            host = (urlparse(link.get("url", "")).hostname or "").lower()
            if host == "ox.ac.uk" or host.endswith(".ox.ac.uk"):
                continue
            links.append(link)
        block["links"] = links
    return result
