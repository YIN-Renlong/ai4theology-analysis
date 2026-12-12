"""Regression checks for the public retrieval comparison and its counting units."""
from copy import deepcopy
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from confession_retrieval import build_retrieval
from development_statistics import _knn


def fixture():
    messages = [
        dict(id=f'{thread}-{i:03d}', thread=thread, position=i, eligible=i != 3,
             speaker='human' if i % 2 else 'assistant', text='Excluded metadata')
        for thread, size in [('F3', 6), ('F1', 1)] for i in range(1, size + 1)
    ]
    eligible = [m for m in messages if m['eligible']]
    ids = [m['id'] for m in eligible]
    # Tied cosine scores, except that F3-005 has no lexical vector.
    valid = [i for i, identity in enumerate(ids) if identity != 'F3-005']
    matrix = [[int(i == j) if i in valid and j in valid else None
               for j in range(len(ids))] for i in range(len(ids))]
    graphs = _knn([eligible[i] for i in valid],
                  [[matrix[i][j] for j in valid] for i in valid], [])['graphs']
    relations = [
        ('F3-001', 'F3-002', 'develops'), ('F3-001', 'F3-002', 'challenges'),
        ('F3-002', 'F3-003', 'qualifies'), ('F3-002', 'F3-006', 'returns_to'),
        ('F3-004', 'F3-005', 'develops'), ('F3-001', 'F3-006', 'applies'),
        ('F3-006', 'F1-001', 'returns_to'),
    ]
    return {
        'messages': messages,
        'lexical': {'available': True, 'ids': ids, 'matrix': matrix},
        'semantic': {'available': False},
        'neighbours': {f'k{k}': [dict(g, metric='lexical') for g in graphs if g['k'] == k]
                       for k in (2, 3, 5)},
        'relationships': [dict(id=f'R{i}', source=a, target=b, type=kind, rationale='Excluded metadata')
                          for i, (a, b, kind) in enumerate(relations)],
    }


class RetrievalTests(unittest.TestCase):
    def test_pair_units_direction_and_adjacency(self):
        audit = build_retrieval(fixture())
        corpus = audit['corpus']
        self.assertEqual((corpus['raw_labels'], corpus['unique_pairs'], corpus['eligible_pairs']), (7, 6, 5))
        self.assertEqual(corpus['ineligible'], [['F3-002', 'F3-003']])
        self.assertEqual(corpus['eligible_local_cross_role'], 3)
        self.assertEqual((corpus['adjacent_candidates'], corpus['adjacent_covered']), (3, 2))
        self.assertEqual(corpus['adjacent_missing'], [['F3-001', 'F3-006']])
        pairs = {p['source']: p for p in audit['pairs'] if p['target'] in ('F3-002', 'F1-001')}
        self.assertEqual(pairs['F3-001']['relation_ids'], ['R0', 'R1'])
        self.assertEqual(pairs['F3-001']['challenge_direction'], 'human_to_assistant')
        self.assertFalse(pairs['F3-006']['local_cross'])
        self.assertEqual(pairs['F3-006']['ranks'],
                         {'lexical_all': 4, 'lexical_opposite': 2, 'lexical_local_opposite': None})

    def test_either_endpoint_and_undefined_vectors_without_semantic(self):
        result = fixture()
        del result['semantic']
        audit = build_retrieval(result)
        self.assertEqual(len(audit['retrieval']), 9)
        pairs = {tuple(p['relation_ids']): p for p in audit['pairs']}
        self.assertTrue(all(v is None for v in pairs['R4',]['ranks'].values()))
        self.assertIsNone(pairs['R3',]['ranks']['lexical_opposite'])
        # F3-006 selects F3-001 first, even though the reverse rank is third.
        self.assertEqual(pairs['R5',]['ranks']['lexical_all'], 1)
        local = next(r for r in audit['retrieval'] if r['scope'] == 'local_opposite' and r['k'] == 2)
        self.assertEqual((local['all_pairs'], local['matched_local'], local['challenge_hits']), (3, 2, 1))
        self.assertEqual(local['added_to_adjacency'], [['F3-001', 'F3-006']])
        self.assertEqual((local['candidates_with_adjacency'], local['matched_local_with_adjacency']), (5, 3))

    def test_public_output_and_candidate_independence_of_annotations(self):
        result = fixture()
        before = deepcopy(result)
        audit = build_retrieval(result)
        self.assertEqual(result, before)
        encoded = json.dumps(audit, allow_nan=False)
        self.assertNotIn('Excluded metadata', encoded)
        self.assertEqual(audit, json.loads(encoded))
        result['relationships'].clear()
        unlabelled = build_retrieval(result)
        self.assertEqual(unlabelled['pairs'], [])
        for row, other in zip(audit['retrieval'], unlabelled['retrieval']):
            for key in ('all_pairs', 'same_speaker', 'candidates_with_adjacency'):
                self.assertEqual(row[key], other[key])

    def test_stale_matrix_and_network_rejected(self):
        result = fixture()
        result['lexical']['ids'].reverse()
        with self.assertRaisesRegex(ValueError, 'message order'):
            build_retrieval(result)
        result = fixture()
        graph = next(g for g in result['neighbours']['k3'] if g['mode'] == 'union')
        graph['edges'].pop()
        with self.assertRaisesRegex(ValueError, 'lexical union graph at k=3'):
            build_retrieval(result)

    def test_published_register(self):
        audit = build_retrieval(json.loads((ROOT / 'site/data/confession-analysis.json').read_text()))
        c = audit['corpus']
        self.assertEqual((c['eligible_pairs'], c['eligible_local_cross_role'], c['local_challenges']), (55, 47, 10))
        self.assertEqual((c['adjacent_candidates'], c['adjacent_covered'], c['adjacent_challenges']), (79, 42, 10))
        rows = {(r['metric'], r['scope']): r for r in audit['retrieval'] if r['k'] == 3}
        full = rows['semantic', 'all']
        self.assertEqual((full['all_pairs'], full['same_speaker'], full['matched_eligible']), (200, 134, 21))
        for metric, expected in [('semantic', [(15, 1), (27, 4), (32, 6)]),
                                 ('lexical', [(8, 0), (25, 2), (29, 3)])]:
            for scope, counts in zip(('all', 'opposite', 'local_opposite'), expected):
                row = rows[metric, scope]
                self.assertEqual((row['matched_local'], row['challenge_hits']), counts)
        local = rows['semantic', 'local_opposite']
        self.assertEqual((local['candidates_with_adjacency'], local['matched_local_with_adjacency']), (237, 45))
        pair = next(p for p in audit['pairs'] if p['relation_ids'] == ['R1-17'])
        self.assertEqual(pair['challenge_direction'], 'assistant_to_human')
        self.assertEqual([pair['ranks']['semantic_' + s] for s in ('all', 'opposite', 'local_opposite')], [11, 5, 3])
