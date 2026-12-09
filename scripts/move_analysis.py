"""Validate supplied rhetorical-move coding and compute descriptive summaries.

Article passages and original conversation excerpts remain separate corpora.
Codes are interpretations supplied by the researcher/assistant, not predictions
made by this module. Selected sequence windows are not conversational transition
probabilities, and no learning or causal score is inferred.
"""
from copy import deepcopy
import hashlib
from itertools import combinations
import json
import re


REVIEW_STATUSES = {
    "proposed_by_assistant", "reviewed_by_author", "revised_by_author", "unresolved"
}
MOVE_BASES = {"recorded_move", "hypothetical_content"}
IDENTIFIER = re.compile(r"[A-Za-z][A-Za-z0-9_.-]*\Z")


def _text(value, label):
    if not isinstance(value, str) or not value.strip():
        raise ValueError("Missing or invalid " + label)
    if any(ord(char) < 32 and char not in "\n\r\t" for char in value):
        raise ValueError("Control character in " + label)
    return value


def _identifier(value, label):
    _text(value, label)
    if not IDENTIFIER.fullmatch(value):
        raise ValueError("Invalid identifier in " + label)
    return value


def _list(value, label):
    if not isinstance(value, list):
        raise ValueError(label + " must be a list")
    return value


def _object(value, label):
    if not isinstance(value, dict):
        raise ValueError(label + " must be an object")
    return value


def _review(value, label):
    if not isinstance(value, str) or value not in REVIEW_STATUSES:
        raise ValueError("Unknown review status in " + label)


def _metadata(value, label, scope=False):
    _object(value, label)
    version = value.get("version")
    if not ((type(version) is int and version == 1) or version == "0.1.0"):
        raise ValueError("Unsupported " + label + " version")
    _review(value.get("status"), label)
    if scope:
        _text(value.get("scope_note"), label + " scope note")


def _index(items, label):
    indexed = {}
    for item in _list(items, label):
        _object(item, label + " entry")
        identity = _identifier(item.get("id"), label + " ID")
        if identity in indexed:
            raise ValueError("Duplicate " + label + " ID: " + identity)
        indexed[identity] = item
    return indexed


def _codes(values, allowed, label):
    values = _list(values, label + " code_ids")
    if any(not isinstance(value, str) or value not in allowed for value in values):
        raise ValueError("Unknown code in " + label)
    if len(set(values)) != len(values):
        raise ValueError("Duplicate code in " + label)
    # Simultaneous labels form a set, never an invented within-move sequence.
    return sorted(values, key=allowed.get)


def _source_excerpts(inquiry):
    _object(inquiry, "inquiry sources")
    excerpts = _index(inquiry.get("excerpts"), "excerpt")
    messages, previous = {}, None
    for excerpt in excerpts.values():
        identity = excerpt["id"]
        message = _identifier(excerpt.get("message_id"), identity + " message")
        order, start, end = (excerpt.get(key) for key in ("order", "start", "end"))
        if (type(order) is not int or order < 0 or type(start) is not int
                or type(end) is not int or start < 0 or end <= start):
            raise ValueError("Invalid excerpt order or offsets: " + identity)
        if re.fullmatch(r"M\d+", message) and int(message[1:]) != order:
            raise ValueError("Message ID and order differ: " + identity)
        if excerpt.get("actor") not in ("human", "assistant"):
            raise ValueError("Unknown excerpt actor: " + identity)
        text = _text(excerpt.get("text"), identity + " source text")
        if len(text) != end - start:
            raise ValueError("Excerpt length and offsets differ: " + identity)
        _text(excerpt.get("display_text", text), identity + " display text")
        if "text_sha256" in excerpt:
            digest = hashlib.sha256(text.encode("utf-8")).hexdigest()
            if digest != excerpt["text_sha256"]:
                raise ValueError("Excerpt fingerprint differs: " + identity)
        bounds = (excerpt.get("source_message_start"), excerpt.get("source_message_end"))
        if any(bound is not None for bound in bounds):
            if (any(type(bound) is not int for bound in bounds)
                    or bounds[0] < 0 or bounds[1] <= bounds[0]
                    or end > bounds[1] - bounds[0]):
                raise ValueError("Invalid message bounds: " + identity)
        metadata = (order, excerpt["actor"], bounds, excerpt.get("message_sha256"))
        if message in messages and messages[message] != metadata:
            raise ValueError("Inconsistent message metadata: " + message)
        if any(other != message and details[0] == order for other, details in messages.items()):
            raise ValueError("Different messages share one order: " + identity)
        messages[message] = metadata
        if previous is not None:
            if (order, start) < (previous["order"], previous["start"]):
                raise ValueError("Source excerpts are not in recorded order")
            if message == previous["message_id"] and start < previous["end"]:
                raise ValueError("Source excerpts overlap: " + identity)
        previous = excerpt
    return excerpts


