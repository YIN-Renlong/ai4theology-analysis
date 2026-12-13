"""Descriptive reply associations and annotated paths for the confession case.

The two units differ. A consecutive pair counts once, regardless of the number
of annotations. A path follows two directed annotations and can span gaps.
Neither unit represents an independent learner or a measured learning gain.
"""
from collections import Counter, defaultdict
from itertools import product
from math import sqrt


def annotated_paths(messages, relationships):
    """Join two forward links at a shared, eligible message in the same thread.

    Every pair of link IDs preserves its own interpretation. Different paths
    can share messages, including when a link carries several annotations.
    """
    eligible = {m['id']: m for m in messages if m['eligible']}
    outgoing = defaultdict(list)
    for link in relationships:
        start, end = eligible.get(link['source']), eligible.get(link['target'])
        if (start and end and start['thread'] == end['thread']
                and start['position'] < end['position']):
            outgoing[start['id']].append(link)
    paths = []
    for source, message in eligible.items():
        for first in outgoing.get(source, ()):
            for second in outgoing.get(first['target'], ()):
                paths.append({
                    'thread': message['thread'],
                    'ids': [source, first['target'], second['target']],
                    'links': [first['id'], second['id']],
                    'types': [first['type'], second['type']],
                })
    return paths


def _associations(pairs, messages, codes, thread, direction):
    """Compare presence of each response function with and without a source code."""
    starts, ends, both = Counter(), Counter(), Counter()
    for pair in pairs:
        source = messages[pair['source']]['functions']
        target = messages[pair['target']]['functions']
        starts.update(source)
        ends.update(target)
        both.update(product(source, target))
    for x, y in product(codes, repeat=2):
        a = both[x, y]
        b, c = starts[x] - a, ends[y] - a
        d = len(pairs) - a - b - c
        # For binary inputs phi equals Spearman's rho with average tied ranks.
        denominator = sqrt((a + b) * (c + d) * (a + c) * (b + d))
        phi = round((a*d - b*c) / denominator, 12) if denominator else None
        delta = round(a / (a + b) - c / (c + d), 12) if (a + b) and (c + d) else None
        yield {'thread': thread, 'direction': direction, 'source': x, 'target': y,
               'a': a, 'b': b, 'c': c, 'd': d, 'phi': phi, 'delta': delta}


def build_dynamics(result):
    """Reuse the validated adjacent, opposite-speaker pairs in the transition view."""
    messages = {m['id']: m for m in result['messages']}
    codes = [row['id'] for row in result['codebook']['functions']]
    links = defaultdict(list)
    for link in result['relationships']:
        links[link['source'], link['target']].append(link['id'])
    pairs, associations = [], []
    for direction, key in [('human', 'human_to_assistant'), ('assistant', 'assistant_to_human')]:
        group = result['stats']['transitions'][key]['pairs']
        for pair in group:
            source, target = pair['source'], pair['target']
            pairs.append({'source': source, 'target': target, 'thread': messages[source]['thread'],
                          'direction': direction, 'links': links[source, target]})
        associations.extend(_associations(group, messages, codes, 'all', direction))
        for thread in result['threads']:
            local = [p for p in group if messages[p['source']]['thread'] == thread['id']]
            associations.extend(_associations(local, messages, codes, thread['id'], direction))
    return {'pairs': pairs, 'associations': associations,
            'paths': annotated_paths(result['messages'], result['relationships'])}
