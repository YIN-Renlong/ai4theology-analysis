"""Validate source-linked development interpretations and derive coverage counts.

This module counts selected, explicitly annotated events. It never infers an
emotion, learning gain, originality claim or share of intellectual ownership.
Chronology is local to a thread; crossing a thread boundary requires an explicit
source dependency. Public source text remains the evidence behind every event.
"""
from collections import Counter
from copy import deepcopy
import re
from urllib.parse import urlsplit

from development_analysis import validate_public_input

STATUS = 'AI-assisted, source-linked, provisional interpretation'
SAFE_ID = re.compile(r'[A-Za-z][A-Za-z0-9_.-]*\Z')
TOP_FIELDS = {'schema_version', 'status', 'scope', 'trajectories',
              'learning_evidence', 'motivation_evidence', 'limitations',
              'methods_rules', 'methods_references'}
TRAJECTORY_FIELDS = {'id', 'title', 'question', 'end_status',
                     'theological_connection', 'events', 'interpretation', 'limits'}
TRAJECTORY_OPTIONAL = {'cross_thread_note', 'cross_thread_dependencies'}
EVENT_FIELDS = {'message', 'speaker', 'thread', 'position', 'kind',
                'contribution', 'state'}
LEARNING_FIELDS = {'id', 'title', 'earlier', 'human_evidence', 'later',
                   'evidence_type', 'assessment', 'interpretation', 'limits'}
MOTIVATION_FIELDS = {'id', 'message', 'kind', 'quote', 'interpretation', 'limit'}
REFERENCE_FIELDS = {'id', 'authors', 'year', 'title', 'url', 'rule'}


def _require(condition, label):
    if not condition:
        raise ValueError(label)


def _fields(value, required, label, optional=frozenset()):
    _require(isinstance(value, dict), label + ' must be an object')
    _require(required <= set(value) <= required | optional,
             label + ' fields differ from public schema')


def _text(value, label):
    _require(isinstance(value, str) and bool(value.strip()), 'Invalid ' + label)
    return value


def _texts(values, label, nonempty=True):
    _require(isinstance(values, list) and (not nonempty or bool(values)),
             'Invalid ' + label)
    for value in values:
        _text(value, label + ' entry')
    return values


def _index(values, label):
    _require(isinstance(values, list), label + ' must be a list')
    result = {}
    for value in values:
        _require(isinstance(value, dict), 'Invalid ' + label + ' entry')
        identity = _text(value.get('id'), label + ' ID')
        _require(SAFE_ID.fullmatch(identity) is not None, 'Invalid ' + label + ' ID')
        _require(identity not in result, 'Duplicate ' + label + ' ID')
        result[identity] = value
    return result


def _references(values, allowed, label, nonempty=True):
    _require(isinstance(values, list) and (not nonempty or bool(values)),
             'Invalid ' + label)
    _require(all(isinstance(v, str) and v in allowed for v in values),
             'Unknown reference in ' + label)
    _require(len(values) == len(set(values)), 'Duplicate reference in ' + label)
    return values


def _ordered_sources(ids, messages, dependencies, label):
    """Retain caller order, rejecting backward local steps or invented bridges."""
    positions = {}
    previous = None
    for identity in ids:
        source = messages[identity]
        thread, position = source['thread'], source['position']
        _require(thread not in positions or position > positions[thread],
                 label + ' is not in increasing local order')
        if previous is not None and messages[previous]['thread'] != thread:
            _require((previous, identity) in dependencies,
                     label + ' crosses threads without a declared dependency')
        positions[thread] = position
        previous = identity


def _alignment_rows(articles, ids):
    rows = []
    for article in articles:
        for section in article['sections']:
            common = [mid for mid in section['source_ids'] if mid in ids]
            if common:
                rows.append({'article_id': article['id'],
                             'article_title': article['title'],
                             'section_id': section['id'],
                             'section_title': section['title'],
                             'source_ids': common,
                             'rationale': section['alignment_rationale']})
    return rows


