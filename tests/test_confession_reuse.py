"""Exact overlap can be checked without publishing matched passages."""
from copy import deepcopy
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from confession_reuse import read_exports, summarise, validate_reuse


def turn(i, thread='F1', eligible=True):
    return {'thread': thread, 'position': i, 'id': f'{thread}-{i:03d}',
            'speaker': 'human' if i % 2 else 'assistant',
            'eligible': eligible, 'analysis_text': 'Brief excerpt' if eligible else ''}


class ReuseTests(unittest.TestCase):
    def setUp(self):
        self.messages = [turn(i) for i in range(1, 6)]
        words = ' '.join(f'privateword{i}' for i in range(23))
        self.raw = {'F1-001': 'Opening', 'F1-002': 'Unrelated reply',
                    'F1-003': 'A request', 'F1-004': words,
                    'F1-005': words.upper().replace(' ', ', https://example.invalid/ ')}
        self.links = [{'source': 'F1-004', 'target': 'F1-005', 'type': 'challenges'}]
        self.summary = summarise(self.raw, self.messages, self.links)

    def test_thresholds_count_pairs_once_and_compare_the_same_replies(self):
        group = self.summary['AI_to_human']
        self.assertEqual((group['total'], group['challenge_total']), (2, 1))
        self.assertEqual([group[n]['raw'] for n in ('8', '12', '20', '30')], [1, 1, 1, 0])
        self.assertEqual((group['12']['edited'], group['12']['challenges']), (0, 1))
        self.assertEqual(group['12']['local_comparison'],
                         {'n': 1, 'adjacent': 1, 'one_reply_earlier': 0})
        self.raw['F1-002'], self.raw['F1-004'] = self.raw['F1-004'], 'Unrelated'
        comparison = summarise(self.raw, self.messages, self.links)['AI_to_human']['12']
        self.assertEqual(comparison['local_comparison'],
                         {'n': 1, 'adjacent': 0, 'one_reply_earlier': 1})

    def test_reverse_count_requires_every_shared_run(self):
        self.messages.append(turn(6))
        self.raw['F1-006'] = self.raw['F1-004']
        for expected in (1, 0):
            row = summarise(self.raw, self.messages, self.links)['human_to_AI']['12']
            self.assertEqual(row['raw'], 1)
            self.assertEqual(row['all_shared_runs_in_previous_message'], expected)
            self.raw['F1-004'] = self.raw['F1-004'].rsplit(' ', 1)[0]

    def test_no_bridge_across_exclusions_or_threads(self):
        messages = [turn(1), turn(2, eligible=False), turn(3, eligible=False),
                    turn(4), turn(1, 'F3')]
        raw = {m['id']: self.raw['F1-004'] for m in messages}
        result = summarise(raw, messages, [])
        self.assertEqual(result['human_to_AI']['total'], 0)
        self.assertEqual(result['AI_to_human']['total'], 0)

    def test_output_is_aggregate_only_and_validation_fails_closed(self):
        encoded = json.dumps(self.summary)
        for token in ['privateword', 'F1-004', 'example.invalid']:
            self.assertNotIn(token, encoded)
        for key, value in [('raw', True), ('raw', 3), ('challenges', -1),
                           ('edited', 1), ('hits', ['F1-004']), ('raw', 'privateword')]:
            with self.subTest(key=key, value=value), self.assertRaises(ValueError):
                summary = deepcopy(self.summary)
                summary['AI_to_human']['12'][key] = value
                validate_reuse(summary, self.messages, self.links)

    def test_digest_binds_calculation_inputs_only(self):
        self.messages[0]['context_note'] = 'Editorial clarification'
        validate_reuse(self.summary, list(reversed(self.messages)), self.links)
        with self.assertRaisesRegex(ValueError, 'Stale'):
            validate_reuse(self.summary, self.messages, [])
        for field, value in [('analysis_text', 'Revised'), ('eligible', False),
                             ('speaker', 'assistant')]:
            with self.subTest(field=field), self.assertRaisesRegex(ValueError, 'Stale'):
                messages = deepcopy(self.messages)
                messages[0][field] = value
                validate_reuse(self.summary, messages, self.links)

    def test_import_checks_roles_completeness_and_duplicates(self):
        messages = [turn(1, f'F{i}') for i in (1, 2, 3)]
        with TemporaryDirectory() as folder:
            root = Path(folder)
            for i in (1, 2, 3, 4):
                path = root / f'ChatGPT-test-{i}-thread.md'
                path.write_text('#### You:\nTest', encoding='utf8')
            self.assertEqual(len(read_exports(root, messages)), 3)
            third = root / 'ChatGPT-test-3-thread.md'
            for text in ('#### ChatGPT:\nTest', 'No header'):
                third.write_text(text, encoding='utf8')
                with self.assertRaises(ValueError):
                    read_exports(root, messages)
            third.write_text('#### You:\nTest', encoding='utf8')
            (root / 'ChatGPT-other-3-copy.md').write_text('#### You:\nTest', encoding='utf8')
            with self.assertRaisesRegex(ValueError, 'one Markdown export'):
                read_exports(root, messages)

    def test_saved_summary_matches_public_data(self):
        source = ROOT / 'data' / 'confession'
        def read(name):
            return json.loads((source / name).read_text(encoding='utf8'))
        messages = [m for i in (1, 2, 3) for m in read(f'F{i}.json')]
        links = [r for i in (1, 2, 3) for r in read(f'F{i}-links.json')]
        summary = validate_reuse(read('quotation-summary.json'), messages, links)
        self.assertEqual(summary['AI_to_human']['12']['raw'], 28)
        self.assertEqual(summary['AI_to_human']['12']['edited'], 0)
        self.assertEqual(summary['human_to_AI']['12']['raw'], 3)


if __name__ == '__main__':
    unittest.main()
