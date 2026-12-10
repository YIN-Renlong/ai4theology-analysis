"""Evidence provenance, declared chronology and descriptive coverage boundaries."""
from copy import deepcopy
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from confession_development import build_development_evidence, STATUS


def source(identity, speaker, text):
    thread, position = identity.split('-')
    return {'id': identity, 'speaker': speaker, 'thread': thread,
            'position': int(position), 'eligible': True, 'text': text}


def event(message, kind):
    return {'message': message['id'], 'speaker': message['speaker'],
            'thread': message['thread'], 'position': message['position'],
            'kind': kind, 'contribution': 'A source-linked contribution.',
            'state': 'The question remains open.'}


class ConfessionDevelopmentTests(unittest.TestCase):
    def setUp(self):
        self.messages = [source('F1-001', 'human', 'This matters. Can we apply it?'),
                         source('F1-002', 'assistant', 'A possible distinction.'),
                         source('F1-003', 'human', 'The distinction applies here.'),
                         source('F1-004', 'assistant', 'The application needs a qualification.'),
                         source('F2-001', 'human', 'Another recorded source question.')]
        self.articles = [{'id': 'A1', 'title': 'Article', 'sections': [
            {'id': 'A1-S01', 'title': 'One', 'source_ids': ['F1-001', 'F1-002'],
             'alignment_rationale': 'A supplied alignment.'},
            {'id': 'A1-S02', 'title': 'Two', 'source_ids': ['F1-003'],
             'alignment_rationale': 'A different supplied alignment.'}]}]
        self.relationships = []
        self.evidence = {
            'schema_version': 1, 'status': STATUS, 'scope': 'Selected public evidence.',
            'trajectories': [{'id': 'T01', 'title': 'A developing question',
                'question': 'How does the question change?', 'end_status': 'Still open.',
                'theological_connection': 'A question about truthful representation.',
                'events': [event(self.messages[0], 'question'), event(self.messages[1], 'distinction')],
                'interpretation': 'A provisional interpretation.', 'limits': ['No causal inference.']}],
            'learning_evidence': [{'id': 'L01', 'title': 'A later application',
                'earlier': ['F1-002'], 'human_evidence': ['F1-003'], 'later': ['F1-004'],
                'evidence_type': 'situated application', 'assessment': 'An explicit application.',
                'interpretation': 'The human uses a distinction.', 'limits': 'Retention is unknown.'}],
            'motivation_evidence': [{'id': 'M01', 'message': 'F1-001',
                'kind': 'expressed interest', 'quote': 'This matters.',
                'interpretation': 'The human expresses importance.', 'limit': 'No emotional scale.'}],
            'limitations': ['The selected examples do not exhaust the record.'],
            'methods_rules': ['Interpret the cited framework without automatic scoring.'],
            'methods_references': [{'id': 'reference-1', 'authors': 'An author', 'year': 2015,
                'title': 'A method reference', 'url': 'https://example.edu/paper.pdf',
                'rule': 'Distinguish a performance from durable learning.'}]}

    def build(self):
        return build_development_evidence(self.evidence, self.messages, self.articles,
                                          self.relationships)

    def test_coverage_uses_selected_events_and_source_intersections(self):
        before = deepcopy(self.evidence)
        result = self.build()
        stats = result['trajectories'][0]['stats']
        self.assertEqual((stats['event_count'], stats['human_events'], stats['assistant_events']),
                         (2, 1, 1))
        self.assertEqual(stats['unique_messages'], 2)
        self.assertEqual(stats['event_kind_counts'], {'distinction': 1, 'question': 1})
        self.assertEqual(stats['article_section_ids'], ['A1-S01'])
        self.assertEqual(stats['article_alignments'][0]['source_ids'], ['F1-001', 'F1-002'])
        self.assertEqual(result['stats']['unique_trajectory_messages'], 2)
        self.assertEqual(result['motivation_evidence'][0]['speaker'], 'human')
        self.assertEqual(self.evidence, before)

    def test_reusing_a_message_across_trajectories_does_not_add_a_unique_source(self):
        second = deepcopy(self.evidence['trajectories'][0]); second['id'] = 'T02'
        self.evidence['trajectories'].append(second)
        stats = self.build()['stats']
        self.assertEqual(stats['selected_event_count'], 4)
        self.assertEqual(stats['unique_trajectory_messages'], 2)

    def test_event_actor_and_position_must_match_the_public_message(self):
        for key, value in [('speaker', 'assistant'), ('position', 3), ('thread', 'F2')]:
            with self.subTest(key=key):
                original = deepcopy(self.evidence)
                self.evidence['trajectories'][0]['events'][0][key] = value
                with self.assertRaises(ValueError): self.build()
                self.evidence = original

    def test_unknown_and_repeated_source_ids_are_rejected(self):
        self.evidence['trajectories'][0]['events'][0]['message'] = 'F1-999'
        with self.assertRaisesRegex(ValueError, 'Unknown reference'): self.build()
        self.setUp()
        self.evidence['trajectories'][0]['events'].append(event(self.messages[0], 'repeat'))
        with self.assertRaisesRegex(ValueError, 'Duplicate reference'): self.build()

    def test_editorial_context_does_not_silently_become_development_evidence(self):
        self.messages[0]['eligible'] = False
        with self.assertRaisesRegex(ValueError, 'eligible public excerpt'): self.build()

    def test_backwards_local_order_is_rejected(self):
        self.evidence['trajectories'][0]['events'].reverse()
        with self.assertRaisesRegex(ValueError, 'increasing local order'): self.build()

    def test_cross_thread_order_requires_an_explicit_dependency(self):
        trajectory = self.evidence['trajectories'][0]
        trajectory['events'].append(event(self.messages[4], 'source transfer'))
        with self.assertRaisesRegex(ValueError, 'without a declared dependency'): self.build()
        trajectory['cross_thread_dependencies'] = [{'source': 'F1-002', 'target': 'F2-001',
            'rationale': 'A documented transfer, not a timestamp.'}]
        self.assertEqual(self.build()['trajectories'][0]['stats']['event_count'], 3)
        trajectory.pop('cross_thread_dependencies')
        self.relationships = [{'id': 'X01', 'source': 'F1-002', 'target': 'F2-001'}]
        self.assertEqual(self.build()['trajectories'][0]['stats']['event_count'], 3)

    def test_a_dependency_cannot_bridge_unknown_or_unrelated_sources(self):
        self.evidence['trajectories'][0]['cross_thread_dependencies'] = [
            {'source': 'F1-001', 'target': 'F2-001', 'rationale': 'Outside this trajectory.'}]
        with self.assertRaisesRegex(ValueError, 'outside its trajectory'): self.build()

    def test_learning_evidence_requires_human_application_and_order(self):
        self.evidence['learning_evidence'][0]['human_evidence'] = ['F1-004']
        with self.assertRaisesRegex(ValueError, 'human messages'): self.build()
        self.setUp()
        self.evidence['learning_evidence'][0]['earlier'] = ['F1-004']
        self.evidence['learning_evidence'][0]['later'] = []
        with self.assertRaisesRegex(ValueError, 'increasing local order'): self.build()

    def test_interest_quotes_must_be_literal_public_human_wording(self):
        self.evidence['motivation_evidence'][0]['quote'] = 'AI increased my passion.'
        with self.assertRaisesRegex(ValueError, 'literal substring'): self.build()
        self.setUp()
        self.evidence['motivation_evidence'][0]['message'] = 'F1-002'
        with self.assertRaisesRegex(ValueError, 'eligible human message'): self.build()

    def test_schema_does_not_accept_private_data_or_unvalidated_scores(self):
        self.evidence['raw_transcript'] = 'private source'
        with self.assertRaisesRegex(ValueError, 'Forbidden private field'): self.build()
        self.setUp()
        self.evidence['trajectories'][0]['learning_score'] = .9
        with self.assertRaisesRegex(ValueError, 'public schema'): self.build()
        self.setUp()
        self.evidence['scope'] = 'An internal file at /workspace/private/source.txt'
        with self.assertRaisesRegex(ValueError, 'Private filesystem path'): self.build()

    def test_article_source_ids_and_public_reference_urls_are_checked(self):
        self.articles[0]['sections'][0]['source_ids'] = ['F1-999']
        with self.assertRaisesRegex(ValueError, 'Unknown reference'): self.build()
        self.setUp()
        self.evidence['methods_references'][0]['url'] = 'javascript:alert(1)'
        with self.assertRaisesRegex(ValueError, 'public HTTPS'): self.build()

    def test_released_examples_validate_and_preserve_unresolved_learning(self):
        folder = ROOT / 'data/confession'
        messages = [row for thread in ('F3', 'F1', 'F2')
                    for row in json.loads((folder / (thread + '.json')).read_text())]
        articles = json.loads((folder / 'articles.json').read_text())
        relationships = [row for thread in ('F3', 'F1', 'F2')
                         for row in json.loads((folder / (thread + '-links.json')).read_text())]
        relationships += json.loads((folder / 'design.json').read_text())['cross_thread_links']
        evidence = json.loads((folder / 'development-evidence.json').read_text())
        result = build_development_evidence(evidence, messages, articles, relationships)
        self.assertEqual(result['stats']['trajectory_count'], 6)
        self.assertEqual(result['stats']['selected_event_count'], 33)
        first = result['trajectories'][0]['stats']
        self.assertEqual((first['human_events'], first['assistant_events']), (3, 3))
        self.assertIn('A2-S02', first['article_section_ids'])
        last = result['learning_evidence'][-1]
        self.assertEqual(last['evidence_type'], 'open learning opportunity')
        self.assertEqual(last['later'], ['F1-062'])
        self.assertNotIn('learning_score', result)


if __name__ == '__main__':
    unittest.main()
