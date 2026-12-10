"""Source-linked descriptive statistics for the public development corpus.

This module uses only the Python standard library. PCA is computed from the
centered cosine Gram matrix of unit embeddings; no random layout or substitute
semantic score is used. Supplied function labels remain interpretive coding.
"""
from hashlib import sha256
import math


ACTORS = ("human", "assistant")
K_VALUES = (2, 3, 5)


def _number(value):
    return type(value) in (int, float) and math.isfinite(value)


def _round(value):
    return round(value, 12) if value is not None else None


def _validate_messages(messages, codebook):
    codes = [code["id"] for code in codebook]
    if len(set(codes)) != len(codes):
        raise ValueError("Duplicate function code")
    allowed = set(codes)
    ids, ordinals = set(), set()
    for message in messages:
        identity, ordinal = message.get("id"), message.get("ordinal")
        if not isinstance(identity, str) or not identity or identity in ids:
            raise ValueError("Invalid or duplicate message ID")
        if type(ordinal) is not int or ordinal < 1 or ordinal in ordinals:
            raise ValueError("Invalid or duplicate source ordinal")
        if message.get("actor") not in ACTORS or type(message.get("eligible")) is not bool:
            raise ValueError("Invalid actor or missing message eligibility")
        labels = message.get("codes")
        if (not isinstance(labels, list) or len(labels) != len(set(labels))
                or any(label not in allowed for label in labels)):
            raise ValueError("Unknown or repeated message function code")
        ids.add(identity); ordinals.add(ordinal)
    return sorted(messages, key=lambda message: message["ordinal"]), codes


def _semantic_kernel(messages, semantic, embeddings=None):
    """Select the current eligible subset, so masking recomputes all geometry."""
    ids = [message["id"] for message in messages]
    if semantic and semantic.get("available"):
        source_ids, source = semantic.get("ids"), semantic.get("matrix")
        if not isinstance(source_ids, list) or len(set(source_ids)) != len(source_ids):
            raise ValueError("Invalid semantic matrix IDs")
        size = len(source_ids)
        if (not isinstance(source, list) or len(source) != size
                or any(not isinstance(row, list) or len(row) != size for row in source)):
            raise ValueError("Semantic matrix dimensions differ from IDs")
        indices = {identity: index for index, identity in enumerate(source_ids)}
        if any(identity not in indices for identity in ids):
            raise ValueError("Eligible message missing from semantic matrix")
        if "input_sha256s" in semantic:
            hashes = semantic["input_sha256s"]
            if not isinstance(hashes, dict):
                raise ValueError("Invalid semantic input hashes")
            for message in messages:
                digest = sha256(message.get("display_text", "").encode("utf-8")).hexdigest()
                if hashes.get(message["id"]) != digest:
                    raise ValueError("Stale semantic matrix text: " + message["id"])
        matrix = [[source[indices[first]][indices[second]] for second in ids] for first in ids]
        provenance = {key: semantic[key] for key in ("model", "revision", "dimension", "pooling", "normalization")
                      if key in semantic}
        provenance["input"] = "Verified cosine matrix from the development analysis"
    elif embeddings is not None:
        source_ids, vectors = embeddings.get("ids"), embeddings.get("vectors")
        if (not isinstance(source_ids, list) or len(set(source_ids)) != len(source_ids)
                or not isinstance(vectors, list) or len(vectors) != len(source_ids)):
            raise ValueError("Invalid embedding records")
        indices = {identity: index for index, identity in enumerate(source_ids)}
        hashes = embeddings.get("input_sha256s", {})
        chosen = []
        dimension = embeddings.get("dimension")
        if type(dimension) is not int or dimension < 1:
            raise ValueError("Invalid embedding dimension")
        for message in messages:
            identity = message["id"]
            if identity not in indices:
                raise ValueError("Eligible message missing from embeddings")
            digest = sha256(message.get("display_text", "").encode("utf-8")).hexdigest()
            if hashes.get(identity) != digest:
                raise ValueError("Stale semantic embedding: " + identity)
            vector = vectors[indices[identity]]
            if not isinstance(vector, list) or len(vector) != dimension or not all(_number(value) for value in vector):
                raise ValueError("Invalid embedding vector")
            norm = math.sqrt(sum(value * value for value in vector))
            if norm == 0:
                raise ValueError("Zero semantic embedding vector")
            chosen.append([value / norm for value in vector])
        matrix = [[sum(a * b for a, b in zip(first, second)) for second in chosen] for first in chosen]
        provenance = {key: embeddings[key] for key in ("model", "revision", "dimension", "pooling", "normalization")
                      if key in embeddings}
        provenance["input"] = "Cosine matrix recomputed from public-text-verified, unit-normalized embeddings"
    else:
        return None, {"reason": "Verified semantic embeddings are unavailable; no semantic statistics are substituted."}
    if any(not _number(value) or not -1.00000001 <= value <= 1.00000001 for row in matrix for value in row):
        raise ValueError("Nonfinite or invalid cosine value")
    for i, row in enumerate(matrix):
        for j, value in enumerate(row):
            if abs(value - matrix[j][i]) > 1e-9:
                raise ValueError("Semantic matrix must be symmetric")
        if abs(row[i] - 1) > 1e-8:
            raise ValueError("PCA requires a unit-embedding cosine Gram matrix")
    # Remove only harmless numerical asymmetry, not substantive information.
    matrix = [[(matrix[i][j] + matrix[j][i]) / 2 for j in range(len(ids))] for i in range(len(ids))]
    return matrix, provenance


