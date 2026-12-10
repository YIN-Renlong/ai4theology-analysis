"""Deterministic analysis of the curated, public development record.

Supplied codes and relationships remain interpretations. This module measures
their distribution and public-text similarity; it does not infer learning,
authorship shares, causal influence, or the correctness of an argument.
"""
from collections import Counter
from copy import deepcopy
from difflib import SequenceMatcher
from hashlib import sha256
from itertools import combinations
import json
import math
import re
import unicodedata


TOKEN_REGEX = r"[a-z]+(?:'[a-z]+)?"
TOKEN_PATTERN = re.compile(TOKEN_REGEX)
# Fixed, published list: no library-specific or changing stopword dependency.
STOPWORDS = frozenset("""a an and are as at be been being but by can could did do
does doing for from had has have having he her hers herself him himself his how
i if in into is it its itself just may me might more most my myself no nor not
of on once only or other our ours ourselves out over own same she should so
some such than that the their theirs them themselves then there these they
this those through to too under until up us very was we were what when where
which while who whom why will with would you your yours yourself yourselves""".split())
DIFF_TOKEN_REGEX = r"\w+|[^\w\s]"
ALIGNMENT_THRESHOLD = 0.25
FORBIDDEN_FIELDS = frozenset({
    "raw_text", "raw_body", "raw_message", "raw_messages", "raw_archive",
    "raw_transcript", "private_text", "private_metadata", "private_path",
    "archive_path", "source_email", "email_address", "recipient_email",
    "source_message_start", "source_message_end", "original_text",
})
EMAIL_PATTERN = re.compile(r"(?<![\w.+-])[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)+", re.I)
PRIVATE_PATH_PATTERN = re.compile(r"(?:file://|/(?:Users|home|workspace|mnt/data)/|[A-Z]:[\\/]Users[\\/])", re.I)
ID_PATTERN = re.compile(r"[A-Za-z][A-Za-z0-9_.-]*\Z")
ACTORS = ("human", "assistant")


def validate_public_input(value, location="public input"):
    """Reject common private-data channels in NEW inputs, never legacy data.

    This is a mechanical safeguard, not a replacement for editorial review of
    names, quoted correspondence, personal context, and the meaning of edits.
    Error messages identify fields without echoing potentially private values.
    """
    if isinstance(value, dict):
        for key, item in value.items():
            if str(key).lower() in FORBIDDEN_FIELDS:
                raise ValueError("Forbidden private field in " + location + ": " + str(key))
            validate_public_input(item, location + "." + str(key))
    elif isinstance(value, list):
        for index, item in enumerate(value):
            validate_public_input(item, location + "[" + str(index) + "]")
    elif isinstance(value, str):
        if EMAIL_PATTERN.search(value):
            raise ValueError("Email address in " + location)
        if PRIVATE_PATH_PATTERN.search(value):
            raise ValueError("Private filesystem path in " + location)
    elif isinstance(value, float) and not math.isfinite(value):
        raise ValueError("Nonfinite number in " + location)


def _text(value, label):
    if not isinstance(value, str) or not value.strip():
        raise ValueError("Missing or invalid " + label)
    return value


def _list(value, label):
    if not isinstance(value, list):
        raise ValueError(label + " must be a list")
    return value


def _index(items, label):
    result = {}
    for item in _list(items, label):
        if not isinstance(item, dict):
            raise ValueError("Invalid " + label + " entry")
        identity = _text(item.get("id"), label + " ID")
        if not ID_PATTERN.fullmatch(identity):
            raise ValueError("Invalid " + label + " ID")
        if identity in result:
            raise ValueError("Duplicate " + label + " ID: " + identity)
        result[identity] = item
    return result


def _references(values, allowed, label, nonempty=False):
    values = _list(values, label)
    if nonempty and not values:
        raise ValueError("Empty " + label)
    if any(not isinstance(identity, str) or identity not in allowed for identity in values):
        raise ValueError("Unknown reference in " + label)
    if len(values) != len(set(values)):
        raise ValueError("Duplicate reference in " + label)
    return values


def tokenize(text):
    """Lowercase ASCII alphabetic words, optional apostrophe; length >= 2.

    Curly apostrophes are normalised. No stemming, embeddings, n-grams, or
    minimum document frequency are used. The stopword set above is fixed.
    """
    words = TOKEN_PATTERN.findall(text.lower().replace("\u2019", "'"))
    return [word for word in words if len(word) >= 2 and word not in STOPWORDS]


