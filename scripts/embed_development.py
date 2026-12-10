#!/usr/bin/env python3
"""Locally encode the eligible public excerpts with a pinned sentence model.

Install requirements-development.txt into a separate virtual environment. Model
files are cached outside the repository. The optional download sends only the
public model filenames to Hugging Face; no archive or excerpt is uploaded.

Unlike the model's default truncation, long excerpts are divided into consecutive
254-wordpiece chunks, with CLS/SEP added to each. We attention-mask mean-pool and
L2-normalize each chunk, then take a content-token-count-weighted mean and
L2-normalize the message vector. These are exploratory text similarities, not
measurements of understanding, authorship, agreement, or causal influence.
"""

from __future__ import annotations

import argparse
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import sys
import urllib.request


ROOT = Path(__file__).resolve().parents[1]
MODEL = "sentence-transformers/all-MiniLM-L6-v2"
REVISION = "1110a243fdf4706b3f48f1d95db1a4f5529b4d41"
DIMENSION = 384
MAX_SEQUENCE_LENGTH = 256
CONTENT_CHUNK_LENGTH = MAX_SEQUENCE_LENGTH - 2
MODEL_SHA256S = {
    "onnx/model.onnx": "6fd5d72fe4589f189f8ebc006442dbb529bb7ce38f8082112682524616046452",
    "tokenizer.json": "be50c3628f2bf5bb5e3a7f17b1f74611b2561a3a27eeab05e5aa30f411572037",
    "tokenizer_config.json": "acb92769e8195aabd29b7b2137a9e6d6e25c476a4f15aa4355c233426c61576b",
    "sentence_bert_config.json": "fc1993fde0a95c24ec6c022539d41cf6e2f7c9721e5415d6fb6897472a9cd4b7",
    "1_Pooling/config.json": "4be450dde3b0273bb9787637cfbd28fe04a7ba6ab9d36ac48e92b11e350ffc23",
}