def symmetric_eigendecomposition(matrix, tolerance=1e-13, max_sweeps=100):
    """Cyclic Jacobi rotations for a real symmetric matrix.

    Returns eigenvalues in descending order and corresponding column vectors.
    The input is copied. The deterministic rotation order avoids random seeds.
    """
    size = len(matrix)
    if any(len(row) != size for row in matrix):
        raise ValueError("Eigendecomposition requires a square matrix")
    if any(not _number(value) for row in matrix for value in row):
        raise ValueError("Nonfinite eigendecomposition input")
    if any(abs(matrix[i][j] - matrix[j][i]) > 1e-9 for i in range(size) for j in range(i)):
        raise ValueError("Eigendecomposition requires symmetry")
    working = [list(row) for row in matrix]
    vectors = [[float(i == j) for j in range(size)] for i in range(size)]
    scale = max(1.0, max((abs(value) for row in matrix for value in row), default=0.0))
    threshold = tolerance * scale
    converged = size < 2
    for _ in range(max_sweeps):
        maximum = max((abs(working[i][j]) for i in range(size) for j in range(i + 1, size)), default=0.0)
        if maximum <= threshold:
            converged = True
            break
        for p in range(size - 1):
            for q in range(p + 1, size):
                off_diagonal = working[p][q]
                if abs(off_diagonal) <= threshold:
                    continue
                tau = (working[q][q] - working[p][p]) / (2 * off_diagonal)
                tangent = math.copysign(1.0, tau) / (abs(tau) + math.hypot(1.0, tau))
                cosine = 1 / math.sqrt(1 + tangent * tangent)
                sine = tangent * cosine
                working[p][p] -= tangent * off_diagonal
                working[q][q] += tangent * off_diagonal
                working[p][q] = working[q][p] = 0.0
                for r in range(size):
                    if r not in (p, q):
                        first, second = working[r][p], working[r][q]
                        working[r][p] = working[p][r] = cosine * first - sine * second
                        working[r][q] = working[q][r] = sine * first + cosine * second
                    first, second = vectors[r][p], vectors[r][q]
                    vectors[r][p] = cosine * first - sine * second
                    vectors[r][q] = sine * first + cosine * second
    if not converged:
        maximum = max((abs(working[i][j]) for i in range(size) for j in range(i + 1, size)), default=0.0)
        if maximum > threshold:
            raise ValueError("Jacobi eigendecomposition did not converge")
    order = sorted(range(size), key=lambda index: (-working[index][index], index))
    return [working[index][index] for index in order], [[vectors[row][index] for row in range(size)] for index in order]


