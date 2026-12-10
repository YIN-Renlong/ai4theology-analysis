"""Reproducible descriptive analysis of the curated public confession inquiry.

Only eligible messages' ``analysis_text`` enters language vectors. Codes and
typed relationships are supplied, provisional interpretations; this module does
not infer intellectual ownership, virtue, causation, or learning.

Optional embedding cache format::

    {"ids": ["F1-001", ...], "vectors": [[0.1, ...], ...],
     "model": "model identifier", "revision": "immutable revision",
     "input_sha256s": {"F1-001": "sha256 of exact analysis_text", ...},
     "dimension": 384, "pooling": "mean", "normalization": "l2"}

``dimension`` is optional and inferred if omitted. IDs may be in any order,
but must cover exactly the eligible messages. Every vector must be finite and
nonzero. Hashes bind vectors to the released analysis text, not archive text.
No cache vectors, private paths, or arbitrary cache metadata enter the bundle.
"""
from collections import Counter
from copy import deepcopy
from hashlib import sha256
import math
import re
import json

from development_analysis import (STOPWORDS, TOKEN_REGEX, sparse_cosine,
                                  tfidf_vectors, validate_public_input)
from development_statistics import _knn, _pca


THREAD_ORDER = ("F3", "F1", "F2")  # Display grouping, never a global chronology.
SPEAKERS = ("human", "assistant")
PHASES = ("inquiry", "drafting", "reflection", "translation", "editorial")
REPRESENTATIONS = ("lightly_edited_excerpt", "selected_excerpt", "editorial_summary")
RELATION_TYPES = ("challenges", "qualifies", "formalises", "develops", "revises",
                  "applies", "returns_to", "source_transfer")
MESSAGE_FIELDS = {"id", "thread", "position", "speaker", "phase", "eligible",
                  "title", "text", "analysis_text", "representation", "functions",
                  "themes", "rationale", "review_status", "context_note"}
OPTIONAL_MESSAGE_FIELDS = {"coding_audit"}
SAFE_ID = re.compile(r"[A-Za-z][A-Za-z0-9_.-]*\Z")


def _require(condition, explanation):
    if not condition:
        raise ValueError(explanation)


def _string(value, label, allow_empty=False):
    _require(isinstance(value, str) and (allow_empty or bool(value.strip())),
             "Invalid " + label)
    return value


def _index(values, label):
    _require(isinstance(values, list), label + " must be a list")
    result = {}
    for value in values:
        _require(isinstance(value, dict), "Invalid " + label + " entry")
        identity = _string(value.get("id"), label + " ID")
        _require(bool(SAFE_ID.fullmatch(identity)), "Invalid " + label + " ID")
        _require(identity not in result, "Duplicate " + label + " ID: " + identity)
        result[identity] = value
    return result


def _references(values, allowed, label):
    _require(isinstance(values, list), label + " must be a list")
    _require(all(isinstance(value, str) and value in allowed for value in values),
             "Unknown reference in " + label)
    _require(len(values) == len(set(values)), "Duplicate reference in " + label)
    return values


def _ordered(messages):
    order = {identity: index for index, identity in enumerate(THREAD_ORDER)}
    return sorted(messages, key=lambda row: (order[row["thread"]], row["position"]))