def tfidf_vectors(texts):
    """TF=count/token_count; IDF=ln((1+N)/(1+df))+1; L2 normalisation."""
    counts = [Counter(tokenize(text)) for text in texts]
    frequency = Counter(word for count in counts for word in count)
    total = len(texts)
    idf = {word: math.log((1 + total) / (1 + count)) + 1
           for word, count in frequency.items()}
    vectors = []
    for count in counts:
        length = sum(count.values())
        weights = {word: value / length * idf[word] for word, value in count.items()} if length else {}
        norm = math.sqrt(sum(value * value for value in weights.values()))
        vectors.append({word: value / norm for word, value in weights.items()} if norm else {})
    return vectors, len(frequency)


def sparse_cosine(first, second):
    if not first or not second:
        return None
    if len(first) > len(second):
        first, second = second, first
    return min(1.0, max(0.0, sum(first[word] * second.get(word, 0.0) for word in sorted(first))))


def _rounded(value):
    return round(value, 12) if value is not None else None


def lexical_analysis(messages):
    ids = [message["id"] for message in messages]
    vectors, vocabulary = tfidf_vectors([message["display_text"] for message in messages])
    matrix = [[_rounded(sparse_cosine(first, second)) for second in vectors] for first in vectors]
    return {
        "available": True, "ids": ids, "matrix": matrix,
        "method": "TF–IDF cosine similarity of eligible curated public message text",
        "token_regex": TOKEN_REGEX, "token_case": "lowercase; curly apostrophes normalised",
        "minimum_token_length": 2, "stopwords": sorted(STOPWORDS),
        "term_frequency": "count / retained token count",
        "inverse_document_frequency": "ln((1 + N) / (1 + document_frequency)) + 1",
        "normalization": "L2", "vocabulary_size": vocabulary,
        "document_count": len(messages), "matrix_rounding_decimal_places": 12,
        "zero_vector_ids": [identity for identity, vector in zip(ids, vectors) if not vector],
        "zero_vector_policy": "Cosine is undefined (null) if either vector has no retained tokens.",
        "interpretation": "Shared weighted vocabulary, not semantic equivalence, influence, or learning.",
    }


def semantic_analysis(messages, embeddings=None):
    if embeddings is None:
        return {"available": False, "ids": [], "matrix": [],
                "reason": "No verified semantic embeddings supplied; lexical similarity remains available."}
    validate_public_input(embeddings, "embeddings")
    ids = [message["id"] for message in messages]
    if embeddings.get("ids") != ids:
        raise ValueError("Semantic embedding IDs must exactly match eligible message order")
    model = _text(embeddings.get("model"), "embedding model")
    revision = _text(embeddings.get("revision"), "embedding revision")
    dimension = embeddings.get("dimension")
    if type(dimension) is not int or dimension < 1:
        raise ValueError("Invalid embedding dimension")
    hashes = embeddings.get("input_sha256s")
    if not isinstance(hashes, dict) or set(hashes) != set(ids):
        raise ValueError("Embedding hashes must cover every eligible message")
    for message in messages:
        digest = sha256(message["display_text"].encode("utf-8")).hexdigest()
        if hashes[message["id"]] != digest:
            raise ValueError("Stale semantic embedding: " + message["id"])
    vectors = _list(embeddings.get("vectors"), "embedding vectors")
    if len(vectors) != len(ids):
        raise ValueError("Embedding vector count differs from eligible messages")
    normalized = []
    for vector in vectors:
        if (not isinstance(vector, list) or len(vector) != dimension
                or any(type(value) not in (int, float) or not math.isfinite(value) for value in vector)):
            raise ValueError("Invalid or nonfinite embedding vector")
        norm = math.sqrt(sum(value * value for value in vector))
        if norm <= 0:
            raise ValueError("Zero semantic embedding vector")
        if embeddings.get("normalization") == "l2" and abs(norm - 1) > 1e-4:
            raise ValueError("Embedding vector does not match declared L2 normalization")
        normalized.append([value / norm for value in vector])
    matrix = [[round(min(1.0, max(-1.0, sum(a * b for a, b in zip(first, second)))), 12)
               for second in normalized] for first in normalized]
    provenance = {key: deepcopy(value) for key, value in embeddings.items()
                  if key not in ("vectors", "ids")}
    return {**provenance, "available": True, "ids": ids, "matrix": matrix,
            "model": model, "revision": revision, "dimension": dimension,
            "method": "Cosine similarity computed from supplied model embeddings of eligible public text",
            "interpretation": "Model-based textual similarity, not proof of entailment, causal influence, or learning."}