def _gap(previous, current):
    """Conservatively flag omitted/unknown source material between selections."""
    if previous is None:
        return current["start"] > 0
    if previous["message_id"] == current["message_id"]:
        return current["start"] != previous["end"]
    if current["order"] != previous["order"] + 1 or current["start"] != 0:
        return True
    first, last = previous.get("source_message_start"), previous.get("source_message_end")
    # Without the complete message extent, adjacency cannot be established.
    return first is None or last is None or previous["end"] != last - first


def _counts(records, codes, identity_key, ids_key):
    denominator = len(records)
    return [{"code_id": code, "count": len(hits), "denominator": denominator,
             "proportion": len(hits) / denominator if denominator else 0.0,
             ids_key: [item[identity_key] for item in hits]}
            for code in codes
            for hits in [[item for item in records if code in item["code_ids"]]]]


def _patterns(moves, episode_ids):
    """Count length-2/3 windows of selected recorded code sets per episode."""
    indexed = {}
    for episode_id in episode_ids:
        episode_moves = [move for move in moves if move["episode_id"] == episode_id]
        recorded = [(index, move) for index, move in enumerate(episode_moves)
                    if move["basis"] == "recorded_move"]
        for length in (2, 3):
            for offset in range(len(recorded) - length + 1):
                window = recorded[offset:offset + length]
                code_sets = tuple(tuple(move["code_ids"]) for _, move in window)
                # Empty code sets are retained as unclassified selected moves;
                # their presence must not invent direct adjacency of labels.
                gapped = any(index != previous_index + 1 or move["gap_before"]
                             for (previous_index, _), (index, move) in zip(window, window[1:]))
                pattern = indexed.setdefault(code_sets, {"code_sets": [list(codes) for codes in code_sets],
                                                        "length": length, "occurrences": []})
                pattern["occurrences"].append({"episode_id": episode_id,
                                               "move_ids": [move["id"] for _, move in window],
                                               "gapped": gapped})
    output = []
    for key in sorted(indexed, key=lambda item: (len(item), item)):
        item = indexed[key]
        digest = hashlib.sha256(json.dumps(item["code_sets"], separators=(",", ":")).encode()).hexdigest()[:16]
        episodes = sorted({occurrence["episode_id"] for occurrence in item["occurrences"]})
        output.append({"id": "pattern_" + digest, **item, "count": len(item["occurrences"]),
                       "episode_count": len(episodes), "episode_ids": episodes})
    return output