def _validate(messages, articles, codebook, relationships, design):
    for label, value in (("messages", messages), ("articles", articles),
                         ("codebook", codebook), ("relationships", relationships), ("design", design)):
        validate_public_input(value, label)
    _require(isinstance(codebook, dict), "Codebook must be an object")
    functions = _index(codebook.get("functions"), "function")
    themes = _index(codebook.get("themes"), "theme")
    for label, entries in (("function", functions), ("theme", themes)):
        for row in entries.values():
            _string(row.get("label"), label + " label")
    indexed = _index(messages, "message")
    positions = set()
    for identity, row in indexed.items():
        _require(MESSAGE_FIELDS <= set(row) <= MESSAGE_FIELDS | OPTIONAL_MESSAGE_FIELDS,
                 "Message fields differ from public schema: " + identity)
        if "coding_audit" in row:
            _string(row["coding_audit"], "coding audit")
        _require(row["thread"] in THREAD_ORDER, "Unknown message thread")
        _require(type(row["position"]) is int and row["position"] > 0, "Invalid message position")
        _require(identity == f'{row["thread"]}-{row["position"]:03d}', "Message ID and position differ")
        key = (row["thread"], row["position"])
        _require(key not in positions, "Duplicate message position within thread")
        positions.add(key)
        _require(row["speaker"] in SPEAKERS, "Unknown message speaker")
        _require(row["phase"] in PHASES, "Unknown message phase")
        _require(type(row["eligible"]) is bool, "Eligibility must be boolean")
        _require(row["representation"] in REPRESENTATIONS, "Unknown message representation")
        _require(row["review_status"] == "provisional", "Unrecognized coding review status")
        for key in ("title", "text", "rationale"):
            _string(row[key], "message " + key)
        _string(row["context_note"], "message context note", allow_empty=True)
        _string(row["analysis_text"], "message analysis text", allow_empty=not row["eligible"])
        if not row["eligible"]:
            _require(row["analysis_text"] == "", "Excluded message must have empty analysis_text")
        if row["representation"] == "editorial_summary":
            _require(not row["eligible"], "Editorial summaries cannot enter language analysis")
        _references(row["functions"], functions, "message functions")
        _references(row["themes"], themes, "message themes")
    article_list = articles.get("articles") if isinstance(articles, dict) else articles
    article_index = _index(article_list, "article")
    sections = {}
    for article_id, article in article_index.items():
        for key in ("title", "language", "source_note"):
            _string(article.get(key), "article " + key)
        local = _index(article.get("sections"), "article section")
        seen_positions = set()
        for identity, section in local.items():
            _require(identity.startswith(article_id + "-"), "Section belongs to another article")
            _require(identity not in sections, "Duplicate article section ID")
            _require(type(section.get("position")) is int and section["position"] > 0,
                     "Invalid section position")
            _require(section["position"] not in seen_positions, "Duplicate article section position")
            seen_positions.add(section["position"])
            for key in ("title", "excerpt", "representation", "alignment_rationale"):
                _string(section.get(key), "section " + key)
            _require(section.get("status") == "provisional", "Unrecognized section review status")
            _references(section.get("source_ids"), indexed, "section sources")
            _references(section.get("themes"), themes, "section themes")
        sections.update(local)
    _require(isinstance(design, dict), "Design must be an object")
    all_relations = list(relationships) + design.get("cross_thread_links", [])
    relation_index = _index(all_relations, "relationship")
    for row in relation_index.values():
        _references([row.get("source"), row.get("target")], indexed, "relationship endpoints")
        _require(row.get("type") in RELATION_TYPES, "Unknown relationship type")
        _require(row.get("status") == "provisional", "Unrecognized relationship review status")
        _string(row.get("rationale"), "relationship rationale")
        _references(row.get("evidence_ids"), indexed, "relationship evidence")
        source, target = indexed[row["source"]], indexed[row["target"]]
        if source["thread"] == target["thread"]:
            _require(source["position"] < target["position"], "Within-thread relationship must point forward")
    article_refs = set(article_index) | set(sections)
    for row in _index(design.get("design_links", []), "design link").values():
        _require(row.get("theme") in themes, "Unknown design-link theme")
        for key in ("principle", "proposal", "rationale"):
            _string(row.get(key), "design link " + key)
        _references(row.get("evidence_ids"), indexed, "design evidence")
        _references(row.get("article_ids"), article_refs, "design article references")
        _require(row.get("status") == "provisional", "Unrecognized design review status")
    for row in _index(design.get("featured", []), "featured example").values():
        _string(row.get("title"), "featured title")
        _string(row.get("description"), "featured description")
        _references(row.get("message_ids"), indexed, "featured messages")
        _references(row.get("article_ids"), article_refs, "featured articles")
    return _ordered(messages), list(article_index.values()), list(relation_index.values())


def _rate(count, denominator):
    return round(count / denominator, 12) if denominator else None


