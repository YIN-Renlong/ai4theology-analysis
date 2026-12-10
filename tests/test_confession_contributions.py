"""Test counting units, complete coverage and public-source evidence."""
from copy import deepcopy
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from confession_contributions import build_contribution_analysis


class ContributionTests(unittest.TestCase):
    def setUp(self):
        self.messages = [dict(id=f'F1-{i:03d}', thread='F1', position=i,
                              eligible=True, speaker='human' if i % 2 else 'assistant',
                              text='An explicit criterion matters.' if i % 2 else 'A proposed model.')
                         for i in range(1, 6)]
        definition = dict(id='criterion', label='Criterion', description='Specifies a requirement.')
        self.questions = dict(schema_version=1, scope='Selected public human excerpts.',
            dimensions=[definition], engagement_dimensions=[definition],
            records=[dict(message=m['id'], features=['criterion'], evidence={'criterion':'explicit criterion'})
                     for m in self.messages if m['speaker']=='human'],
            engagement_records=[dict(message=m['id'], features=[], evidence={})
                                for m in self.messages if m['speaker']=='human'], limitations=['No felt-state scale.'])
        self.ledger = dict(schema_version=1, scope='Declared argument selection.',
            selection_rule='Selected related arguments, including both speakers.', actions=[definition],
            developments=[dict(id='D01', title='A criterion changes', strand='agency',
                before='An initial claim.', after='A changed claim.', source_ids=['F1-001','F1-002','F1-003'],
                actions=[dict(kind='criterion', speaker='human', sources=['F1-001'], rationale='A condition.'),
                         dict(kind='criterion', speaker='human', sources=['F1-003'], rationale='A refinement.'),
                         dict(kind='criterion', speaker='assistant', sources=['F1-002'], rationale='A second condition.')],
                limits=['A single argument is counted once for each role and action.'])], limitations=['Not exhaustive.'])
        self.articles = [dict(id='A1', sections=[dict(id='A1-S01', source_ids=['F1-001','F1-002'])])]

    def build(self):
        return build_contribution_analysis(self.ledger, self.questions, self.messages, self.articles)

    def test_one_unit_counts_once_despite_several_same_role_actions(self):
        r=self.build()
        self.assertEqual(r['ledger']['counts'],[dict(id='criterion', human=1, assistant=1, both=1, denominator=1)])
        self.assertEqual(r['ledger']['developments'][0]['article_sections'], ['A1-S01'])

    def test_complete_human_coverage_and_no_duplicate_records(self):
        self.questions['records'].pop()
        with self.assertRaisesRegex(ValueError,'every eligible human'): self.build()
        self.setUp()
        self.questions['records'].append(deepcopy(self.questions['records'][0]))
        with self.assertRaisesRegex(ValueError,'duplicate'): self.build()

    def test_every_present_feature_has_literal_source_evidence(self):
        self.questions['records'][0]['evidence']['criterion']='Unsupported wording.'
        with self.assertRaisesRegex(ValueError,'public text'): self.build()
        self.setUp(); self.questions['records'][0]['evidence']={}
        with self.assertRaisesRegex(ValueError,'exactly the present features'): self.build()

    def test_source_role_cannot_be_reassigned(self):
        self.ledger['developments'][0]['actions'][0]['speaker']='assistant'
        with self.assertRaisesRegex(ValueError,'speaker mismatch'): self.build()

    def test_unknown_actions_and_sources_are_rejected(self):
        self.ledger['developments'][0]['actions'][0]['kind']='importance'
        with self.assertRaisesRegex(ValueError,'Unknown contribution'): self.build()
        self.setUp(); self.ledger['developments'][0]['source_ids'].append('F1-999')
        with self.assertRaisesRegex(ValueError,'Unknown reference'): self.build()

    def test_thirds_are_local_non_overlapping_and_empty_rates_are_null(self):
        rows=self.build()['questions']['question_bins']
        local=[r for r in rows if r['thread']=='F1']
        self.assertEqual([r['message_ids'] for r in local],[['F1-001'],['F1-003'],['F1-005']])
        self.assertTrue(all(r['features'][0]['rate'] is None for r in rows if r['thread']!='F1'))

    def test_input_is_not_mutated_and_private_fields_cannot_leak(self):
        before=deepcopy(self.questions); self.build(); self.assertEqual(before,self.questions)
        self.questions['raw_transcript']='private'
        with self.assertRaisesRegex(ValueError,'Forbidden private field'): self.build()

    def test_released_corpus_complete_and_reproducible(self):
        folder=ROOT/'data/confession'
        questions=json.loads((folder/'question-development.json').read_text())
        ledger=json.loads((folder/'contribution-ledger.json').read_text())
        messages=[m for thread in ('F3','F1','F2') for m in json.loads((folder/(thread+'.json')).read_text())]
        articles=json.loads((folder/'articles.json').read_text())['articles']
        first=build_contribution_analysis(ledger,questions,messages,articles)
        self.assertEqual(first,build_contribution_analysis(ledger,questions,messages,articles))
        self.assertEqual(first['stats']['human_excerpts'],44)
        self.assertEqual(len(first['strands']),3)
        self.assertTrue(all(c['human']<=c['denominator'] and c['assistant']<=c['denominator']
                            for c in first['ledger']['counts']))


if __name__=='__main__': unittest.main()