def _nearest(matrix, count):
    return [sorted((j for j in range(len(matrix)) if j != i), key=lambda j: (-matrix[i][j], j))[:count]
            for i in range(len(matrix))]


def _pca(messages, matrix):
    size = len(messages)
    ids = [message["id"] for message in messages]
    if size == 0:
        return {"available": False, "ids": [], "coordinates": [], "reason": "No eligible messages remain."}
    row_means = [sum(row) / size for row in matrix]
    grand_mean = sum(row_means) / size
    centered = [[matrix[i][j] - row_means[i] - row_means[j] + grand_mean for j in range(size)] for i in range(size)]
    eigenvalues, eigenvectors = symmetric_eigendecomposition(centered)
    trace = sum(centered[i][i] for i in range(size))
    if min(eigenvalues, default=0) < -1e-8 * max(1, abs(trace)):
        raise ValueError("Semantic Gram matrix is not positive semidefinite")
    eigenvalues = [max(0.0, value) for value in eigenvalues]
    total = sum(eigenvalues)
    # Canonical sign: largest-magnitude coordinate is positive; source order breaks ties.
    for vector in eigenvectors:
        pivot = max(range(size), key=lambda index: (abs(vector[index]), -index))
        if vector[pivot] < 0:
            for index in range(size):
                vector[index] *= -1
    coordinates = []
    for index in range(size):
        coordinates.append([eigenvectors[axis][index] * math.sqrt(eigenvalues[axis]) if axis < size else 0.0
                            for axis in range(2)])
    axes = [{"component": axis + 1,
             "eigenvalue": _round(eigenvalues[axis] if axis < size else 0.0),
             "variance": _round(eigenvalues[axis] / (size - 1)) if axis < size and size > 1 else 0.0,
             "explained_variance_ratio": _round(eigenvalues[axis] / total) if axis < size and total > 1e-12 else 0.0}
            for axis in range(2)]
    effective_k = min(3, size - 1)
    original = _nearest(matrix, effective_k)
    projected = [sorted((j for j in range(size) if j != i),
                        key=lambda j: (sum((coordinates[i][axis] - coordinates[j][axis]) ** 2 for axis in range(2)), j))[:effective_k]
                 for i in range(size)]
    preservation = [{"id": identity, "original_ids": [ids[j] for j in original[i]],
                     "projected_ids": [ids[j] for j in projected[i]],
                     "overlap": len(set(original[i]).intersection(projected[i])),
                     "rate": len(set(original[i]).intersection(projected[i])) / effective_k if effective_k else None}
                    for i, identity in enumerate(ids)]
    return {
        "available": True, "ids": ids,
        "coordinates": [{"id": message["id"], "actor": message["actor"], "ordinal": message["ordinal"],
                         "x": _round(point[0]), "y": _round(point[1])} for message, point in zip(messages, coordinates)],
        "axes": axes, "explained_variance_ratio_2d": _round(sum(eigenvalues[:2]) / total) if total > 1e-12 else 0.0,
        "total_variance": _round(total / (size - 1)) if size > 1 else 0.0,
        "centered_gram_trace": _round(trace), "degenerate": total <= 1e-12,
        "neighbour_preservation": {"k": 3, "effective_k": effective_k,
                                   "mean_overlap": _round(sum(row["rate"] for row in preservation) / size) if effective_k else None,
                                   "per_message": preservation,
                                   "method": "Per message, size of intersection of original cosine top-k and projected Euclidean top-k, divided by k; then arithmetic mean."},
        "method": "PCA of centered unit embeddings via J K J, where K is the cosine Gram matrix and J=I−11ᵀ/n. Deterministic cyclic Jacobi eigendecomposition; coordinates sqrt(eigenvalue) × eigenvector. Covariance variances divide Gram eigenvalues by n−1.",
        "interpretation": "A two-dimensional approximation of model text similarity. Axes have no assigned theological meaning. Explained variance and neighbour preservation describe information lost in projection.",
        "tie_rule": "Neighbour ties use source order. PCA axis signs put the largest-magnitude coordinate on the positive side; orientation within tied eigenspaces is not substantive.",
    }