def _transitions(messages, function_ids):
    size, indices = len(function_ids), {code: i for i, code in enumerate(function_ids)}
    groups = {name: {"ids": list(function_ids), "counts": [[0] * size for _ in range(size)],
                     "denominators": [0] * size, "pairs": [],
                     "evidence_pairs": [[[] for _ in range(size)] for _ in range(size)]}
              for name in ("human_to_assistant", "assistant_to_human")}
    for source, target in zip(messages, messages[1:]):
        if (source["thread"] != target["thread"] or target["position"] != source["position"] + 1
                or not source["eligible"] or not target["eligible"]):
            continue
        name = source["speaker"] + "_to_" + target["speaker"]
        if name not in groups:
            continue
        group = groups[name]
        pair = {"source": source["id"], "target": target["id"]}
        group["pairs"].append(pair)
        for function in source["functions"]:
            i = indices[function]
            group["denominators"][i] += 1
            for successor in target["functions"]:
                j = indices[successor]
                group["counts"][i][j] += 1
                group["evidence_pairs"][i][j].append(dict(pair))
    for group in groups.values():
        group["rates"] = [[_rate(count, denominator) for count in row]
                          for row, denominator in zip(group["counts"], group["denominators"])]
        group["pair_count"] = len(group["pairs"])
    return groups


def _statistics(messages, articles, codebook, relationships):
    eligible = [row for row in messages if row["eligible"]]
    totals = Counter(row["speaker"] for row in eligible)
    functions = []
    for code in codebook["functions"]:
        hits = [row for row in eligible if code["id"] in row["functions"]]
        counts = Counter(row["speaker"] for row in hits)
        functions.append({"id": code["id"], "label": code["label"],
                          "human_count": counts["human"], "human_total": totals["human"],
                          "assistant_count": counts["assistant"], "assistant_total": totals["assistant"],
                          "human_rate": _rate(counts["human"], totals["human"]),
                          "assistant_rate": _rate(counts["assistant"], totals["assistant"]),
                          "total": len(hits), "total_eligible": len(eligible),
                          "rate": _rate(len(hits), len(eligible)), "message_ids": [row["id"] for row in hits]})
    themes = []
    for code in codebook["themes"]:
        hits = [row for row in eligible if code["id"] in row["themes"]]
        themes.append({"id": code["id"], "label": code["label"], "count": len(hits),
                       "total_eligible": len(eligible), "rate": _rate(len(hits), len(eligible)),
                       "message_ids": [row["id"] for row in hits]})
    function_ids, theme_ids = [row["id"] for row in functions], [row["id"] for row in themes]
    theme_function = {"theme_ids": theme_ids, "function_ids": function_ids, "counts": [], "denominators": [], "rates": []}
    for theme in theme_ids:
        selected = [row for row in eligible if theme in row["themes"]]
        counts = [sum(function in row["functions"] for row in selected) for function in function_ids]
        theme_function["counts"].append(counts)
        theme_function["denominators"].append(len(selected))
        theme_function["rates"].append([_rate(count, len(selected)) for count in counts])
    sets = [{row["id"] for row in eligible if function in row["functions"]} for function in function_ids]
    cooccurrence = {"ids": function_ids,
                    "counts": [[len(first & second) for second in sets] for first in sets],
                    "jaccard": [[_rate(len(first & second), len(first | second)) for second in sets] for first in sets]}
    sections = [section for article in articles for section in article["sections"]]
    complete_pairs = sum(first["thread"] == second["thread"]
                         and second["position"] == first["position"] + 1
                         and first["speaker"] == "human" and second["speaker"] == "assistant"
                         for first, second in zip(messages, messages[1:]))
    coverage = []
    for thread in THREAD_ORDER:
        rows = [row for row in messages if row["thread"] == thread]
        if rows:
            coverage.append({"thread": thread, "total": len(rows),
                             "eligible": sum(row["eligible"] for row in rows),
                             **{phase: sum(row["phase"] == phase for row in rows) for phase in PHASES}})
    return {"total_messages": len(messages), "total_pairs": complete_pairs,
            "eligible_messages": len(eligible), "human_eligible": totals["human"],
            "assistant_eligible": totals["assistant"], "article_sections": len(sections),
            "linked_sections": sum(bool(row["source_ids"]) for row in sections),
            "relationship_count": len(relationships), "functions": functions, "themes": themes,
            "theme_function": theme_function, "cooccurrence": cooccurrence,
            "transitions": _transitions(messages, function_ids), "coverage": coverage}