def sha256_bytes(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def read_messages(path: Path) -> list[dict]:
    """The exact displayed strings are the inputs; metadata is never embedded."""
    document = json.loads(path.read_text(encoding="utf-8"))
    messages = [item for item in document["messages"] if item.get("eligible") is True]
    if not messages:
        raise ValueError("No eligible public messages in input.")
    for message in messages:
        if not isinstance(message.get("id"), str) or not message["id"]:
            raise ValueError("Every eligible message requires an ID.")
        if not isinstance(message.get("ordinal"), int):
            raise ValueError(f"{message['id']}: integer ordinal required.")
        if not isinstance(message.get("display_text"), str) or not message["display_text"].strip():
            raise ValueError(f"{message['id']}: nonempty display_text required.")
    messages.sort(key=lambda item: item["ordinal"])
    if len({item["id"] for item in messages}) != len(messages):
        raise ValueError("Duplicate eligible message IDs.")
    if len({item["ordinal"] for item in messages}) != len(messages):
        raise ValueError("Duplicate eligible message ordinals.")
    return messages


def prepare_model(directory: Path, allow_download: bool) -> None:
    """Verify every model file before inference, including cached files."""
    for filename, expected in MODEL_SHA256S.items():
        destination = directory / filename
        if not destination.is_file():
            if not allow_download:
                raise FileNotFoundError(
                    f"Missing model file: {destination}. Pass --download-model once, "
                    "or set --model-dir to a complete verified local model."
                )
            destination.parent.mkdir(parents=True, exist_ok=True)
            temporary = destination.with_suffix(destination.suffix + ".partial")
            url = f"https://huggingface.co/{MODEL}/resolve/{REVISION}/{filename}"
            print(f"Downloading public model file: {filename}", file=sys.stderr)
            try:
                with urllib.request.urlopen(url, timeout=45) as response, temporary.open("wb") as handle:
                    while chunk := response.read(1024 * 1024):
                        handle.write(chunk)
                if sha256_file(temporary) != expected:
                    raise ValueError(f"Downloaded model checksum mismatch: {filename}")
                temporary.replace(destination)
            finally:
                temporary.unlink(missing_ok=True)
        if sha256_file(destination) != expected:
            raise ValueError(f"Model checksum mismatch: {destination}")


def encode_texts(texts: list[str], model_directory: Path, batch_size: int = 8):
    """Return float64 message vectors plus input-token and chunk counts."""
    try:
        import numpy as np
        import onnxruntime as ort
        from tokenizers import Tokenizer
    except ImportError as exc:
        raise RuntimeError(
            "Install requirements-development.txt in a separate virtual environment "
            "before regenerating the optional semantic cache."
        ) from exc

    tokenizer = Tokenizer.from_file(str(model_directory / "tokenizer.json"))
    tokenizer.no_truncation()
    tokenizer.no_padding()
    special = {name: tokenizer.token_to_id(name) for name in ("[CLS]", "[SEP]", "[PAD]")}
    if any(value is None for value in special.values()):
        raise ValueError("Pinned tokenizer is missing required special tokens.")

    options = ort.SessionOptions()
    options.intra_op_num_threads = 1
    options.inter_op_num_threads = 1
    session = ort.InferenceSession(
        str(model_directory / "onnx/model.onnx"),
        sess_options=options,
        providers=["CPUExecutionProvider"],
    )
    chunks = []
    token_counts = []
    chunk_counts = []
    for message_index, text in enumerate(texts):
        ids = tokenizer.encode(text, add_special_tokens=False).ids
        if not ids:
            raise ValueError(f"Input {message_index} has no encodable tokens.")
        token_counts.append(len(ids))
        chunk_counts.append((len(ids) + CONTENT_CHUNK_LENGTH - 1) // CONTENT_CHUNK_LENGTH)
        for offset in range(0, len(ids), CONTENT_CHUNK_LENGTH):
            content = ids[offset : offset + CONTENT_CHUNK_LENGTH]
            chunks.append((message_index, len(content), [special["[CLS]"], *content, special["[SEP]"]]))

    sums = np.zeros((len(texts), DIMENSION), dtype=np.float64)
    for offset in range(0, len(chunks), batch_size):
        batch = chunks[offset : offset + batch_size]
        padded_length = max(len(item[2]) for item in batch)
        input_ids = np.full((len(batch), padded_length), special["[PAD]"], dtype=np.int64)
        attention_mask = np.zeros_like(input_ids)
        for row, (_, _, ids) in enumerate(batch):
            input_ids[row, : len(ids)] = ids
            attention_mask[row, : len(ids)] = 1
        outputs = session.run(
            ["last_hidden_state"],
            {
                "input_ids": input_ids,
                "attention_mask": attention_mask,
                "token_type_ids": np.zeros_like(input_ids),
            },
        )[0]
        if outputs.shape != (len(batch), padded_length, DIMENSION):
            raise ValueError(f"Unexpected model output shape: {outputs.shape}")
        mask = attention_mask[..., None].astype(np.float32)
        pooled = (outputs * mask).sum(axis=1) / mask.sum(axis=1)
        norms = np.linalg.norm(pooled, axis=1, keepdims=True)
        if not np.isfinite(pooled).all() or (norms <= 0).any():
            raise ValueError("Model returned a nonfinite or zero chunk vector.")
        pooled /= norms
        for row, (message_index, content_count, _) in enumerate(batch):
            sums[message_index] += pooled[row].astype(np.float64) * content_count

    sums /= np.asarray(token_counts, dtype=np.float64)[:, None]
    norms = np.linalg.norm(sums, axis=1, keepdims=True)
    if not np.isfinite(sums).all() or (norms <= 0).any():
        raise ValueError("Aggregation returned a nonfinite or zero message vector.")
    return sums / norms, token_counts, chunk_counts


def build_cache(messages: list[dict], model_directory: Path, batch_size: int = 8) -> dict:
    ids = [item["id"] for item in messages]
    texts = [item["display_text"] for item in messages]
    vectors, token_counts, chunk_counts = encode_texts(texts, model_directory, batch_size)
    return {
        "schema_version": 1,
        "model": MODEL,
        "revision": REVISION,
        "model_url": f"https://huggingface.co/{MODEL}/tree/{REVISION}",
        "model_license": "Apache-2.0",
        "dimension": DIMENSION,
        "normalization": "l2",
        "input_field": "display_text",
        "input_scope": "eligible public messages only, sorted by ordinal",
        "input_hash_encoding": "UTF-8 exact display_text bytes",
        "pooling": "attention-mask mean pooling including CLS/SEP; L2-normalize each chunk; content-token-count-weighted mean; L2-normalize message",
        "chunking": {"content_tokens": CONTENT_CHUNK_LENGTH, "overlap_tokens": 0, "truncation": False},
        "model_file_sha256s": MODEL_SHA256S,
        "runtime": {
            "provider": "CPUExecutionProvider",
            "threads": 1,
            "packages": {name: importlib.metadata.version(name) for name in ("numpy", "onnxruntime", "tokenizers")},
        },
        "method_note": "Model-based text resemblance is exploratory. It does not establish understanding, authorship, endorsement, borrowing, or causal influence.",
        "ids": ids,
        "input_sha256s": {key: sha256_bytes(text.encode("utf-8")) for key, text in zip(ids, texts)},
        "token_counts": dict(zip(ids, token_counts)),
        "chunk_counts": dict(zip(ids, chunk_counts)),
        "vectors": [[round(float(value), 9) for value in row] for row in vectors],
    }


def main() -> None:
    cache_base = Path(os.environ.get("XDG_CACHE_HOME", str(Path.home() / ".cache")))
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=ROOT / "data/development-messages.json")
    parser.add_argument("--output", type=Path, default=ROOT / "data/development-embeddings.json")
    parser.add_argument("--model-dir", type=Path, default=cache_base / "ai4theology" / "all-MiniLM-L6-v2" / REVISION)
    parser.add_argument("--download-model", action="store_true", help="Download missing public model files; never uploads inputs.")
    parser.add_argument("--batch-size", type=int, default=8)
    args = parser.parse_args()
    if args.batch_size < 1:
        parser.error("--batch-size must be positive")
    messages = read_messages(args.input)
    prepare_model(args.model_dir, args.download_model)
    result = build_cache(messages, args.model_dir, args.batch_size)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    temporary = args.output.with_suffix(args.output.suffix + ".partial")
    temporary.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temporary.replace(args.output)
    long_inputs = sum(count > 1 for count in result["chunk_counts"].values())
    print(f"Wrote {len(messages)} local {DIMENSION}-dimensional embeddings to {args.output}; {long_inputs} messages used multiple chunks.")


if __name__ == "__main__":
    main()