def _knn(messages, matrix, relations):
    ids = [message["id"] for message in messages]
    size = len(ids)
    relation_ids = {}
    for relation in relations:
        if relation.get("source") in ids and relation.get("target") in ids:
            pair = frozenset((relation["source"], relation["target"]))
            relation_ids.setdefault(pair, []).append(relation["id"])
    graphs = []
    for requested_k in K_VALUES:
        count = min(requested_k, max(0, size - 1))
        neighbours = _nearest(matrix, count)
        for mode in ("union", "mutual"):
            edges, adjacency = [], [set() for _ in range(size)]
            for first in range(size):
                for second in range(first + 1, size):
                    a, b = second in neighbours[first], first in neighbours[second]
                    keep = (a or b) if mode == "union" else (a and b)
                    if keep:
                        adjacency[first].add(second); adjacency[second].add(first)
                        edges.append({"source": ids[first], "target": ids[second], "weight": _round(matrix[first][second]),
                                      "selected_by": ([ids[first]] if a else []) + ([ids[second]] if b else []),
                                      "relation_ids": relation_ids.get(frozenset((ids[first], ids[second])), [])})
            components, visited = [], set()
            for seed in range(size):
                if seed in visited:
                    continue
                pending, component = [seed], []
                visited.add(seed)
                while pending:
                    current = pending.pop()
                    component.append(current)
                    for target in sorted(adjacency[current], reverse=True):
                        if target not in visited:
                            visited.add(target); pending.append(target)
                components.append([ids[index] for index in sorted(component)])
            graphs.append({"k": requested_k, "effective_k": count, "mode": mode, "edges": edges,
                           "nodes": [{"id": identity, "degree": len(adjacency[index])} for index, identity in enumerate(ids)],
                           "neighbours": [{"id": identity, "ids": [ids[index] for index in neighbours[i]]} for i, identity in enumerate(ids)],
                           "edge_count": len(edges), "components": components, "component_count": len(components),
                           "isolated_count": sum(not values for values in adjacency)})
    return {"available": True, "ids": ids, "graphs": graphs,
            "method": "Each message selects its k highest cosine neighbours, excluding itself. Union retains an undirected edge if either endpoint selects the other; mutual requires both. Ties use source order. Edges retain original cosine weights; degree and connected components use undirected unweighted topology.",
            "interpretation": "Neighbour-rank graphs, not causal, chronological, or validated conceptual networks. Connectivity depends on k and the union/mutual rule; it is not evidence of coherent understanding."}


def _transitions(messages, codes):
    size = len(codes)
    code_index = {code: index for index, code in enumerate(codes)}
    groups = {name: {"pair_count": 0, "source_denominators": [0] * size,
                     "counts": [[0] * size for _ in codes],
                     "evidence_pairs": [[[] for _ in codes] for _ in codes], "pairs": []}
              for name in ("all", "human_to_assistant", "assistant_to_human")}
    for first, second in zip(messages, messages[1:]):
        if not first["eligible"] or not second["eligible"] or second["ordinal"] != first["ordinal"] + 1:
            continue
        pair = {"id": first["id"] + "--" + second["id"], "source": first["id"], "target": second["id"]}
        names = ["all"]
        direction = first["actor"] + "_to_" + second["actor"]
        if direction in groups:
            names.append(direction)
        for name in names:
            group = groups[name]
            group["pair_count"] += 1
            group["pairs"].append(dict(pair))
            for source_code in first["codes"]:
                i = code_index[source_code]
                group["source_denominators"][i] += 1
                for target_code in second["codes"]:
                    j = code_index[target_code]
                    group["counts"][i][j] += 1
                    group["evidence_pairs"][i][j].append(dict(pair))
    for group in groups.values():
        group["rates"] = [[count / denominator if denominator else None for count in row]
                          for row, denominator in zip(group["counts"], group["source_denominators"])]
    return {"codes": list(codes), "groups": groups,
            "method": "Only consecutive source ordinals whose two messages are both eligible. Each adjacent pair contributes at most once to a source-code/target-code cell. Row denominator: eligible adjacent pairs whose source carries that code. Simultaneous labels remain sets; a multi-coded destination can contribute to several cells, so row rates need not sum to one. No skipped or excluded message is bridged.",
            "interpretation": "Descriptive transitions of supplied function labels within this record; not transition probabilities between exclusive states, causal responses, or measured learning."}


