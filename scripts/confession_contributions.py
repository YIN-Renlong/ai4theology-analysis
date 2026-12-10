"""Auditable argument-level contributions and explicit question features.

Counts describe a declared selection of argument developments and the complete
eligible human excerpt corpus. They are not ownership or emotional-state scores.
"""
from collections import Counter
from copy import deepcopy
import hashlib

from confession_development import _fields, _require, _text, _texts, _index, _references
from development_analysis import validate_public_input

STRANDS = [
    {'id': 'agency', 'title': 'Protection and personal agency', 'trajectory_ids': ['T04', 'T05']},
    {'id': 'design', 'title': 'Moral address and institutional design', 'trajectory_ids': ['T01', 'T02']},
    {'id': 'trust', 'title': 'Trust, confidentiality and theological boundaries', 'trajectory_ids': ['T03', 'T06']},
]


def _definitions(values, name):
    indexed = _index(values, name)
    _require(bool(indexed), name + ' cannot be empty')
    for item in values:
        _fields(item, {'id', 'label', 'description'}, name)
        for key in ('label', 'description'):
            _text(item[key], name + ' ' + key)
    return indexed


def _question_records(records, dimensions, humans, name):
    _require(isinstance(records, list), name + ' must be a list')
    seen = set()
    for row in records:
        _fields(row, {'message', 'features', 'evidence'}, name)
        identity = row['message']
        _require(identity in humans and identity not in seen, name + ' unknown or duplicate message')
        seen.add(identity)
        _references(row['features'], dimensions, name + ' features', nonempty=False)
        _require(isinstance(row['evidence'], dict) and set(row['evidence']) == set(row['features']),
                 name + ' requires evidence for exactly the present features')
        for feature, quote in row['evidence'].items():
            _text(quote, name + ' evidence span')
            _require(quote in humans[identity]['text'], name + ' evidence must occur in public text')
    _require(seen == set(humans), name + ' must cover every eligible human excerpt')


def _thirds(records, messages, dimensions):
    """Split each thread into fixed contiguous thirds, never concatenating time."""
    output = []
    by_id = {r['message']: r for r in records}
    for thread in ('F3', 'F1', 'F2'):
        local = sorted((m for m in messages if m['id'] in by_id and m['thread'] == thread),
                       key=lambda m: m['position'])
        bins = [[], [], []]
        for index, message in enumerate(local):
            bins[min(2, index * 3 // len(local))].append(message['id'])
        for index, ids in enumerate(bins):
            counts = Counter(feature for mid in ids for feature in by_id[mid]['features'])
            output.append({'thread': thread, 'bin': index, 'label': ('Early', 'Middle', 'Late')[index],
                           'message_ids': ids, 'denominator': len(ids),
                           'features': [{'id': d['id'], 'count': counts[d['id']],
                                         'rate': counts[d['id']] / len(ids) if ids else None}
                                        for d in dimensions]})
    return output


def build_contribution_analysis(ledger, questions, messages, articles):
    for name, value in [('contribution ledger', ledger), ('question development', questions)]:
        validate_public_input(value, name)
    _fields(ledger, {'schema_version', 'scope', 'selection_rule', 'actions', 'developments', 'limitations'}, 'Contribution ledger')
    _fields(questions, {'schema_version', 'scope', 'dimensions', 'records', 'engagement_dimensions',
                        'engagement_records', 'limitations'}, 'Question development')
    _require(ledger['schema_version'] == 1 and questions['schema_version'] == 1, 'Unsupported analysis schema')
    for obj in (ledger, questions):
        _text(obj['scope'], 'scope')
        _texts(obj['limitations'], 'limitations')
    _text(ledger['selection_rule'], 'selection rule')
    indexed = _index(messages, 'source message')
    humans = {key: m for key, m in indexed.items() if m['eligible'] and m['speaker'] == 'human'}
    actions = _definitions(ledger['actions'], 'contribution action')
    dimensions = _definitions(questions['dimensions'], 'question dimension')
    engagement = _definitions(questions['engagement_dimensions'], 'engagement dimension')
    _question_records(questions['records'], dimensions, humans, 'Question record')
    _question_records(questions['engagement_records'], engagement, humans, 'Engagement record')
    developments = _index(ledger['developments'], 'argument development')
    _require(bool(developments), 'No argument developments')
    strand_ids = {s['id'] for s in STRANDS}
    for row in developments.values():
        _fields(row, {'id', 'title', 'strand', 'before', 'after', 'source_ids', 'actions', 'limits'}, 'Argument development')
        _require(row['strand'] in strand_ids, 'Unknown argument strand')
        for key in ('title', 'before', 'after'):
            _text(row[key], 'argument ' + key)
        _texts(row['limits'], 'argument limits')
        _references(row['source_ids'], indexed, 'argument sources')
        _require(isinstance(row['actions'], list) and bool(row['actions']), 'Argument requires actions')
        for action in row['actions']:
            _fields(action, {'kind', 'speaker', 'sources', 'rationale'}, 'Contribution action')
            _require(action['kind'] in actions, 'Unknown contribution action')
            _require(action['speaker'] in ('human', 'assistant'), 'Unknown contribution speaker')
            _references(action['sources'], set(row['source_ids']), 'action sources')
            _require(all(indexed[mid]['speaker'] == action['speaker'] for mid in action['sources']),
                     'Action source speaker mismatch')
            _text(action['rationale'], 'contribution rationale')
    result = {'schema_version': 1, 'strands': deepcopy(STRANDS), 'ledger': deepcopy(ledger), 'questions': deepcopy(questions)}
    for row in result['ledger']['developments']:
        row['article_sections'] = [section['id'] for article in articles for section in article['sections']
                                   if set(row['source_ids']) & set(section['source_ids'])]
    totals = []
    for action in ledger['actions']:
        count = {role: sum(any(a['speaker'] == role and a['kind'] == action['id'] for a in row['actions'])
                           for row in developments.values()) for role in ('human', 'assistant')}
        both = sum(all(any(a['speaker'] == role and a['kind'] == action['id'] for a in row['actions'])
                       for role in ('human', 'assistant')) for row in developments.values())
        totals.append({'id': action['id'], **count, 'both': both, 'denominator': len(developments)})
    result['ledger']['counts'] = totals
    result['questions']['question_bins'] = _thirds(questions['records'], messages, questions['dimensions'])
    result['questions']['engagement_bins'] = _thirds(questions['engagement_records'], messages, questions['engagement_dimensions'])
    result['questions']['source_text_sha256'] = {mid: hashlib.sha256(m['text'].encode()).hexdigest() for mid, m in humans.items()}
    result['stats'] = {'developments': len(developments), 'human_excerpts': len(humans),
                       'question_annotations': sum(len(r['features']) for r in questions['records']),
                       'engagement_annotations': sum(len(r['features']) for r in questions['engagement_records'])}
    return result
