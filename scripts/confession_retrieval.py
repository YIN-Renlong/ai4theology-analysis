"""Compare ranked neighbours with annotated pairs and an adjacency baseline.

All inputs are already public. Candidate selection uses matrix scores and the
original role, position and thread only. Relationships enter after ranking.
Coverage concerns this provisional register. Other pairs remain unassessed.
"""
from collections import defaultdict
from itertools import combinations

from development_statistics import K_VALUES


def _pair(a, b):
    """Canonical key for counting only. Preserve direction on the record."""
    return tuple(sorted((a, b)))


def _ranks(metric, allowed):
    """Lowest rank from either endpoint, after applying the candidate filter."""
    ids, matrix = metric['ids'], metric['matrix']
    usable = [i for i in range(len(ids)) if matrix[i][i] is not None]
    best = {}
    for i in usable:
        # Matrix order breaks ties consistently with the published networks.
        candidates = [j for j in usable if i != j and allowed(ids[i], ids[j])]
        candidates.sort(key=lambda j: (-matrix[i][j], j))
        for rank, j in enumerate(candidates, 1):
            key = _pair(ids[i], ids[j])
            best[key] = min(best.get(key, rank), rank)
    return best


def _check_union(graphs, metric, k, candidates):
    """Guard against divergence from the independently built network view."""
    matches = [g for g in graphs[f'k{k}'] if g['metric'] == metric and g['mode'] == 'union']
    if len(matches) != 1 or {_pair(e['source'], e['target']) for e in matches[0]['edges']} != candidates:
        raise ValueError(f'Unrestricted retrieval differs from {metric} union graph at k={k}')


def build_retrieval(result):
    """Build the fixed-corpus comparison from an analyze_confession result."""
    messages = {row['id']: row for row in result['messages']}
    ids = [key for key, msg in messages.items() if msg['eligible']]
    eligible = set(ids)

    def opposite(a, b):
        return messages[a]['speaker'] != messages[b]['speaker']

    def local_opposite(a, b):
        return opposite(a, b) and messages[a]['thread'] == messages[b]['thread']

    def consecutive(a, b):
        x, y = messages[a], messages[b]
        return x['thread'] == y['thread'] and abs(x['position'] - y['position']) == 1

    # Never bridge an excluded message or concatenate two threads.
    adjacent = {_pair(a, b) for a, b in combinations(ids, 2) if consecutive(a, b)}
    annotations = defaultdict(list)
    for rel in result['relationships']:
        annotations[_pair(rel['source'], rel['target'])].append(rel)
    reference = {p for p in annotations if eligible.issuperset(p)}
    local = {p for p in reference if local_opposite(*p)}
    challenges = {p for p in local if any(r['type'] == 'challenges' for r in annotations[p])}
    corpus = {
        'indexed': len(messages), 'eligible': len(ids), 'raw_labels': len(result['relationships']),
        'unique_pairs': len(annotations), 'eligible_pairs': len(reference),
        'eligible_local_cross_role': len(local), 'local_challenges': len(challenges),
        'adjacent_candidates': len(adjacent), 'adjacent_covered': len(adjacent & local),
        'adjacent_challenges': len(adjacent & challenges),
        'ineligible': [list(p) for p in sorted(annotations.keys() - reference)],
        'adjacent_missing': [list(p) for p in sorted(local - adjacent)],
    }
    ranks, comparisons = {}, []
    scopes = [('all', lambda a, b: True), ('opposite', opposite), ('local_opposite', local_opposite)]
    for metric in ('semantic', 'lexical'):
        if not result.get(metric) or not result[metric].get('available'):
            continue
        if result[metric]['ids'] != ids:
            raise ValueError(f'Unexpected message order in {metric} similarity matrix')
        for scope, allowed in scopes:
            best = _ranks(result[metric], allowed)
            ranks[f'{metric}_{scope}'] = best
            for k in K_VALUES:
                graph = {p for p, rank in best.items() if rank <= k}
                if scope == 'all':
                    _check_union(result['neighbours'], metric, k, graph)
                combined = graph | adjacent
                comparisons.append({
                    'metric': metric, 'scope': scope, 'k': k, 'all_pairs': len(graph),
                    'same_speaker': sum(not opposite(*p) for p in graph),
                    'matched_eligible': len(graph & reference) if scope == 'all' else None,
                    'matched_local': len(graph & local), 'challenge_hits': len(graph & challenges),
                    'added_to_adjacency': [list(p) for p in sorted((graph & local) - adjacent)],
                    'candidates_with_adjacency': len(combined),
                    'matched_local_with_adjacency': len(combined & local),
                    'challenge_hits_with_adjacency': len(combined & challenges),
                })
    pairs = []
    for key in sorted(reference):
        rows = annotations[key]
        challenge = next((r for r in rows if r['type'] == 'challenges'), None)
        # The annotation carries direction, even when the lookup key is reversed.
        first = challenge or rows[0]
        source, target = first['source'], first['target']
        pairs.append({
            'a': key[0], 'b': key[1], 'source': source, 'target': target,
            'labels': [r['type'] for r in rows], 'relation_ids': [r['id'] for r in rows],
            'challenge_direction': (messages[source]['speaker'] + '_to_' + messages[target]['speaker']
                                    if challenge else None),
            'adjacent': key in adjacent, 'local_cross': key in local,
            'ranks': {name: values.get(key) for name, values in ranks.items()},
        })
    return {'corpus': corpus, 'retrieval': comparisons, 'pairs': pairs}
