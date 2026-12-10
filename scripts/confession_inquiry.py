"""Validate and count documented initiative, uptake and question development.

The input is a declared interpretive selection, not an automatic inventory of
ideas. Counts never estimate felt emotion, originality, correctness, causal
effects or shares of authorship. Subsequent uptake has an explicit observation
denominator; absent or uncertain opportunities do not become failed uptake.
"""
from collections import Counter
from copy import deepcopy
from datetime import date
import hashlib

from confession_development import _fields, _index, _references, _require, _text, _texts
from development_analysis import validate_public_input


ROLES = ('human', 'assistant')
DIRECTION_KINDS = {'new_question', 'new_relation', 'new_criterion', 'reframe', 'reopen'}
OUTCOME_KINDS = {'accepted', 'developed', 'qualified', 'revision', 'challenged'}
FOLLOWUP_STATUSES = {'observed', 'none_in_record', 'uncertain'}
PURSUIT_KINDS = {'return', 'challenge', 'source', 'commitment', 'valuing', 'concern'}
PATH_LINK_KINDS = {'develops', 'returns', 'challenges', 'revises'}
ARTICLE_RELATIONS = {'retained', 'transformed', 'qualified'}
ARTICLE_ROLES = {'question', 'criterion', 'objection', 'proposal', 'claim'}


def _definitions(rows, allowed, label):
    indexed = _index(rows, label)
    _require(set(indexed) == allowed, label + ' definitions differ from the declared rubric')
    for row in rows:
        _fields(row, {'id', 'label', 'description'}, label)
        _text(row['label'], label + ' label')
        _text(row['description'], label + ' description')
    return indexed


def _literal(quote, message, label):
    _text(quote, label + ' quote')
    _require(quote in message['text'], label + ' quote must occur in public source text')


def _later_partner(ids, origins, messages, speaker, label):
    """Reject a backward or invented cross-thread observation opportunity."""
    origin_thread = messages[origins[0]]['thread']
    end = max(messages[mid]['position'] for mid in origins)
    _require(all(messages[mid]['thread'] == origin_thread for mid in ids),
             label + ' crosses threads without established chronology')
    _require(all(messages[mid]['position'] > end for mid in ids),
             label + ' must follow all origin sources in local order')
    _require(any(messages[mid]['speaker'] != speaker for mid in ids),
             label + ' needs an other-speaker contribution')


def _article_index(articles):
    rows = articles.get('articles') if isinstance(articles, dict) else articles
    _index(rows, 'article')
    sections = {}
    for article in rows:
        for key, section in _index(article.get('sections'), 'article section').items():
            _require(key not in sections, 'Duplicate article section ID')
            sections[key] = section
    return sections