def build_development_evidence(evidence, messages, articles, relationships):
    """Return a validated copy of evidence with reproducible coverage statistics.

    ``articles`` accepts the existing list or its ``{'articles': [...]}``
    wrapper. ``relationships`` includes declared cross-thread relationships
    from the main analysis. A selected trajectory can declare an additional
    source dependency with a rationale; the declaration is kept in the output.
    """
    for label, value in [('development evidence', evidence), ('messages', messages),
                         ('articles', articles), ('relationships', relationships)]:
        validate_public_input(value, label)
    _fields(evidence, TOP_FIELDS, 'Development evidence')
    _require(type(evidence['schema_version']) is int and evidence['schema_version'] == 1,
             'Unsupported development schema version')
    _require(evidence['status'] == STATUS, 'Unrecognized development review status')
    _text(evidence['scope'], 'development scope')
    _texts(evidence['limitations'], 'development limitations')
    _texts(evidence['methods_rules'], 'method rules')
    indexed = _index(messages, 'message')
    for identity, message in indexed.items():
        _require(message.get('speaker') in ('human', 'assistant'), 'Invalid source speaker')
        _text(message.get('thread'), 'source thread')
        _require(type(message.get('position')) is int and message['position'] > 0,
                 'Invalid source position')
        _require(identity == f"{message['thread']}-{message['position']:03d}",
                 'Source ID and position differ')
        _require(type(message.get('eligible')) is bool, 'Invalid source eligibility')
        _text(message.get('text'), 'public source text')
    article_list = articles.get('articles') if isinstance(articles, dict) else articles
    article_index = _index(article_list, 'article')
    section_ids = set()
    for article in article_list:
        _text(article.get('title'), 'article title')
        for identity, section in _index(article.get('sections'), 'article section').items():
            _require(identity not in section_ids, 'Duplicate article section ID')
            section_ids.add(identity)
            _text(section.get('title'), 'article section title')
            _text(section.get('alignment_rationale'), 'article alignment rationale')
            _references(section.get('source_ids'), indexed, 'article source IDs', nonempty=False)
    dependencies = set()
    for relation in _index(relationships, 'relationship').values():
        source, target = relation.get('source'), relation.get('target')
        _references([source, target], indexed, 'relationship endpoints')
        if indexed[source]['thread'] != indexed[target]['thread']:
            dependencies.add((source, target))
        else:
            _require(indexed[source]['position'] < indexed[target]['position'],
                     'Within-thread relationship is not in increasing order')
    trajectories = _index(evidence['trajectories'], 'trajectory')
    for trajectory in trajectories.values():
        _fields(trajectory, TRAJECTORY_FIELDS, 'Trajectory', TRAJECTORY_OPTIONAL)
        for key in TRAJECTORY_FIELDS - {'events', 'limits'}:
            _text(trajectory[key], 'trajectory ' + key)
        _texts(trajectory['limits'], 'trajectory limits')
        if 'cross_thread_note' in trajectory:
            _text(trajectory['cross_thread_note'], 'cross-thread note')
        declared = trajectory.get('cross_thread_dependencies', [])
        _require(isinstance(declared, list), 'Cross-thread dependencies must be a list')
        for dependency in declared:
            _fields(dependency, {'source', 'target', 'rationale'}, 'Cross-thread dependency')
            _references([dependency['source'], dependency['target']], indexed,
                        'declared dependency endpoints')
            _text(dependency['rationale'], 'declared dependency rationale')
            _require(indexed[dependency['source']]['thread'] != indexed[dependency['target']]['thread'],
                     'Declared cross-thread dependency stays within one thread')
            dependencies.add((dependency['source'], dependency['target']))
    used_messages = set()
    result = deepcopy(evidence)
    total_events = 0
    for trajectory in result['trajectories']:
        events = trajectory['events']
        _require(isinstance(events, list) and bool(events), 'Trajectory needs events')
        ids = []
        for event in events:
            _fields(event, EVENT_FIELDS, 'Trajectory event')
            _references([event['message']], indexed, 'event message')
            source = indexed[event['message']]
            _require(source['eligible'], 'Development event requires an eligible public excerpt')
            _require(type(event['position']) is int, 'Invalid event position')
            for key in ('speaker', 'thread', 'position'):
                _require(event[key] == source[key], 'Event ' + key + ' differs from source')
            for key in ('kind', 'contribution', 'state'):
                _text(event[key], 'event ' + key)
            ids.append(event['message'])
        _references(ids, indexed, 'trajectory event IDs')
        _ordered_sources(ids, indexed, dependencies, 'Trajectory')
        for declared in trajectory.get('cross_thread_dependencies', []):
            _require(declared['source'] in ids and declared['target'] in ids,
                     'Declared dependency is outside its trajectory')
        alignments = _alignment_rows(article_list, set(ids))
        roles = Counter(event['speaker'] for event in events)
        trajectory['stats'] = {
            'event_count': len(events), 'human_events': roles['human'],
            'assistant_events': roles['assistant'], 'unique_messages': len(set(ids)),
            'message_ids': ids,
            'event_kind_counts': dict(sorted(Counter(event['kind'] for event in events).items())),
            'article_section_ids': [row['section_id'] for row in alignments],
            'article_alignments': alignments,
        }
        total_events += len(events)
        used_messages.update(ids)
    learning = _index(result['learning_evidence'], 'learning evidence')
    for entry in learning.values():
        _fields(entry, LEARNING_FIELDS, 'Learning evidence')
        for key in LEARNING_FIELDS - {'earlier', 'human_evidence', 'later'}:
            _text(entry[key], 'learning ' + key)
        for key in ('earlier', 'human_evidence', 'later'):
            _references(entry[key], indexed, 'learning ' + key, nonempty=key != 'later')
            _require(all(indexed[mid]['eligible'] for mid in entry[key]),
                     'Learning evidence requires eligible public excerpts')
        _require(all(indexed[mid]['speaker'] == 'human' for mid in entry['human_evidence']),
                 'Human learning evidence must refer to human messages')
        sequence = entry['earlier'] + entry['human_evidence'] + entry['later']
        _references(sequence, indexed, 'learning sequence')
        _ordered_sources(sequence, indexed, dependencies, 'Learning sequence')
    motivation = _index(result['motivation_evidence'], 'motivation evidence')
    for entry in motivation.values():
        _fields(entry, MOTIVATION_FIELDS, 'Motivation evidence')
        _references([entry['message']], indexed, 'motivation message')
        source = indexed[entry['message']]
        _require(source['speaker'] == 'human' and source['eligible'],
                 'Motivation evidence must refer to an eligible human message')
        for key in MOTIVATION_FIELDS - {'message'}:
            _text(entry[key], 'motivation ' + key)
        _require(entry['quote'] in source['text'],
                 'Motivation quotation is not a literal substring of public source text')
        entry['speaker'], entry['thread'], entry['position'] = (
            source['speaker'], source['thread'], source['position'])
    for reference in _index(result['methods_references'], 'method reference').values():
        _fields(reference, REFERENCE_FIELDS, 'Method reference')
        for key in REFERENCE_FIELDS - {'year'}:
            _text(reference[key], 'method reference ' + key)
        _require(type(reference['year']) is int and 1800 <= reference['year'] <= 2100,
                 'Invalid method reference year')
        url = urlsplit(reference['url'])
        _require(url.scheme == 'https' and bool(url.netloc) and url.username is None,
                 'Method reference must be a public HTTPS URL')
    result['stats'] = {'trajectory_count': len(trajectories),
                       'selected_event_count': total_events,
                       'unique_trajectory_messages': len(used_messages),
                       'learning_evidence_count': len(learning),
                       'motivation_evidence_count': len(motivation),
                       'interpretation': 'Counts describe the selected annotated events; a message can appear in several trajectories. They are not learning scores or authorship shares.'}
    return result
