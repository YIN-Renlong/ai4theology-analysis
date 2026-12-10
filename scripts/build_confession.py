#!/usr/bin/env python3
"""Build the confession case from curated public excerpts, never private exports."""
from __future__ import annotations

import csv
import hashlib
import html
import io
import json
from pathlib import Path

from analyze_confession import build_analysis
from confession_development import build_development_evidence
from confession_contributions import build_contribution_analysis

ROOT = Path(__file__).resolve().parents[1]


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def static_index(messages, articles):
    """A no-JavaScript index contains only the already-curated public display text."""
    parts = ['<h2>Selected source passages</h2><p>These edited excerpts and summaries are the public research record. They are not complete transcripts.</p>']
    for message in messages:
        parts.append('<details><summary>' + html.escape(f"{message['id']} · {message['speaker']} · {message['title']}") + '</summary><p>' + html.escape(message['text']) + '</p><p>' + html.escape(message.get('context_note', '')) + '</p></details>')
    for article in articles:
        parts.append('<h2>' + html.escape(article['title']) + '</h2>')
        for section in article['sections']:
            parts.append('<details><summary>' + html.escape(f"{section['id']} · {section['title']}") + '</summary><p>' + html.escape(section['excerpt']) + '</p></details>')
    return '\n'.join(parts)


def csv_text(fields, rows):
    stream = io.StringIO(newline='')
    writer = csv.DictWriter(stream, fieldnames=fields, extrasaction='ignore', lineterminator='\n')
    writer.writeheader()
    writer.writerows(rows)
    return stream.getvalue()


def build():
    source = ROOT / 'data' / 'confession'
    paths = [ROOT / 'data/confession-codebook.json']
    codebook = load(paths[0])
    messages, relationships = [], []
    for thread in ('F3', 'F1', 'F2'):
        for suffix in ('', '-links'):
            path = source / f'{thread}{suffix}.json'
            paths.append(path)
            (relationships if suffix else messages).extend(load(path))
    article_path, design_path = source / 'articles.json', source / 'design.json'
    paths.extend([article_path, design_path])
    articles = load(article_path)['articles']
    design = load(design_path)
    embeddings_path = source / 'embeddings.json'
    embeddings = load(embeddings_path) if embeddings_path.exists() else None
    if embeddings_path.exists():
        paths.append(embeddings_path)
    result = build_analysis(messages, articles, codebook, relationships, design, embeddings)
    development_path = source / 'development-evidence.json'
    paths.append(development_path)
    result['development_evidence'] = build_development_evidence(
        load(development_path), result['messages'], result['articles'], result['relationships'])
    ledger_path, questions_path = source / 'contribution-ledger.json', source / 'question-development.json'
    paths.extend([ledger_path, questions_path])
    result['development_analysis'] = build_contribution_analysis(
        load(ledger_path), load(questions_path), result['messages'], result['articles'])
    thread_labels = {
        'F3': 'Confession, disclosure and institutional roles',
        'F1': 'Conversion, architecture and trust',
        'F2': 'Translation, interpretation and source corrections',
    }
    for thread in result['threads']:
        thread['label'] = thread_labels[thread['id']]
    result['provenance'] = {
        'inputs': {str(path.relative_to(ROOT)): hashlib.sha256(path.read_bytes()).hexdigest() for path in paths},
        'scope': 'Three preserved threads; local message order, with documented cross-thread dependencies. No global clock-time order is asserted.',
        'text_policy': 'Human excerpts are lightly edited for grammar while preserving meaning and uncertainty. Selected assistant excerpts and translated article passages are labelled. Private raw exports are not included.',
        'analysis_policy': 'Calculations use selected analysis_text spans. Copied quotations, full drafts, saved templates and routine editorial summaries are excluded from the numerical text corpus. Coverage and eligibility remain inspectable.',
        'coding_policy': codebook['coding_status'],
        'adaptation': 'StuGPTViz motivates linked coding, pattern exploration and source inspection. The theological theme codebook, cross-thread recurrence, design mapping and article-alignment audit are adaptations for this case.',
        'reference': {'title': 'StuGPTViz: A Visual Analytics Approach to Understand Student–ChatGPT Interactions', 'url': 'https://doi.org/10.1109/TVCG.2024.3456363'},
    }
    out = ROOT / 'site/data'
    out.mkdir(parents=True, exist_ok=True)
    (out / 'confession-analysis.json').write_text(json.dumps(result, ensure_ascii=False, separators=(',', ':'), allow_nan=False) + '\n', encoding='utf-8')
    template = (ROOT / 'site/confession-template.html').read_text(encoding='utf-8')
    if template.count('__CONFESSION_STATIC__') != 1:
        raise ValueError('Template requires exactly one static index placeholder.')
    for stylesheet in ('confession.css', 'confession-development.css'):
        version = hashlib.sha256((ROOT / 'site' / stylesheet).read_bytes()).hexdigest()[:12]
        template = template.replace(f'href="{stylesheet}"', f'href="{stylesheet}?v={version}"')
    (ROOT / 'site/ai-and-confession.html').write_text(template.replace('__CONFESSION_STATIC__', static_index(messages, articles)), encoding='utf-8')
    rows = [{**m, 'functions': ';'.join(m['functions']), 'themes': ';'.join(m['themes'])} for m in messages]
    (out / 'confession-message-coding.csv').write_text(csv_text(['id','thread','position','speaker','phase','eligible','title','functions','themes','representation','review_status'], rows), encoding='utf-8')
    (out / 'confession-relationships.csv').write_text(csv_text(['id','source','target','type','rationale','status'], result['relationships']), encoding='utf-8')
    (out / 'confession-role-profiles.csv').write_text(csv_text(['id','label','human_count','human_total','assistant_count','assistant_total','total','total_eligible'], result['stats']['functions']), encoding='utf-8')
    development = result['development_analysis']
    ledger_rows = [{'development': row['id'], 'title': row['title'], 'strand': row['strand'],
                   'action': action['kind'], 'speaker': action['speaker'],
                   'sources': ';'.join(action['sources']), 'rationale': action['rationale']}
                  for row in development['ledger']['developments'] for action in row['actions']]
    (out / 'confession-contribution-ledger.csv').write_text(csv_text(
        ['development','title','strand','action','speaker','sources','rationale'], ledger_rows), encoding='utf-8')
    question_rows = [{'message': row['message'], 'type': kind, 'feature': feature,
                     'present': int(feature in row['features']), 'evidence': row['evidence'].get(feature, '')}
                    for kind, record_key, dimension_key in [('question','records','dimensions'),
                                                           ('engagement','engagement_records','engagement_dimensions')]
                    for row in development['questions'][record_key]
                    for feature in [d['id'] for d in development['questions'][dimension_key]]]
    (out / 'confession-question-development.csv').write_text(csv_text(
        ['message','type','feature','present','evidence'], question_rows), encoding='utf-8')
    print(f"Confession case: {len(messages)} indexed messages; {result['stats']['eligible_messages']} eligible excerpts; {sum(len(a['sections']) for a in articles)} article sections; semantic={result['semantic']['available']}.")
    return result


if __name__ == '__main__':
    build()