def _gap(first, last, messages):
    lower, upper = sorted((messages[first]["ordinal"], messages[last]["ordinal"]))
    between = [message for message in messages.values() if lower < message["ordinal"] < upper]
    observed = {message["ordinal"] for message in between}
    missing = [ordinal for ordinal in range(lower + 1, upper) if ordinal not in observed]
    excluded = [message["id"] for message in between if not message["eligible"]]
    return {
        "ordinal_distance": upper - lower, "adjacent": upper - lower == 1,
        "gapped": upper - lower > 1, "intervening_ids": [message["id"] for message in between],
        "omitted_ordinals": missing, "contains_excluded": bool(excluded),
        "excluded_intervening_ids": excluded,
    }


def _coded_counts(messages, code_ids, key="codes"):
    result = []
    for identity in code_ids:
        hits = [message for message in messages if identity in message[key]]
        by_actor = {}
        for actor in ACTORS:
            denominator = sum(message["actor"] == actor for message in messages)
            count = sum(message["actor"] == actor for message in hits)
            by_actor[actor] = {"count": count, "denominator": denominator,
                               "proportion": count / denominator if denominator else None}
        result.append({"code_id" if key == "codes" else "topic_id": identity,
                       "count": len(hits), "denominator": len(messages),
                       "proportion": len(hits) / len(messages) if messages else None,
                       "message_ids": [message["id"] for message in hits], "by_actor": by_actor})
    return result


def sequence_patterns(episodes, messages, code_order):
    """Length-two/three windows within explicit analyst-selected episodes only."""
    episode_index = _index(episodes, "episode")
    covered = set()
    patterns = {}
    for episode_id, episode in episode_index.items():
        ids = _references(episode.get("message_ids"), messages, "episode messages", nonempty=True)
        if ids != sorted(ids, key=lambda identity: messages[identity]["ordinal"]):
            raise ValueError("Episode messages must be in source order")
        if covered.intersection(ids):
            raise ValueError("Sequence episodes overlap; repeated coverage would inflate occurrence counts")
        covered.update(ids)
        recorded = [messages[identity] for identity in ids if messages[identity]["eligible"]]
        for length in (2, 3):
            for offset in range(len(recorded) - length + 1):
                window = recorded[offset:offset + length]
                sets = tuple(tuple(sorted(message["codes"], key=code_order.get)) for message in window)
                gaps = [_gap(first["id"], last["id"], messages) for first, last in zip(window, window[1:])]
                occurrence = {"episode_id": episode_id, "message_ids": [message["id"] for message in window],
                              "gapped": any(gap["gapped"] for gap in gaps),
                              "intervening_ids": sorted({identity for gap in gaps for identity in gap["intervening_ids"]},
                                                        key=lambda identity: messages[identity]["ordinal"]),
                              "excluded_between": sorted({identity for gap in gaps for identity in gap["excluded_intervening_ids"]},
                                                          key=lambda identity: messages[identity]["ordinal"])}
                patterns.setdefault(sets, []).append(occurrence)
    result = []
    for sets in sorted(patterns, key=lambda value: (len(value), value)):
        occurrences = patterns[sets]
        digest = sha256(json.dumps(sets, separators=(",", ":")).encode()).hexdigest()[:16]
        episode_ids = sorted({occurrence["episode_id"] for occurrence in occurrences})
        result.append({"id": "seq-" + digest, "length": len(sets), "code_sets": [list(value) for value in sets],
                       "count": len(occurrences), "episode_count": len(episode_ids), "episode_ids": episode_ids,
                       "occurrences": occurrences})
    return result


def _normalised_text(text):
    table = str.maketrans({"\u2018": "'", "\u2019": "'", "\u201c": '"', "\u201d": '"', "\u00a0": " ",
                          "\u2010": "-", "\u2011": "-", "\u2012": "-", "\u2013": "-", "\u2014": "-"})
    return " ".join(unicodedata.normalize("NFKC", text).translate(table).split()).casefold()