def _validate_contributions(inquiry, messages, sections):
    _fields(inquiry, {'schema_version', 'scope', 'selection_rule', 'limitations',
                     'direction_kinds', 'outcome_kinds', 'contributions'}, 'Inquiry development')
    _require(type(inquiry['schema_version']) is int and inquiry['schema_version'] == 1,
             'Unsupported inquiry schema')
    for key in ('scope', 'selection_rule'):
        _text(inquiry[key], 'inquiry ' + key)
    _texts(inquiry['limitations'], 'inquiry limitations')
    directions = _definitions(inquiry['direction_kinds'], DIRECTION_KINDS, 'Direction kind')
    outcomes = _definitions(inquiry['outcome_kinds'], OUTCOME_KINDS, 'Outcome kind')
    contributions = _index(inquiry['contributions'], 'contribution')
    _require(bool(contributions), 'Inquiry needs selected contributions')
    used = set()
    for row in contributions.values():
        _fields(row, {'id', 'label', 'speaker', 'source_ids', 'proposition', 'evidence',
                      'direction_kinds', 'context_sources', 'followup', 'outcomes',
                      'article_links', 'limits'}, 'Selected contribution')
        for key in ('label', 'proposition', 'limits'):
            _text(row[key], 'contribution ' + key)
        _require(row['speaker'] in ROLES, 'Invalid contribution speaker')
        _references(row['source_ids'], messages, 'contribution sources')
        origins = row['source_ids']
        _require(all(messages[mid]['speaker'] == row['speaker'] for mid in origins),
                 'Contribution source speaker mismatch')
        _require(all(messages[mid]['eligible'] for mid in origins),
                 'Contribution must use eligible public excerpts')
        _require(len({messages[mid]['thread'] for mid in origins}) == 1,
                 'Contribution origin crosses threads')
        _references(row['direction_kinds'], directions, 'contribution directions', nonempty=False)
        _references(row['context_sources'], messages, 'contribution context', nonempty=False)
        used.update(origins + row['context_sources'])
        _require(isinstance(row['evidence'], list) and bool(row['evidence']),
                 'Contribution needs literal evidence')
        evidence_sources = set()
        for evidence in row['evidence']:
            _fields(evidence, {'source', 'quote'}, 'Contribution evidence')
            _require(evidence['source'] in origins, 'Evidence source is outside contribution origin')
            _literal(evidence['quote'], messages[evidence['source']], 'Contribution evidence')
            evidence_sources.add(evidence['source'])
        _require(evidence_sources == set(origins), 'Every origin source needs literal evidence')

        followup = row['followup']
        _fields(followup, {'status', 'source_ids', 'rationale'}, 'Follow-up observation')
        _require(followup['status'] in FOLLOWUP_STATUSES, 'Invalid follow-up status')
        _references(followup['source_ids'], messages, 'follow-up sources', nonempty=False)
        _text(followup['rationale'], 'follow-up rationale')
        used.update(followup['source_ids'])
        if followup['status'] == 'observed':
            _require(bool(followup['source_ids']), 'Observed follow-up requires evidence')
            _later_partner(followup['source_ids'], origins, messages, row['speaker'], 'Observed follow-up')
        elif followup['status'] == 'none_in_record':
            _require(not followup['source_ids'], 'No recorded follow-up cannot have follow-up sources')
        _require(isinstance(row['outcomes'], list), 'Contribution outcomes must be a list')
        _require(followup['status'] == 'observed' or not row['outcomes'],
                 'Unobserved or uncertain follow-up cannot have counted outcomes')
        for outcome in row['outcomes']:
            _fields(outcome, {'kind', 'source_ids', 'rationale'}, 'Contribution outcome')
            _require(outcome['kind'] in outcomes, 'Unknown outcome kind')
            _references(outcome['source_ids'], messages, 'outcome sources')
            _text(outcome['rationale'], 'outcome rationale')
            _later_partner(outcome['source_ids'], origins, messages, row['speaker'], 'Outcome')
            used.update(outcome['source_ids'])
        _require(isinstance(row['article_links'], list), 'Contribution article links must be a list')
        seen_article_links = set()
        for link in row['article_links']:
            _fields(link, {'section_id', 'relationship', 'rationale'}, 'Contribution article link')
            _require(link['section_id'] in sections, 'Unknown article section')
            _require(link['relationship'] in ARTICLE_RELATIONS, 'Unknown article relationship')
            _text(link['rationale'], 'article-link rationale')
            identity = (link['section_id'], link['relationship'])
            _require(identity not in seen_article_links, 'Duplicate contribution article link')
            seen_article_links.add(identity)
    return used


