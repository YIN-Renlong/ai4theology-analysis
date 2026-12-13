"""Check the two denominators for reply rates and the separate path register."""
from collections import Counter
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from analyze_confession import _transitions
from confession_dynamics import build_dynamics


def fixture():
    # Two human→assistant pairs. One annotation spans an excluded message.
    rows = [
        ('F1', 1, 'human', ['x']), ('F1', 2, 'assistant', ['x', 'y']),
        ('F1', 3, 'human', []), ('F1', 4, 'assistant', ['y']),
        ('F1', 5, 'human', ['x']), ('F1', 6, 'assistant', ['x']),
        ('F1', 8, 'assistant', []), ('F2', 9, 'human', ['y']),
    ]
    messages = [dict(id=f'{t}-{i}', position=i, thread=t, speaker=s, eligible=i != 5,
                     functions=labels, text='Not for export') for t, i, s, labels in rows]
    links = [(1, 2), (1, 2), (2, 3), (4, 5), (5, 6), (4, 6), (6, 8), (8, 9), (8, 6)]
    return {
        'messages': messages, 'threads': [{'id': 'F1'}, {'id': 'F2'}],
        'codebook': {'functions': [{'id': 'x'}, {'id': 'y'}]},
        'stats': {'transitions': _transitions(messages, ['x', 'y'])},
        'relationships': [dict(id=f'L{i}', source=f'F1-{a}',
                               target=f'F{2 if b == 9 else 1}-{b}', type=f'label{i}')
                          for i, (a, b) in enumerate(links)],
    }


class DynamicsTests(unittest.TestCase):
    def test_multiple_annotations_do_not_multiply_adjacent_pairs(self):
        result = build_dynamics(fixture())
        self.assertEqual([(p['source'], p['target']) for p in result['pairs']],
                         [('F1-1', 'F1-2'), ('F1-3', 'F1-4'), ('F1-2', 'F1-3')])
        self.assertEqual(result['pairs'][0]['links'], ['L0', 'L1'])
        self.assertEqual(result['pairs'][1]['links'], [])
        self.assertNotIn('Not for export', json.dumps(result, allow_nan=False))

    def test_only_forward_eligible_annotated_links_make_paths(self):
        paths = build_dynamics(fixture())['paths']
        self.assertEqual([p['links'] for p in paths],
                         [['L0', 'L2'], ['L1', 'L2'], ['L5', 'L6']])
        self.assertEqual(paths[-1]['ids'], ['F1-4', 'F1-6', 'F1-8'])
        self.assertEqual(paths[-1]['types'], ['label5', 'label6'])

    def test_constant_outcomes_constant_sources_and_no_pairs(self):
        rows = build_dynamics(fixture())['associations']
        cells = {(r['thread'], r['source'], r['target']): (r['phi'], r['delta'])
                 for r in rows if r['direction'] == 'human'}
        self.assertEqual(cells['F1', 'x', 'x'], (1, 1))
        self.assertEqual(cells['F1', 'x', 'y'], (None, 0))
        self.assertEqual(cells['F1', 'y', 'x'], (None, None))
        self.assertEqual(cells['F2', 'x', 'x'], (None, None))

    def test_published_associations_match_the_full_and_thread_specific_pairs(self):
        corpus = json.loads((ROOT / 'site/data/confession-analysis.json').read_text())
        data = build_dynamics(corpus)
        messages = {m['id']: m for m in corpus['messages']}
        self.assertEqual(Counter(p['direction'] for p in data['pairs']),
                         {'human': 42, 'assistant': 37})
        cells = {(r['thread'], r['direction'], r['source'], r['target']): r
                 for r in data['associations']}
        self.assertEqual(len(cells), 4 * 2 * 11 * 11)
        for (thread, speaker, x, y), row in cells.items():
            counts = Counter((x in messages[p['source']]['functions'],
                              y in messages[p['target']]['functions'])
                             for p in data['pairs'] if p['direction'] == speaker
                             and thread in ('all', p['thread']))
            self.assertEqual([row[key] for key in 'abcd'],
                             [counts[True, True], counts[True, False],
                              counts[False, True], counts[False, False]])
        main = cells['all', 'human', 'objection', 'revision']
        self.assertEqual([main[k] for k in 'abcd'], [10, 9, 5, 18])
        self.assertAlmostEqual(main['phi'], 0.32089691238)
        self.assertAlmostEqual(main['delta'], 10/19 - 5/23)
        self.assertIsNone(cells['F2', 'human', 'objection', 'revision']['delta'])
        self.assertLess(cells['all', 'assistant', 'objection', 'revision']['phi'], 0)
        self.assertEqual(len(data['paths']), 36)
        paths = [p for p in data['paths'] if p['types'] == ['challenges', 'revises']]
        self.assertEqual(len(paths), 6)
        self.assertIn(['F1-048', 'F1-049', 'F1-050'], [p['ids'] for p in paths])