def _lexical(messages):
    vectors, vocabulary_size = tfidf_vectors([row["analysis_text"] for row in messages])
    matrix = [[sparse_cosine(first, second) for second in vectors] for first in vectors]
    return {"available": True, "ids": [row["id"] for row in messages],
            "matrix": [[round(value, 12) if value is not None else None for value in row] for row in matrix],
            "metric": "lexical", "method": "TF–IDF cosine of eligible analysis_text only",
            "token_regex": TOKEN_REGEX, "stopwords": sorted(STOPWORDS), "minimum_token_length": 2,
            "term_frequency": "count / retained token count", "normalization": "L2",
            "inverse_document_frequency": "ln((1 + N) / (1 + document_frequency)) + 1",
            "document_count": len(messages), "vocabulary_size": vocabulary_size,
            "zero_vector_ids": [row["id"] for row, vector in zip(messages, vectors) if not vector],
            "zero_vector_policy": "Undefined cosine is null; zero vectors are excluded from projection and neighbours.",
            "input_sha256s": {row["id"]: sha256(row["analysis_text"].encode()).hexdigest() for row in messages},
            "interpretation": "Shared weighted vocabulary, not semantic equivalence or influence."}


def _semantic(messages, embeddings):
    if embeddings is None:
        return {"available": False, "ids": [], "matrix": [], "metric": "semantic",
                "reason": "No verified semantic embeddings supplied. Lexical similarity remains separately available."}
    _require(isinstance(embeddings, dict), "Embedding cache must be an object")
    validate_public_input(embeddings, "embedding cache")
    ids, vectors = embeddings.get("ids"), embeddings.get("vectors")
    expected = [row["id"] for row in messages]
    _require(isinstance(ids, list) and all(isinstance(value, str) for value in ids)
             and len(ids) == len(set(ids)) and set(ids) == set(expected),
             "Embedding IDs must cover exactly the eligible messages")
    _require(isinstance(vectors, list) and len(vectors) == len(ids), "Invalid embedding vector count")
    model, revision = _string(embeddings.get("model"), "embedding model"), _string(embeddings.get("revision"), "embedding revision")
    dimension = embeddings.get("dimension", len(vectors[0]) if vectors and isinstance(vectors[0], list) else 0)
    _require(type(dimension) is int and dimension > 0, "Invalid embedding dimension")
    hashes = embeddings.get("input_sha256s")
    _require(isinstance(hashes, dict) and set(hashes) == set(ids), "Embedding hashes must cover eligible messages")
    index, normalized = dict(zip(ids, vectors)), []
    for row in messages:
        identity = row["id"]
        _require(hashes[identity] == sha256(row["analysis_text"].encode()).hexdigest(),
                 "Stale semantic embedding: " + identity)
        vector = index[identity]
        _require(isinstance(vector, list) and len(vector) == dimension
                 and all(type(value) in (int, float) and math.isfinite(value) for value in vector),
                 "Invalid embedding vector")
        norm = math.hypot(*vector)
        _require(norm > 0 and math.isfinite(norm), "Invalid or zero embedding norm")
        normalized.append([value / norm for value in vector])
    matrix = [[round(max(-1.0, min(1.0, sum(a * b for a, b in zip(first, second)))), 12)
               for second in normalized] for first in normalized]
    provenance = {key: deepcopy(embeddings[key])
                  for key in ("model_sha256s", "token_counts", "chunk_counts", "packages")
                  if key in embeddings}
    if "method" in embeddings:
        provenance["encoder_method"] = _string(embeddings["method"], "embedding encoder method")
    return {**provenance, "available": True, "ids": expected, "matrix": matrix, "metric": "semantic",
            "model": model, "revision": revision, "dimension": dimension,
            "pooling": embeddings.get("pooling", "specified by supplied model"), "normalization": "L2",
            "input_sha256s": {identity: hashes[identity] for identity in expected},
            "method": "Cosine of fixed model vectors verified against released analysis_text hashes",
            "interpretation": "Model-based textual similarity, not entailment, influence, theological correctness or learning."}