def _validate_paths(paths, messages, sections):
    _fields(paths, {'schema_version', 'scope', 'selection_rule', 'limitations', 'paths',
                   'retrospective'}, 'Question paths')
    _require(type(paths['schema_version']) is int and paths['schema_version'] == 1,
             'Unsupported question-path schema')
    for key in ('scope', 'selection_rule'):
        _text(paths[key], 'path ' + key)
    _texts(paths['limitations'], 'path limitations')
    indexed = _index(paths['paths'], 'question path')
    _require(bool(indexed), 'Question paths cannot be empty')
    used = set()
    for path in indexed.values():
        _fields(path, {'id', 'title', 'thread', 'summary', 'events', 'links', 'article_links'},
                'Question path')
        for key in ('title', 'thread', 'summary'):
            _text(path[key], 'question path ' + key)
        events = _index(path['events'], 'path event')
        _require(bool(events), 'Question path requires events')
        prior_position = 0
        relation_labels = {}
        seen_messages = set()
        for event in events.values():
            _fields(event, {'id', 'message', 'label', 'state', 'relationships', 'pursuit'},
                    'Question-path event')
            _require(event['message'] in messages, 'Unknown path message')
            message = messages[event['message']]
            _require(message['eligible'], 'Path event must use an eligible public excerpt')
            _require(message['thread'] == path['thread'], 'Question path crosses threads')
            _require(event['message'] not in seen_messages, 'Duplicate path source message')
            _require(message['position'] > prior_position, 'Path events are not in increasing local order')
            seen_messages.add(event['message'])
            prior_position = message['position']
            used.add(event['message'])
            for key in ('label', 'state'):
                _text(event[key], 'path event ' + key)
            for relation in _index(event['relationships'], 'conceptual relationship').values():
                _fields(relation, {'id', 'label', 'quote'}, 'Conceptual relationship')
                _text(relation['label'], 'conceptual relationship label')
                _literal(relation['quote'], message, 'Conceptual relationship')
                if relation['id'] in relation_labels:
                    _require(relation_labels[relation['id']] == relation['label'],
                             'Repeated relationship ID changes its label')
                relation_labels[relation['id']] = relation['label']
            _require(isinstance(event['pursuit'], list), 'Pursuit annotations must be a list')
            for mark in event['pursuit']:
                _fields(mark, {'kind', 'quote', 'rationale'}, 'Pursuit annotation')
                _require(mark['kind'] in PURSUIT_KINDS, 'Unknown pursuit kind')
                _literal(mark['quote'], message, 'Pursuit annotation')
                _text(mark['rationale'], 'pursuit rationale')
        _require(isinstance(path['links'], list), 'Path links must be a list')
        seen_links = set()
        for link in path['links']:
            _fields(link, {'source', 'target', 'kind', 'rationale'}, 'Question-path link')
            _references([link['source'], link['target']], events, 'path-link endpoints')
            _require(link['kind'] in PATH_LINK_KINDS, 'Unknown path-link kind')
            _text(link['rationale'], 'path-link rationale')
            source = messages[events[link['source']]['message']]
            target = messages[events[link['target']]['message']]
            _require(source['position'] < target['position'],
                     'Path link must run from earlier context to its later development or return')
            identity = (link['source'], link['target'], link['kind'])
            _require(identity not in seen_links, 'Duplicate path link')
            seen_links.add(identity)
        _require(isinstance(path['article_links'], list), 'Path article links must be a list')
        seen_article_links = set()
        for link in path['article_links']:
            _fields(link, {'section_id', 'event_ids', 'role', 'rationale'}, 'Question-path article link')
            _require(link['section_id'] in sections, 'Unknown path article section')
            _references(link['event_ids'], events, 'article-link events')
            _require(link['role'] in ARTICLE_ROLES, 'Unknown path article role')
            _text(link['rationale'], 'path article rationale')
            for event in link['event_ids']:
                identity = (link['section_id'], event, link['role'])
                _require(identity not in seen_article_links, 'Duplicate path article-link cell')
                seen_article_links.add(identity)
    retrospective = paths['retrospective']
    _fields(retrospective, {'status', 'recorded_date', 'text'}, 'Retrospective account')
    _require(retrospective['status'] == 'retrospective researcher account',
             'Retrospective account must be labelled as retrospective')
    _text(retrospective['text'], 'retrospective account text')
    _text(retrospective['recorded_date'], 'retrospective account date')
    try:
        parsed_date = date.fromisoformat(retrospective['recorded_date'])
    except (TypeError, ValueError):
        raise ValueError('Invalid retrospective account date') from None
    _require(parsed_date.isoformat() == retrospective['recorded_date'], 'Invalid retrospective account date')
    return used