def validate_drafts(drafts, messages, article_blocks):
    validate_public_input(drafts, "drafts")
    versions = _index(drafts.get("versions", []), "draft version")
    articles = _index(article_blocks, "final article block")
    known_sources = set(messages)
    blocks_by_version = {}
    draft_ordinals = []
    for version_id, version in versions.items():
        for key in ("source_message", "request_message"):
            source = version.get(key)
            sources = source if isinstance(source, list) else [source]
            for identity in sources:
                if not isinstance(identity, str) or not re.fullmatch(r"B\d{3}", identity):
                    raise ValueError("Invalid draft " + key)
                known_sources.add(identity)
        if isinstance(version["source_message"], str):
            draft_ordinals.append(int(version["source_message"][1:]))
            requests = version["request_message"] if isinstance(version["request_message"], list) else [version["request_message"]]
            if any(int(request[1:]) >= draft_ordinals[-1] for request in requests):
                raise ValueError("Draft request must precede the recorded draft")
        blocks = _index(version.get("blocks"), "draft block")
        for block_id, block in blocks.items():
            if not block_id.startswith(version_id + "-"):
                raise ValueError("Draft block belongs to a different version")
            _text(block.get("text"), "draft block text")
        blocks_by_version[version_id] = blocks
    if draft_ordinals != sorted(set(draft_ordinals)):
        raise ValueError("Draft versions must be in recorded source order")
    for case in _index(drafts.get("repair_cases", []), "repair case").values():
        _references(case.get("source_ids", []), known_sources, "repair case sources")
        _references(case.get("final_article_block_ids", []), articles, "repair final article blocks")
        for evidence in _list(case.get("evidence", []), "repair evidence"):
            _references([evidence.get("source_id")], known_sources, "repair evidence source")
            if evidence.get("quote_representation") == "lightly_edited":
                identity, quote = evidence["source_id"], evidence.get("quote")
                if identity not in messages or not quote or messages[identity]["display_text"].count(quote) != 1:
                    raise ValueError("Edited repair quotation must match the public message exactly")
        for step in _list(case.get("steps", []), "repair case steps"):
            version_id = step.get("version_id")
            if version_id not in versions:
                raise ValueError("Unknown repair case draft version")
            _references(step.get("block_ids", []), blocks_by_version[version_id], "repair case blocks", nonempty=True)
            _references(step.get("source_ids", []), known_sources, "repair step sources")
            if "quote" in step:
                matches = sum(blocks_by_version[version_id][identity]["text"].count(step["quote"])
                              for identity in step["block_ids"])
                if not step["quote"] or matches != 1:
                    raise ValueError("Missing or ambiguous repair quotation")
    for link in _list(drafts.get("article_links", []), "article links"):
        if link.get("article_block_id") not in articles:
            raise ValueError("Unknown final article paragraph in article link")
        _references(link.get("source_ids", []), known_sources, "article link sources", nonempty=True)
    return list(versions.values())


