"""Reproduce the aggregate quotation check locally, without exporting transcripts.

Run python3 scripts/confession_reuse.py --sources /path/to/exports
using a directory outside the repository. It must contain one ChatGPT Markdown
export for each -1-, -2- and -3- filename marker. The public build only calls
validate_reuse on the saved counts. No original words, filenames, identifiers
of matching messages, or private content hashes belong in those counts.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
import unicodedata

DATA = Path(__file__).resolve().parents[1] / 'data' / 'confession'
THRESHOLDS = ('8', '12', '20', '30')
DIRECTIONS = ('AI_to_human', 'human_to_AI')
FIELDS = {'raw', 'edited', 'challenges', 'all_shared_runs_in_previous_message', 'local_comparison'}
CONTROL = {'n', 'adjacent', 'one_reply_earlier'}


def _require(condition, message):
    if not condition:
        raise ValueError(message)


def _shape(obj, keys):
    _require(type(obj) is dict and set(obj) == set(keys), 'Unexpected quotation summary fields')


def _count(value, limit):
    _require(type(value) is int and 0 <= value <= limit, 'Invalid quotation count')


def _tokens(text):
    """Follow the original English/Italian audit, including its token range."""
    text = re.sub(r'https?://[^\s)]+', ' ', text.replace(r'\:', ':'), flags=re.I)
    return re.findall('[a-zà-ÿ0-9]+', unicodedata.normalize('NFKC', text).lower())


def _runs(tokens, n):
    return {tuple(tokens[i:i+n]) for i in range(len(tokens) - n + 1)}


def _inputs(messages, relationships):
    """Use local archive positions rather than adjoining filtered passages."""
    positions = {(m['thread'], m['position']): m['id'] for m in messages}
    index = {m['id']: m for m in messages}
    _require(len(index) == len(positions) == len(messages), 'Duplicate archive position')
    public = {m['id']: m['analysis_text'] for m in messages if m['eligible']}
    challenges = {(r['source'], r['target']) for r in relationships if r['type'] == 'challenges'}
    fields = ('id', 'thread', 'position', 'speaker', 'eligible', 'analysis_text')
    rows = sorted(tuple(m[k] for k in fields) for m in messages)
    serial = json.dumps([rows, sorted(challenges)], ensure_ascii=False, separators=(',', ':'))
    digest = sha256(serial.encode('utf8')).hexdigest()
    groups = {key: [] for key in DIRECTIONS}
    for a in public:
        m = index[a]
        thread, position = m['thread'], m['position']
        b = positions.get((thread, position + 1))
        if b not in public or m['speaker'] == index[b]['speaker']:
            continue
        direction = 'human_to_AI' if m['speaker'] == 'human' else 'AI_to_human'
        # Only the matched comparison needs a second eligible preceding reply.
        earlier = positions.get((thread, position - 2))
        if earlier not in public or index[earlier]['speaker'] != m['speaker']:
            earlier = None
        groups[direction].append((a, b, earlier, positions.get((thread, position - 1))))
    return public, challenges, groups, digest


def _saul_count(texts):
    return sum(bool(re.search(r'\bsaul\b', t, re.I))
               for k, t in texts.items() if k.startswith('F3-'))


def summarise(raw, messages, relationships):
    """Count each adjacent pair once, even when it shares several passages."""
    public, challenges, groups, digest = _inputs(messages, relationships)
    _require(set(raw) == {m['id'] for m in messages}, 'Original messages do not match archive')
    raw_tokens = {i: _tokens(raw[i]) for i in public}
    edited_tokens = {i: _tokens(s) for i, s in public.items()}
    out = {'schema_version': 1, 'public_sha256': digest,
           'F3_Saul': {'raw': _saul_count({i: raw[i] for i in public}), 'edited': _saul_count(public)}}
    for key, pairs in groups.items():
        out[key] = {'total': len(pairs),
                    'challenge_total': sum((a, b) in challenges for a, b, _, _ in pairs)}
    for threshold in THRESHOLDS:
        n = int(threshold)
        runs = {i: _runs(t, n) for i, t in raw_tokens.items()}
        edited = {i: _runs(t, n) for i, t in edited_tokens.items()}
        for key, pairs in groups.items():
            control = dict(n=0, adjacent=0, one_reply_earlier=0)
            row = dict(raw=0, edited=0, challenges=0, all_shared_runs_in_previous_message=0,
                       local_comparison=control)
            for a, b, earlier, preceding in pairs:
                shared = runs[a] & runs[b]
                row['edited'] += not edited[a].isdisjoint(edited[b])
                if shared:
                    row['raw'] += 1
                    row['challenges'] += (a, b) in challenges
                    # The original can include a quoted passage even when the
                    # immediately preceding turn was excluded as editorial.
                    if preceding:
                        prior = runs.get(preceding)
                        if prior is None:
                            prior = _runs(_tokens(raw[preceding]), n)
                        row['all_shared_runs_in_previous_message'] += shared <= prior
                if earlier:
                    control['n'] += 1
                    control['adjacent'] += bool(shared)
                    control['one_reply_earlier'] += not runs[earlier].isdisjoint(runs[b])
            out[key][threshold] = row
    return validate_reuse(out, messages, relationships)


def validate_reuse(summary, messages, relationships):
    """Strict numeric allowlist and public-input check. Never load private files."""
    public, challenges, groups, digest = _inputs(messages, relationships)
    _shape(summary, {'schema_version', 'public_sha256', 'F3_Saul', *DIRECTIONS})
    _require(type(summary['schema_version']) is int and summary['schema_version'] == 1,
             'Unsupported quotation schema')
    _require(summary['public_sha256'] == digest, 'Stale quotation summary for public inputs')
    _shape(summary['F3_Saul'], {'raw', 'edited'})
    for value in summary['F3_Saul'].values():
        _count(value, sum(k.startswith('F3-') for k in public))
    _require(summary['F3_Saul']['edited'] == _saul_count(public), 'Incorrect public term count')
    words = {i: _tokens(text) for i, text in public.items()}
    for key, pairs in groups.items():
        group = summary[key]
        _shape(group, {'total', 'challenge_total', *THRESHOLDS})
        total = len(pairs)
        challenge_total = sum((a, b) in challenges for a, b, _, _ in pairs)
        matched = sum(bool(earlier) for _, _, earlier, _ in pairs)
        for name, expected in [('total', total), ('challenge_total', challenge_total)]:
            _count(group[name], expected)
            _require(group[name] == expected, 'Incorrect quotation denominator')
        limits = {'raw': total, 'challenges': challenge_total, 'adjacent': matched,
                  'one_reply_earlier': matched}
        for threshold in THRESHOLDS:
            row = group[threshold]
            _shape(row, FIELDS)
            comp = row['local_comparison']
            _shape(comp, CONTROL)
            _count(comp['n'], matched)
            _require(comp['n'] == matched, 'Incorrect matched denominator')
            for name, limit in limits.items():
                value = comp[name] if name in CONTROL else row[name]
                _count(value, limit)
                limits[name] = value
            _count(row['all_shared_runs_in_previous_message'], row['raw'])
            _require(0 <= row['raw'] - row['challenges'] <= total - challenge_total and
                     0 <= row['raw'] - comp['adjacent'] <= total - matched,
                     'Inconsistent quotation subset')
            _count(row['edited'], total)
            n = int(threshold)
            edited = {i: _runs(t, n) for i, t in words.items()}
            _require(row['edited'] == sum(not edited[a].isdisjoint(edited[b]) for a, b, _, _ in pairs),
                     'Incorrect edited quotation count')
    return summary


def read_exports(directory, messages):
    raw = {}
    index = {m['id']: m['speaker'] for m in messages}
    for number in (1, 2, 3):
        files = list(directory.glob(f'ChatGPT-*-{number}-*.md'))
        _require(len(files) == 1, 'Expected one Markdown export for each numbered thread')
        parts = re.split(r'^#### (You|ChatGPT):[ \t\r]*$', files[0].read_text(encoding='utf8'), flags=re.M)
        for position, (label, text) in enumerate(zip(parts[1::2], parts[2::2]), 1):
            key = f'F{number}-{position:03d}'
            role = 'human' if label == 'You' else 'assistant'
            _require(index.get(key) == role, 'Source order or role mismatch')
            raw[key] = text.strip()
    _require(set(raw) == set(index), 'Incomplete source archive')
    return raw


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sources', type=Path, required=True)
    args = parser.parse_args()
    messages, relationships = [], []
    for thread in ('F3', 'F1', 'F2'):
        messages.extend(json.loads((DATA / f'{thread}.json').read_text(encoding='utf8')))
        relationships.extend(json.loads((DATA / f'{thread}-links.json').read_text(encoding='utf8')))
    result = summarise(read_exports(args.sources, messages), messages, relationships)
    (DATA / 'quotation-summary.json').write_text(json.dumps(result, indent=2) + '\n', encoding='utf8')


if __name__ == '__main__':
    main()