def _geometry(messages, similarity, relationships):
    if not similarity["available"]:
        return {"available": False, "ids": [], "coordinates": [], "explained_variance": [],
                "metric": similarity["metric"], "reason": similarity["reason"]}, []
    by_id = {row["id"]: row for row in messages}
    indices = [i for i, identity in enumerate(similarity["ids"]) if similarity["matrix"][i][i] is not None]
    rows = [by_id[similarity["ids"][i]] for i in indices]
    matrix = [[similarity["matrix"][i][j] for j in indices] for i in indices]
    # These shared numerical routines do not infer chronology. Their adapter
    # ordinal is the local position and is removed from all returned geometry.
    adapted = [{"id": row["id"], "actor": row["speaker"], "ordinal": row["position"]} for row in rows]
    projection = _pca(adapted, matrix)
    projection["metric"] = similarity["metric"]
    projection["model"] = similarity.get("model")
    projection["explained_variance"] = [axis["explained_variance_ratio"] for axis in projection.get("axes", [])]
    projection["coordinates"] = [{"id": point["id"], "x": point["x"], "y": point["y"],
                                   "thread": by_id[point["id"]]["thread"],
                                   "position": by_id[point["id"]]["position"],
                                   "speaker": by_id[point["id"]]["speaker"]}
                                  for point in projection["coordinates"]]
    projection["interpretation"] = ("A two-dimensional approximation of " + similarity["metric"]
                                     + " text similarity. Axes have no assigned theological or temporal meaning.")
    graphs = _knn(adapted, matrix, relationships)["graphs"]
    for graph in graphs:
        graph["metric"] = similarity["metric"]
        graph["model"] = similarity.get("model")
    return projection, graphs


def _recurrences(messages, similarity):
    if not similarity["available"]:
        return []
    indices = {identity: i for i, identity in enumerate(similarity["ids"])}
    rows = []
    for thread in THREAD_ORDER:
        original = [row for row in messages if row["thread"] == thread]
        eligible = [row for row in original if row["eligible"]]
        for offset, current in enumerate(eligible):
            def comparison(source):
                value = similarity["matrix"][indices[source["id"]]][indices[current["id"]]]
                between = [row for row in original if source["position"] < row["position"] < current["position"]]
                return {"source": source["id"], "target": current["id"], "score": value,
                        "position_gap": current["position"] - source["position"],
                        "adjacent": current["position"] == source["position"] + 1,
                        "intervening_ids": [row["id"] for row in between],
                        "excluded_between": [row["id"] for row in between if not row["eligible"]]}
            candidates = [comparison(row) for row in eligible[:offset] if current["position"] - row["position"] >= 3]
            defined = [row for row in candidates if row["score"] is not None]
            best = max(defined, key=lambda row: row["score"]) if defined else None
            if best:
                best.update({"candidate_count": len(candidates), "defined_candidate_count": len(defined),
                             "tied_ids": [row["source"] for row in defined if row["score"] == best["score"]]})
            rows.append({"id": current["id"], "thread": thread, "position": current["position"],
                         "metric": similarity["metric"], "model": similarity.get("model"),
                         "previous": comparison(eligible[offset - 1]) if offset else None,
                         "earlier_nonadjacent": best, "earlier_candidate_count": len(candidates),
                         "defined_candidate_count": len(defined)})
    return rows


def _patterns(messages, codebook):
    """Observed three-turn multi-label sequences, never skipped-turn chains."""
    order = {row["id"]: i for i, row in enumerate(codebook["functions"])}
    patterns = {}
    for offset in range(len(messages) - 2):
        window = messages[offset:offset + 3]
        if (not all(row["eligible"] for row in window)
                or len({row["thread"] for row in window}) != 1
                or [row["position"] for row in window] != list(range(window[0]["position"], window[0]["position"] + 3))):
            continue
        sets = tuple(tuple(sorted(row["functions"], key=order.get)) for row in window)
        speakers = tuple(row["speaker"] for row in window)
        key = (speakers, sets)
        patterns.setdefault(key, []).append({"thread": window[0]["thread"],
                                            "message_ids": [row["id"] for row in window]})
    result = []
    for (speakers, sets), occurrences in patterns.items():
        identity = sha256(json.dumps([speakers, sets], separators=(",", ":")).encode()).hexdigest()[:16]
        result.append({"id": "pattern-" + identity, "length": 3, "speakers": list(speakers),
                       "function_sets": [list(labels) for labels in sets], "count": len(occurrences),
                       "thread_count": len({row["thread"] for row in occurrences}), "occurrences": occurrences})
    return sorted(result, key=lambda row: (-row["count"], row["id"]))