def draft_analysis(versions, article_blocks):
    diffs = []
    for before, after in zip(versions, versions[1:]):
        first = re.findall(DIFF_TOKEN_REGEX, "\n\n".join(block["text"] for block in before["blocks"]))
        second = re.findall(DIFF_TOKEN_REGEX, "\n\n".join(block["text"] for block in after["blocks"]))
        matcher = SequenceMatcher(None, first, second, autojunk=False)
        counts = Counter()
        for tag, start_a, end_a, start_b, end_b in matcher.get_opcodes():
            if tag == "equal":
                counts["unchanged_tokens"] += end_a - start_a
            elif tag == "insert":
                counts["inserted_tokens"] += end_b - start_b
            elif tag == "delete":
                counts["deleted_tokens"] += end_a - start_a
            else:
                counts["replaced_before_tokens"] += end_a - start_a
                counts["replaced_after_tokens"] += end_b - start_b
        diffs.append({"from": before["id"], "to": after["id"],
                      "token_counts": {"before": len(first), "after": len(second)},
                      **{key: counts[key] for key in ("unchanged_tokens", "inserted_tokens", "deleted_tokens",
                                                     "replaced_before_tokens", "replaced_after_tokens")},
                      "ratio": _rounded(matcher.ratio()), "algorithm": "Python difflib.SequenceMatcher; autojunk=False",
                      "token_regex": DIFF_TOKEN_REGEX, "scope": "All public draft blocks, including headings and references",
                      "interpretation": "Token changes in these public versions; not intellectual contribution or learning shares."})

    # Fit one common vocabulary to all candidate body blocks and final body paragraphs.
    candidates = [(version["id"], block) for version in versions for block in version["blocks"]
                  if block.get("kind") != "heading" and not block.get("is_reference", False)]
    final = [block for block in article_blocks if block.get("kind") != "heading" and not block.get("is_reference", False)]
    vectors, _ = tfidf_vectors([block["text"] for _, block in candidates] + [block["text"] for block in final])
    draft_vectors, final_vectors = vectors[:len(candidates)], vectors[len(candidates):]
    alignments = []
    for paragraph, vector in zip(final, final_vectors):
        by_version = {}
        normalised = _normalised_text(paragraph["text"])
        for (version_id, block), candidate_vector in zip(candidates, draft_vectors):
            exact = normalised == _normalised_text(block["text"])
            score = sparse_cosine(vector, candidate_vector)
            if exact or (score is not None and score >= ALIGNMENT_THRESHOLD):
                item = {"draft_id": version_id, "block_id": block["id"],
                        "score": _rounded(score), "kind": "normalized_text_match" if exact else "lexical_candidate",
                        "source": "curated_public_draft", "review_status": "unreviewed_candidate"}
                by_version.setdefault(version_id, []).append(item)
        best = []
        for version_id in [version["id"] for version in versions]:
            matches = by_version.get(version_id, [])
            if not matches:
                continue
            matches.sort(key=lambda item: (item["kind"] != "normalized_text_match", -(item["score"] or 0), item["block_id"]))
            chosen = matches[0]
            chosen["equally_scored_candidates"] = sum(item["kind"] == chosen["kind"] and item["score"] == chosen["score"] for item in matches)
            best.append(chosen)
        alignments.append({"paragraph_id": paragraph["id"], "candidates": best,
                           "threshold": ALIGNMENT_THRESHOLD, "threshold_label": "Minimum TF–IDF cosine for a retrieval candidate",
                           "algorithm": "Normalised text equality, then TF–IDF cosine; highest candidate per draft version",
                           "normalization": "Unicode NFKC, typographic quotes and dashes, whitespace and case",
                           "interpretation": "Textual correspondences and retrieval candidates, not established historical influence."})
    return diffs, alignments