def _recurrence(messages, all_messages, matrix):
    records = []
    for current, message in enumerate(messages):
        def comparison(previous):
            source = messages[previous]
            between = [item for item in all_messages if source["ordinal"] < item["ordinal"] < message["ordinal"]]
            distance = message["ordinal"] - source["ordinal"]
            return {"id": source["id"], "score": _round(matrix[current][previous]),
                    "source_ids": [source["id"], message["id"]], "ordinal_gap": distance,
                    "adjacent": distance == 1, "intervening_ids": [item["id"] for item in between],
                    "excluded_between": [item["id"] for item in between if not item["eligible"]]}
        candidates = [index for index in range(current) if message["ordinal"] - messages[index]["ordinal"] >= 3]
        best = min(candidates, key=lambda index: (-matrix[current][index], index)) if candidates else None
        earlier = comparison(best) if best is not None else None
        if earlier is not None:
            earlier["candidate_count"] = len(candidates)
            earlier["tied_ids"] = [messages[index]["id"] for index in candidates if matrix[current][index] == matrix[current][best]]
        records.append({"id": message["id"], "ordinal": message["ordinal"],
                        "previous": comparison(current - 1) if current else None,
                        "earlier_nonadjacent": earlier, "earlier_candidate_count": len(candidates)})
    return {"available": True, "records": records,
            "method": "For each eligible message, compare its cosine with the nearest preceding eligible message, and separately select the highest cosine among earlier eligible messages at source-ordinal distance ≥3. Equal scores choose the earliest source ordinal; tied IDs and opportunity-set size are retained.",
            "interpretation": "Textual recurrence within this record. The available earlier comparison set grows over time, so maxima are not novelty, progress, influence, or learning measures. Previous eligible messages may be separated by excluded source turns; gaps remain explicit."}


def _speaker_profiles(messages, codes):
    result = []
    for actor in ACTORS:
        selected = [message for message in messages if message["actor"] == actor]
        rows = []
        for code in codes:
            hits = [message["id"] for message in selected if code in message["codes"]]
            rows.append({"code_id": code, "count": len(hits), "rate": len(hits) / len(selected) if selected else None,
                         "message_ids": hits})
        result.append({"actor": actor, "denominator": len(selected), "functions": rows})
    return result


def analyze_statistics(messages, codebook, relations, semantic, embeddings=None):
    """Recompute descriptive metrics for the current eligible-message subset."""
    ordered, codes = _validate_messages(messages, codebook)
    eligible = [message for message in ordered if message["eligible"]]
    matrix, provenance = _semantic_kernel(eligible, semantic, embeddings)
    result = {"schema_version": 1, "all_message_count": len(ordered), "eligible_message_count": len(eligible),
              "eligible_ids": [message["id"] for message in eligible],
              "transitions": _transitions(ordered, codes), "speaker_profiles": _speaker_profiles(eligible, codes),
              "semantic_provenance": provenance,
              "scope_note": "All metrics are recomputed from the currently eligible public messages. Masking changes centering, neighbours, recurrence candidates, and denominators; source ordinals remain fixed."}
    if matrix is None:
        unavailable = {"available": False, "reason": provenance["reason"]}
        result.update({"pca": {**unavailable, "ids": [], "coordinates": []},
                       "knn": {**unavailable, "ids": [], "graphs": []},
                       "recurrence": {**unavailable, "records": []}})
    else:
        result.update({"pca": _pca(eligible, matrix), "knn": _knn(eligible, matrix, relations),
                       "recurrence": _recurrence(eligible, ordered, matrix)})
    return result