def analyze_moves(analysis, codebook, article_data, dialogue_data, inquiry):
    """Return reproducible source-linked summaries without writing or mutating."""
    _metadata(codebook, "move codebook")
    _metadata(article_data, "article move coding", scope=True)
    _metadata(dialogue_data, "dialogue move coding", scope=True)
    method = codebook.get("method")
    reference = None
    if isinstance(method, dict):
        for field in ("citation", "title", "doi", "adaptation"):
            _text(method.get(field), "move method " + field)
        for section in _list(method.get("sections"), "move method sections"):
            _text(section, "move method section")
        reference = deepcopy(method)
        method = method["adaptation"]
    else:
        method = _text(method, "move coding method")
    code_index = _index(codebook.get("codes"), "move code")
    if not code_index:
        raise ValueError("Empty move codebook")
    for code in code_index.values():
        for field in ("label", "definition", "inclusion", "exclusion"):
            _text(code.get(field), code["id"] + " " + field)
    code_order = {code: index for index, code in enumerate(code_index)}
    _object(analysis, "source analysis")
    source = _object(analysis.get("article"), "source article")
    all_blocks = _index(source.get("blocks"), "article block")
    body = {identity: block for identity, block in all_blocks.items()
            if not block.get("is_reference") and block.get("kind") != "heading"}
    for block in body.values():
        for field in ("kind", "section", "text"):
            _text(block.get(field), block["id"] + " " + field)
    article_records = _index(article_data.get("records"), "article move record")
    by_block = {}
    for record in article_records.values():
        identity = record["id"]
        block_id = _identifier(record.get("block_id"), identity + " block_id")
        if block_id not in body:
            raise ValueError("Unknown or excluded article passage: " + block_id)
        if block_id in by_block:
            raise ValueError("Duplicate article passage coding: " + block_id)
        codes = _codes(record.get("code_ids"), code_order, identity)
        _review(record.get("review_status"), identity)
        _text(record.get("rationale"), identity + " rationale")
        quote = _text(record.get("quote"), identity + " quote")
        block = body[block_id]
        if block["text"].find(quote) < 0 or block["text"].find(quote) != block["text"].rfind(quote):
            raise ValueError("Missing or ambiguous article quote: " + identity)
        start = block["text"].index(quote)
        by_block[block_id] = {**deepcopy(record), "code_ids": codes, "text": block["text"],
                              "section": block["section"],
                              "evidence": {"quote": quote, "start": start, "end": start + len(quote)}}
    if set(by_block) != set(body):
        raise ValueError("Article coding must cover every body passage; missing: "
                         + ", ".join(sorted(set(body) - set(by_block))))
    records = [by_block[block_id] for block_id in body]
    code_ids = list(code_index)
    binary_values = [[int(code in record["code_ids"]) for code in code_ids] for record in records]
    marginal_counts = {code: sum(row[column] for row in binary_values)
                       for column, code in enumerate(code_ids)}
    cooccurrences = []
    for first, second in combinations(code_index, 2):
        first_column, second_column = code_order[first], code_order[second]
        block_ids = [record["block_id"] for record, row in zip(records, binary_values)
                     if row[first_column] and row[second_column]]
        marginals = [marginal_counts[first], marginal_counts[second]]
        union_count = sum(marginals) - len(block_ids)
        cooccurrences.append({"code_ids": [first, second], "count": len(block_ids), "block_ids": block_ids,
                              "marginal_counts": marginals, "union_count": union_count,
                              "jaccard": len(block_ids) / union_count if union_count else None})
    sections = {}
    for record in records:
        section = sections.setdefault(record["section"], {"section": record["section"], "block_ids": [],
                                                           "counts": dict.fromkeys(code_index, 0)})
        section["block_ids"].append(record["block_id"])
        for code in record["code_ids"]:
            section["counts"][code] += 1
    for section in sections.values():
        section["denominator"] = len(section["block_ids"])
        section["proportions"] = {code: count / section["denominator"]
                                  for code, count in section["counts"].items()}

    excerpts = _source_excerpts(inquiry)
    episodes = _index(dialogue_data.get("episodes"), "dialogue episode")
    for episode in episodes.values():
        _text(episode.get("title"), episode["id"] + " title")
        if episode.get("coverage") != "selected_excerpts" or episode.get("complete") is not False:
            raise ValueError("Dialogue episodes must retain incomplete selected-excerpt coverage")
    move_index = _index(dialogue_data.get("moves"), "dialogue move")
    seen_excerpts, moves = set(), []
    for move in move_index.values():
        identity = move["id"]
        episode_id = _identifier(move.get("episode_id"), identity + " episode_id")
        excerpt_id = _identifier(move.get("excerpt_id"), identity + " excerpt_id")
        if episode_id not in episodes:
            raise ValueError("Unknown dialogue episode: " + episode_id)
        if excerpt_id not in excerpts:
            raise ValueError("Unknown dialogue excerpt: " + excerpt_id)
        if excerpt_id in seen_excerpts:
            raise ValueError("Duplicate dialogue excerpt coding: " + excerpt_id)
        seen_excerpts.add(excerpt_id)
        codes = _codes(move.get("code_ids"), code_order, identity)
        if not isinstance(move.get("basis"), str) or move["basis"] not in MOVE_BASES:
            raise ValueError("Unknown dialogue move basis: " + identity)
        _review(move.get("review_status"), identity)
        _text(move.get("rationale"), identity + " rationale")
        excerpt = excerpts[excerpt_id]
        paragraph_ids = excerpt.get('paragraph_ids', [])
        if (not isinstance(paragraph_ids, list)
                or any(not isinstance(value, str) or value not in body for value in paragraph_ids)
                or len(set(paragraph_ids)) != len(paragraph_ids)):
            raise ValueError('Unknown or duplicate dialogue article alignment: ' + identity)
        enriched = {**deepcopy(move), "code_ids": codes,
                    **{field: excerpt[field] for field in ("text", "message_id", "actor", "order", "start", "end")},
                    "display_text": excerpt.get("display_text", excerpt["text"]),
                    "paragraph_ids": deepcopy(paragraph_ids),
                    "alignment_note": excerpt.get('alignment_note', '')}
        moves.append(enriched)
    moves.sort(key=lambda move: (move["order"], move["start"], move["id"]))
    previous_by_episode = {}
    for move in moves:
        episode_id = move["episode_id"]
        excerpt = excerpts[move["excerpt_id"]]
        move["gap_before"] = _gap(previous_by_episode.get(episode_id), excerpt)
        previous_by_episode[episode_id] = excerpt
    recorded = [move for move in moves if move["basis"] == "recorded_move"]
    return {
        "method": {
            "basis": method,
            "reference": reference,
            "article_scope": article_data["scope_note"],
            "dialogue_scope": dialogue_data["scope_note"],
            "article_counts": "Each body passage counts once per assigned code. Reviewed passages have supplied coding records, not necessarily author approval. Empty code sets count towards coverage.",
            "binary_matrix": "Our article-level extension represents supplied coding as a binary passage-by-code matrix B. Rows follow published body-passage order and columns follow code_order; 1 means an assigned code and 0 means unassigned. Column sums are code frequencies, and B^T B contains same-passage code co-occurrences. A zero does not independently establish absence of the rhetorical function.",
            "cooccurrence": "Our extension reports Jaccard overlap: the number of passages coded with both functions divided by the number coded with either function (nA + nB - intersection). An empty union gives null, not zero similarity. This normalises observed overlap by the union of assignments; it does not correct for chance, establish temporal order or measure semantic similarity. These article-level calculations are not StuGPTViz's information-gain metric.",
            "section_proportions": "Our extension divides each section's code count by all body passages in that section, including passages assigned no code. This makes sections of different lengths comparable descriptively. Codes may co-occur, so their proportions need not sum to one. Section order is publication order, not a measured learning trajectory.",
            "dialogue_counts": "Counts use selected recorded moves as their denominator. Hypothetical content is retained for inspection and excluded from recorded-move counts and sequence patterns.",
            "sequences": "Length-2/3 sliding windows follow recorded source order within each episode. Each position is a simultaneous code set; no order is inferred among its labels. Empty sets retain unclassified selected moves. Windows may overlap; counts are descriptive occurrences, not independent samples or transition probabilities.",
            "gaps": "Gap flags mark omitted or unverified source material. Pattern occurrences are gapped when a boundary omits material or skips hypothetical content. Selection adjacency does not establish complete conversational adjacency.",
            "interpretation": "Codes and article/dialogue alignments remain supplied interpretations. Counts and sequences do not establish conceptual correctness, theological understanding, causal effects or learning gains."
        },
        "codebook": deepcopy(list(code_index.values())),
        "article": {
            "coverage": {"body_passages": len(body), "reviewed_passages": len(records),
                         "coded_passages": sum(bool(record["code_ids"]) for record in records)},
            "records": records,
            "code_order": code_ids,
            "binary_matrix": {"block_ids": list(body), "values": binary_values},
            "code_counts": _counts(records, code_index, "block_id", "block_ids"),
            "cooccurrences": cooccurrences,
            "sections": list(sections.values())
        },
        "dialogue": {
            "coverage": {"excerpts": len(moves), "messages": len({move["message_id"] for move in moves}),
                         "recorded_moves": len(recorded), "hypothetical_moves": len(moves) - len(recorded),
                         "complete": False},
            "moves": moves,
            "code_counts": _counts(recorded, code_index, "id", "move_ids"),
            "patterns": _patterns(moves, sorted(episodes))
        }
    }