def analyze_development(corpus, drafts, article_blocks, embeddings=None, expected_message_ids=None):
    """Return validated public data and derived measures without side effects."""
    validate_public_input(corpus, "messages corpus")
    messages = _index(corpus.get("messages"), "message")
    codebook = _index(corpus.get("codebook"), "function code")
    topics = _index(corpus.get("topics"), "topic")
    if expected_message_ids is not None and list(messages) != list(expected_message_ids):
        raise ValueError("The public corpus must contain every expected message in order")
    ordinals = []
    for identity, message in messages.items():
        ordinal = message.get("ordinal")
        if type(ordinal) is not int or ordinal < 1 or identity != "B" + str(ordinal).zfill(3):
            raise ValueError("Message ID and ordinal differ")
        ordinals.append(ordinal)
        if message.get("actor") not in ACTORS:
            raise ValueError("Invalid message actor")
        if type(message.get("eligible")) is not bool:
            raise ValueError("Message eligibility must be explicit boolean")
        _text(message.get("display_text"), "public message text")
        _references(message.get("codes"), codebook, "message function codes")
        _references(message.get("topics"), topics, "message topics")
    if ordinals != sorted(set(ordinals)):
        raise ValueError("Messages must have unique increasing ordinals")
    for alias in _list(corpus.get("source_aliases", []), "source aliases"):
        current, previous = alias.get("message_id"), alias.get("existing_message_id")
        if current not in messages or previous != "M" + str(messages[current]["ordinal"]):
            raise ValueError("Source alias does not preserve the verified message numbering")
    eligible = [message for message in messages.values() if message["eligible"]]
    by_actor = {}
    for actor in ACTORS:
        all_count = sum(message["actor"] == actor for message in messages.values())
        eligible_count = sum(message["actor"] == actor for message in eligible)
        by_actor[actor] = {"all": all_count, "eligible": eligible_count, "excluded": all_count - eligible_count}
    counts = {"all_messages": len(messages), "eligible_messages": len(eligible),
              "excluded_messages": len(messages) - len(eligible), "by_actor": by_actor}
    matrix = {"ids": [message["id"] for message in eligible], "codes": list(codebook),
              "values": [[int(code in message["codes"]) for code in codebook] for message in eligible]}
    functions = _coded_counts(eligible, list(codebook))
    marginal = {row["code_id"]: row["count"] for row in functions}
    cooccurrences = []
    for first, second in combinations(codebook, 2):
        hits = [message["id"] for message in eligible if first in message["codes"] and second in message["codes"]]
        union = marginal[first] + marginal[second] - len(hits)
        cooccurrences.append({"code_ids": [first, second], "count": len(hits),
                              "marginal_counts": [marginal[first], marginal[second]], "union_count": union,
                              "jaccard": len(hits) / union if union else None, "message_ids": hits,
                              "denominator": len(eligible)})
    relations = []
    for relation in _index(corpus.get("relations", []), "relation").values():
        _references([relation.get("source"), relation.get("target")], messages, "relation endpoints")
        _text(relation.get("type"), "relation type")
        _text(relation.get("rationale"), "relation rationale")
        relations.append({**deepcopy(relation), **_gap(relation["source"], relation["target"], messages)})
    uptake = []
    for item in _index(corpus.get("uptake", []), "uptake").values():
        _references([item.get("source"), item.get("response")], messages, "uptake endpoints")
        _text(item.get("status"), "uptake status")
        _text(item.get("rationale"), "uptake rationale")
        uptake.append({**deepcopy(item), **_gap(item["source"], item["response"], messages)})
    patterns = []
    for pattern in _index(corpus.get("patterns", []), "supplied pattern").values():
        ids = _references(pattern.get("message_ids"), messages, "supplied pattern messages", nonempty=True)
        if ids != sorted(ids, key=lambda identity: messages[identity]["ordinal"]):
            raise ValueError("Pattern messages must be in source order")
        gaps = [_gap(first, last, messages) for first, last in zip(ids, ids[1:])]
        patterns.append({**deepcopy(pattern), "gapped": any(gap["gapped"] for gap in gaps),
                         "eligible_message_ids": [identity for identity in ids if messages[identity]["eligible"]]})
    versions = validate_drafts(drafts, messages, article_blocks)
    diffs, alignments = draft_analysis(versions, article_blocks)
    code_order = {code: index for index, code in enumerate(codebook)}
    metrics = {
        "counts": counts, "function_matrix": matrix, "function_counts": functions,
        "cooccurrence": cooccurrences, "topic_counts": _coded_counts(eligible, list(topics), "topics"),
        "lexical": lexical_analysis(eligible), "semantic": semantic_analysis(eligible, embeddings),
        "sequence_patterns": sequence_patterns(corpus.get("episodes", []), messages, code_order),
        "sequence_method": "Length-two/three windows of simultaneous code sets within explicit, nonoverlapping analyst-selected episodes. Ineligible messages are excluded; resulting gaps remain marked. Counts concern this selection only.",
        "draft_diffs": diffs, "final_alignments": alignments,
        "counting_note": "Function and topic denominators use eligible public messages, including uncoded eligible messages. Speaker rates use eligible messages by that speaker. Multi-label proportions need not sum to one. All-message coverage is separate.",
    }
    families = {}
    for pattern in patterns:
        family = pattern.get("family", pattern["id"])
        families.setdefault(family, []).append(pattern)
    metrics["selected_pattern_counts"] = [{
        "family": family, "count": len(items), "pattern_ids": [item["id"] for item in items],
        "occurrences": [{"pattern_id": item["id"], "message_ids": item["message_ids"],
                         "gapped": item["gapped"]} for item in items],
        "basis": "Number of explicitly supplied illustrative occurrences, not exhaustive prevalence or independent learning observations.",
    } for family, items in families.items()]
    output = deepcopy(corpus)
    output.update({"messages": list(deepcopy(messages).values()), "codebook": list(deepcopy(codebook).values()),
                   "topics": list(deepcopy(topics).values()), "relations": relations, "uptake": uptake,
                   "patterns": patterns, "metrics": metrics, "drafts": deepcopy(drafts), "article": deepcopy(article_blocks)})
    return output
