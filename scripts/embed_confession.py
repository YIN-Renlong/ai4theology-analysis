#!/usr/bin/env python3
"""Generate a local, pinned embedding cache for the curated analysis spans."""
from __future__ import annotations

import argparse
import hashlib
import importlib.metadata
import json
from pathlib import Path
from embed_development import MODEL, REVISION, DIMENSION, MODEL_SHA256S, prepare_model, encode_texts

ROOT = Path(__file__).resolve().parents[1]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--model-dir', type=Path, required=True)
    parser.add_argument('--download-model', action='store_true')
    args = parser.parse_args()
    source = ROOT / 'data/confession'
    messages = []
    for thread in ('F3','F1','F2'):
        messages.extend(m for m in json.loads((source / f'{thread}.json').read_text()) if m['eligible'])
    if any(not m['analysis_text'].strip() for m in messages):
        raise ValueError('Every eligible message requires a nonempty, curated analysis span.')
    prepare_model(args.model_dir, args.download_model)
    vectors, tokens, chunks = encode_texts([m['analysis_text'] for m in messages], args.model_dir)
    result = {
        'model': MODEL, 'revision': REVISION, 'dimension': DIMENSION,
        'ids': [m['id'] for m in messages], 'vectors': vectors.tolist(),
        'input_sha256s': {m['id']: hashlib.sha256(m['analysis_text'].encode()).hexdigest() for m in messages},
        'token_counts': dict(zip([m['id'] for m in messages], tokens)),
        'chunk_counts': dict(zip([m['id'] for m in messages], chunks)),
        'model_sha256s': MODEL_SHA256S,
        'method': 'Local ONNX inference; 254-content-wordpiece chunks; attention-mask mean pooling; L2 chunk normalization; content-length weighted mean; final L2 normalization. No text is uploaded.',
        'packages': {name: importlib.metadata.version(name) for name in ('numpy','onnxruntime','tokenizers')},
    }
    (source / 'embeddings.json').write_text(json.dumps(result, ensure_ascii=False, separators=(',', ':'), allow_nan=False)+'\n')
    print(f"Embedded {len(messages)} curated spans locally; {DIMENSION} dimensions.")


if __name__ == '__main__':
    main()