def build_analysis(messages, articles, codebook, relationships, design, embeddings=None):
    """Validate and return the complete public analysis bundle, without I/O."""
    messages, articles, relationships = _validate(messages, articles, codebook, relationships, design)
    eligible = [row for row in messages if row["eligible"]]
    lexical, semantic = _lexical(eligible), _semantic(eligible, embeddings)
    projections, neighbours, recurrences = {}, {"k2": [], "k3": [], "k5": []}, []
    for similarity in (lexical, semantic):
        projection, graphs = _geometry(eligible, similarity, relationships)
        projections[similarity["metric"]] = projection
        for graph in graphs:
            neighbours["k" + str(graph["k"])].append(graph)
        recurrences.extend(_recurrences(messages, similarity))
    result = {"schema_version": 1, "codebook": deepcopy(codebook),
              "threads": [{"id": thread, "label": thread, "count": sum(row["thread"] == thread for row in messages)}
                          for thread in THREAD_ORDER if any(row["thread"] == thread for row in messages)],
              "messages": deepcopy(messages), "articles": deepcopy(articles), "relationships": deepcopy(relationships),
              "design_links": deepcopy(design.get("design_links", [])), "featured": deepcopy(design.get("featured", [])),
              "stats": _statistics(messages, articles, codebook, relationships), "lexical": lexical, "semantic": semantic,
              "projection": projections["semantic" if semantic["available"] else "lexical"],
              "projections": projections, "neighbours": neighbours, "recurrences": recurrences,
              "patterns": _patterns(messages, codebook),
              "method": {
                  "unit": "One source message represented by selected public paragraphs; editorial summaries remain visible but excluded.",
                  "language_input": "Only eligible analysis_text; no title, context note, code, article, quoted source, reused prompt or editorial summary enters vectors.",
                  "counts": "Each eligible message contributes at most once to each supplied function or theme. Multi-label rates need not sum to one. Role rates divide by all eligible messages of that role, including uncoded messages.",
                  "total_pairs": "Consecutive human-to-assistant pairs within a thread, including ineligible records; this is distinct from eligible transition counts.",
                  "theme_function": "Cell: eligible messages bearing both labels. Row denominator: eligible messages bearing that theme; simultaneous functions remain separate memberships.",
                  "cooccurrence": "Function-label intersection counts; Jaccard = intersection / union of eligible message sets; empty union is null.",
                  "transitions": "Only consecutive original positions within one thread with both messages eligible. Row denominator counts pairs carrying the source function, not label links. No missing or excluded turn is bridged. Cross-thread links never create transitions.",
                  "projection": "Deterministic PCA of the centered cosine Gram matrix. Each metric is fitted separately. Signs are fixed, but tied-eigenspace orientation is not substantive. Variance and neighbour preservation disclose projection loss.",
                  "neighbours": "k=2,3,5 cosine rank graphs. Union retains an edge selected by either endpoint; mutual requires both. Ties use display grouping then local source position. Zero lexical vectors are excluded. Graph connectivity is not a validated conceptual structure.",
                  "recurrence": "Within each thread only: compare the preceding eligible message and the maximum cosine among earlier eligible messages at local-position distance at least three. Gaps, exclusions, candidate counts and ties remain explicit. Growing opportunity sets prevent interpreting maxima as novelty or progress.",
                  "patterns": "Observed three-message function-set sequences with supporting windows. All three original positions must be consecutive, eligible and within one thread. Counts describe overlapping observed windows, not independent observations or inferred stages.",
                  "ordering": "F3, F1, F2 is display grouping only. Positions are local; no aggregate elapsed or chronological cross-thread timeline is inferred.",
                  "status": "Codes, alignments and typed relationships are provisional AI-assisted interpretations of selected excerpts, not independent agreement or measured intellectual contributions. This small purposively selected corpus is not a population sample and supports no population inference.",
                  "undefined": "Undefined rates and similarities are null; no NaN or infinity is emitted.",
                  "rounding_decimal_places": 12}}
    validate_public_input(result, "public analysis bundle")
    return result
