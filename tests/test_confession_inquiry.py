"""Tests for attribution units, observation denominators and evidence integrity."""
from copy import deepcopy
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from confession_inquiry import build_inquiry_analysis


class InquiryTests(unittest.TestCase):
    def setUp(self):
        texts = ['Provider promise. Agency matters.',
                 'Use a model. Agency supports choice.',
                 'Test the model. I will pursue this.',
                 'Revise the model. Limits remain.', 'New open question.']
        self.messages = [dict(id=f'F1-{i:03d}', thread='F1', position=i,
            eligible=True, speaker='human' if i % 2 else 'assistant', text=text)
            for i, text in enumerate(texts, 1)]
        self.messages += [dict(id='F2-001', thread='F2', position=1,
            eligible=True, speaker='human', text='A separate record.'),
            dict(id='F2-002', thread='F2', position=2,
            eligible=True, speaker='assistant', text='Another response.')]
        self.articles = [dict(id='A1', sections=[dict(id='A1-S01', title='A claim')])]
        def definition(identity):
            return dict(id=identity, label=identity.replace('_', ' '), description='A declared rubric.')
        def contribution(identity, speaker, source, quote, directions, followup, outcomes):
            return dict(id=identity, label='A bounded contribution', speaker=speaker,
                source_ids=[source], proposition=quote, evidence=[dict(source=source, quote=quote)],
                direction_kinds=directions, context_sources=[], followup=followup,
                outcomes=outcomes, article_links=[], limits='Selected, not an ownership share.')
        self.inquiry = dict(schema_version=1, scope='Selected contributions.',
            selection_rule='Includes both speakers and unresolved endings.', limitations=['Provisional coding.'],
            direction_kinds=[definition(k) for k in ('new_question', 'new_relation', 'new_criterion', 'reframe', 'reopen')],
            outcome_kinds=[definition(k) for k in ('accepted', 'developed', 'qualified', 'revision', 'challenged')],
            contributions=[
                contribution('C01', 'human', 'F1-001', 'Agency matters.', ['new_question', 'new_criterion'],
                    dict(status='observed', source_ids=['F1-002'], rationale='A relevant interlocutor response.'),
                    [dict(kind='developed', source_ids=['F1-002'], rationale='Uses the criterion.'),
                     dict(kind='developed', source_ids=['F1-004'], rationale='Develops it again.'),
                     dict(kind='revision', source_ids=['F1-004'], rationale='The arrangement changes.')]),
                contribution('C02', 'assistant', 'F1-002', 'Use a model.', [],
                    dict(status='observed', source_ids=['F1-003'], rationale='A relevant human test.'),
                    [dict(kind='challenged', source_ids=['F1-003'], rationale='The model is questioned.')]),
                contribution('C03', 'human', 'F1-005', 'New open question.', ['reopen'],
                    dict(status='none_in_record', source_ids=[], rationale='The archive ends here.'), []),
                contribution('C04', 'assistant', 'F1-004', 'Limits remain.', ['new_relation'],
                    dict(status='uncertain', source_ids=['F2-001'], rationale='Cross-thread order is unknown.'), []),
            ])
        def relationship(identity, label, quote):
            return dict(id=identity, label=label, quote=quote)
        self.paths = dict(schema_version=1, scope='One local question.',
            selection_rule='Question-specific source selection.', limitations=['No intensity scale.'],
            paths=[dict(id='Q01', title='A question develops', thread='F1', summary='Follow the question.',
                events=[
                    dict(id='E01', message='F1-001', label='A condition', state='A requirement is posed.',
                        relationships=[relationship('R01', 'Agency and choice', 'Agency matters.')],
                        pursuit=[dict(kind='valuing', quote='Agency matters.', rationale='States its value.')]),
                    dict(id='E02', message='F1-002', label='A model', state='AI supplies a model.',
                        relationships=[relationship('R01', 'Agency and choice', 'Agency supports choice.'),
                                       relationship('R02', 'A proposed model', 'Use a model.')], pursuit=[]),
                    dict(id='E03', message='F1-003', label='A test', state='The human returns with a test.',
                        relationships=[relationship('R02', 'A proposed model', 'Test the model.'),
                                       relationship('R03', 'Test and revision', 'Test the model.')],
                        pursuit=[dict(kind='return', quote='Test the model.', rationale='Reopens the earlier model.'),
                                 dict(kind='commitment', quote='I will pursue this.', rationale='A stated commitment.')]),
                    dict(id='E04', message='F1-004', label='Revision', state='AI changes the arrangement.',
                        relationships=[relationship('R03', 'Test and revision', 'Revise the model.')], pursuit=[]),
                    dict(id='E05', message='F1-005', label='An open end', state='No response is observed.',
                        relationships=[], pursuit=[]),
                ],
                links=[dict(source='E01', target='E03', kind='returns', rationale='The condition is revisited.'),
                       dict(source='E03', target='E04', kind='revises', rationale='A later revision.')],
                article_links=[dict(section_id='A1-S01', event_ids=['E01', 'E02'], role='claim',
                                    rationale='The proposed relationship enters the article.'),
                               dict(section_id='A1-S01', event_ids=['E03'], role='criterion',
                                    rationale='The test is also retained.')])],
            retrospective=dict(status='retrospective researcher account', recorded_date='2026-12-10',
                               text='The researcher recalls greater interest during the inquiry.'))

    def build(self):
        return build_inquiry_analysis(self.inquiry, self.paths, self.messages, self.articles)

    def test_repeated_outcomes_count_once_and_categories_remain_nonexclusive(self):
        result = self.build()
        rows = {row['id']: row for row in result['uptake_counts']}
        self.assertEqual(rows['developed']['human_ids'], ['C01'])
        self.assertEqual(rows['developed']['human_count'], 1)
        self.assertEqual(rows['revision']['human_ids'], ['C01'])
        directions = {row['id']: row for row in result['direction_counts']}
        self.assertEqual(directions['new_question']['human_ids'], ['C01'])
        self.assertEqual(directions['new_criterion']['human_ids'], ['C01'])

    def test_terminal_and_uncertain_followups_are_excluded_from_denominators(self):
        result = self.build()
        self.assertEqual(result['contribution_totals']['human'],
            dict(selected=2, observed=1, none_in_record=1, uncertain=0))
        self.assertEqual(result['contribution_totals']['assistant'],
            dict(selected=2, observed=1, none_in_record=0, uncertain=1))
        self.assertTrue(all(r['human_total'] == 1 and r['assistant_total'] == 1
                            for r in result['uptake_counts']))
        self.inquiry['contributions'][1]['followup'] = dict(status='none_in_record', source_ids=[], rationale='No opportunity.')
        self.inquiry['contributions'][1]['outcomes'] = []
        self.assertTrue(all(r['assistant_rate'] is None for r in self.build()['uptake_counts']))

    def test_uncertain_followup_cannot_be_counted_as_an_outcome(self):
        self.inquiry['contributions'][3]['outcomes'] = [dict(kind='developed', source_ids=['F2-001'], rationale='Possible match.')]
        with self.assertRaisesRegex(ValueError, 'cannot have counted outcomes'):
            self.build()

    def test_uptake_requires_a_later_interlocutor_not_self_repetition(self):
        self.inquiry['contributions'][0]['outcomes'][0]['source_ids'] = ['F1-003']
        with self.assertRaisesRegex(ValueError, 'other-speaker'):
            self.build()
        self.setUp()
        self.inquiry['contributions'][0]['followup']['source_ids'] = ['F1-001']
        with self.assertRaisesRegex(ValueError, 'follow all origin sources'):
            self.build()

    def test_cross_thread_context_is_allowed_but_observed_chronology_is_not_invented(self):
        self.inquiry['contributions'][0]['context_sources'] = ['F2-001']
        self.build()
        self.inquiry['contributions'][0]['followup']['source_ids'] = ['F2-002']
        with self.assertRaisesRegex(ValueError, 'crosses threads'):
            self.build()

    def test_role_and_literal_evidence_cannot_be_silently_reassigned(self):
        self.inquiry['contributions'][0]['speaker'] = 'assistant'
        with self.assertRaisesRegex(ValueError, 'speaker mismatch'):
            self.build()
        self.setUp()
        self.paths['paths'][0]['events'][0]['relationships'][0]['quote'] = 'A sentence not in the source.'
        with self.assertRaisesRegex(ValueError, 'public source text'):
            self.build()
        self.setUp()
        self.inquiry['contributions'][0]['evidence'][0]['quote'] = 'A private original quotation.'
        with self.assertRaisesRegex(ValueError, 'public source text'):
            self.build()

    def test_relationship_returns_do_not_count_as_new_and_no_curve_is_forced(self):
        path = self.build()['paths'][0]
        self.assertEqual([e['new_relationship_ids'] for e in path['events']],
                         [['R01'], ['R02'], ['R03'], [], []])
        self.assertEqual([e['relationship_count'] for e in path['events']], [1, 2, 2, 1, 0])
        self.assertEqual(path['summary_counts']['distinct_relationships'], 3)
        self.assertEqual(path['summary_counts']['human_returns_with_new_relationship'], 1)
        self.assertEqual(path['summary_counts']['article_sections'], 1)
        self.assertEqual(path['summary_counts']['article_linked_events'], 3)
        self.assertEqual(path['events'][2]['speaker'], 'human')
        self.assertEqual(path['events'][2]['position'], 3)

    def test_path_order_and_relationship_identity_are_preserved(self):
        self.paths['paths'][0]['links'][0].update(source='E03', target='E01')
        with self.assertRaisesRegex(ValueError, 'earlier context'):
            self.build()
        self.setUp()
        self.paths['paths'][0]['events'][1]['relationships'][0]['label'] = 'A different conceptual relation'
        with self.assertRaisesRegex(ValueError, 'changes its label'):
            self.build()
        self.setUp()
        self.paths['paths'][0]['events'][0]['message'] = 'F2-001'
        with self.assertRaisesRegex(ValueError, 'crosses threads'):
            self.build()

    def test_article_links_are_declared_not_fabricated_from_overlap(self):
        result = self.build()
        self.assertTrue(all(not row['article_links'] for row in result['contributions']))
        self.paths['paths'][0]['article_links'][0]['section_id'] = 'A1-S99'
        with self.assertRaisesRegex(ValueError, 'Unknown path article section'):
            self.build()

    def test_input_is_unchanged_and_unexpected_private_fields_fail(self):
        before = deepcopy((self.inquiry, self.paths, self.messages, self.articles))
        self.assertEqual(self.build(), self.build())
        self.assertEqual((self.inquiry, self.paths, self.messages, self.articles), before)
        self.paths['retrospective']['rating'] = 5
        with self.assertRaisesRegex(ValueError, 'public schema'):
            self.build()
        self.setUp()
        self.inquiry['contributions'][0]['raw_transcript'] = 'private'
        with self.assertRaisesRegex(ValueError, 'Forbidden private field'):
            self.build()

    def test_source_hashes_change_if_the_public_evidence_changes(self):
        first = self.build()
        self.messages[0]['text'] += ' An additional public sentence.'
        second = self.build()
        self.assertNotEqual(first['source_text_sha256']['F1-001'], second['source_text_sha256']['F1-001'])
        self.assertEqual(first['direction_counts'], second['direction_counts'])

    def test_released_corpus_when_available(self):
        folder = ROOT / 'data/confession'
        files = [folder / 'inquiry-development.json', folder / 'question-paths.json']
        if not all(path.exists() for path in files):
            self.skipTest('Parallel annotation preparation has not completed.')
        inquiry, paths = (json.loads(path.read_text()) for path in files)
        messages = [m for thread in ('F3', 'F1', 'F2')
                    for m in json.loads((folder / (thread + '.json')).read_text())]
        articles = json.loads((folder / 'articles.json').read_text())['articles']
        result = build_inquiry_analysis(inquiry, paths, messages, articles)
        self.assertEqual(result, build_inquiry_analysis(inquiry, paths, messages, articles))
        for row in result['uptake_counts']:
            for role in ('human', 'assistant'):
                self.assertLessEqual(row[role + '_count'], row[role + '_total'])
        self.assertEqual(set(result['retrospective']), {'status', 'recorded_date', 'text'})


if __name__ == '__main__':
    unittest.main()