def _contribution_counts(result):
    rows = result['contributions']
    result['direction_counts'] = []
    for kind in result['direction_kinds']:
        ids = {role: [r['id'] for r in rows if r['speaker'] == role and kind['id'] in r['direction_kinds']]
               for role in ROLES}
        result['direction_counts'].append({'id': kind['id'], 'label': kind['label'],
            **{role: len(ids[role]) for role in ROLES},
            **{role + '_ids': ids[role] for role in ROLES}})
    result['contribution_totals'] = {}
    for role in ROLES:
        local = [r for r in rows if r['speaker'] == role]
        statuses = Counter(r['followup']['status'] for r in local)
        result['contribution_totals'][role] = {'selected': len(local),
            **{status: statuses[status] for status in ('observed', 'none_in_record', 'uncertain')}}
    result['uptake_counts'] = []
    for kind in result['outcome_kinds']:
        output = {'id': kind['id'], 'label': kind['label']}
        for role in ROLES:
            local = [r for r in rows if r['speaker'] == role and r['followup']['status'] == 'observed']
            ids = [r['id'] for r in local if any(o['kind'] == kind['id'] for o in r['outcomes'])]
            output.update({role + '_count': len(ids), role + '_total': len(local),
                           role + '_ids': ids, role + '_rate': len(ids) / len(local) if local else None})
        result['uptake_counts'].append(output)


def _path_counts(result, messages):
    for path in result['paths']:
        seen = set()
        for event in path['events']:
            message = messages[event['message']]
            event['speaker'] = message['speaker']
            event['position'] = message['position']
            ids = [r['id'] for r in event['relationships']]
            event['relationship_count'] = len(ids)
            event['new_relationship_ids'] = [rid for rid in ids if rid not in seen]
            seen.update(ids)
        human_events = [e for e in path['events'] if e['speaker'] == 'human']
        returns = [e for e in human_events if any(p['kind'] == 'return' for p in e['pursuit'])]
        path['summary_counts'] = {
            'events': len(path['events']), 'human_events': len(human_events),
            'assistant_events': len(path['events']) - len(human_events),
            'distinct_relationships': len(seen),
            'human_return_events': len(returns),
            'human_returns_with_new_relationship': sum(bool(e['new_relationship_ids']) for e in returns),
            'article_sections': len({link['section_id'] for link in path['article_links']}),
            'article_linked_events': len({eid for link in path['article_links'] for eid in link['event_ids']}),
            'human_pursuit': {kind: sum(any(p['kind'] == kind for p in e['pursuit']) for e in human_events)
                              for kind in sorted(PURSUIT_KINDS)},
        }


def build_inquiry_analysis(inquiry, question_paths, messages, articles):
    """Return a reproducible public analysis without changing any input object.

    Direction and uptake counts are non-exclusive counts of selected bounded
    contributions. Observation of an interlocutor's response is required for an
    uptake rate. Article links remain declared interpretations, never automatic
    source-overlap matches. Question paths use only their own local chronology.
    """
    for label, value in (('inquiry development', inquiry), ('question paths', question_paths)):
        validate_public_input(value, label)
    indexed = _index(messages, 'public message')
    for message in indexed.values():
        _text(message.get('text'), 'public source text')
        _require(message.get('speaker') in ROLES, 'Invalid public source speaker')
        _text(message.get('thread'), 'public source thread')
        _require(type(message.get('position')) is int and message['position'] > 0,
                 'Invalid public source position')
        _require(type(message.get('eligible')) is bool, 'Invalid public source eligibility')
    sections = _article_index(articles)
    used = _validate_contributions(inquiry, indexed, sections)
    used.update(_validate_paths(question_paths, indexed, sections))
    result = deepcopy(inquiry)
    result['paths'] = deepcopy(question_paths['paths'])
    result['path_scope'] = question_paths['scope']
    result['path_selection_rule'] = question_paths['selection_rule']
    result['path_limitations'] = deepcopy(question_paths['limitations'])
    result['retrospective'] = deepcopy(question_paths['retrospective'])
    _contribution_counts(result)
    _path_counts(result, indexed)
    result['source_text_sha256'] = {
        mid: hashlib.sha256(indexed[mid]['text'].encode('utf-8')).hexdigest() for mid in sorted(used)
    }
    result['stats'] = {'selected_contributions': len(result['contributions']),
        'question_paths': len(result['paths']),
        'path_event_appearances': sum(len(p['events']) for p in result['paths']),
        'distinct_path_messages': len({e['message'] for p in result['paths'] for e in p['events']}),
        'distinct_supporting_messages': len(used)}
    return result
