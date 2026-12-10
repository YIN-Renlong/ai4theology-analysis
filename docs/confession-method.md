# AI and confession: a documented inquiry

This case follows three preserved conversations into two articles: *The Confessional Affordance Without a Confessional Covenant* and *Can a Penitent Trust an AI?* The public edition contains selected excerpts and article passages, rather than the full private records. It is an exploratory, single-researcher case in theological human–AI collaboration.

## Corpus and order

The archive has 128 messages: F3 has 38, F1 has 62, and F2 has 28. There are 64 recorded human–assistant pairs. These are message counts, not a count of independent learning events. Within each thread, position follows the export. The three display lanes are a grouping, not a complete clock-time chronology. Cross-thread dependencies are separately annotated. The opening correction in F3-020 is recovered from a duplicate export of the same exchange and does not add another observation.

Every position is indexed. 89 selected substantive excerpts are eligible for calculations (44 human and 45 assistant); routine translation, saved writing templates, full drafts and editorial summaries remain visible as context but do not enter the numerical text corpus. Some substantive reflection on drafting remains eligible. This rule does not imply that composition has no intellectual contribution. It bounds the present analysis of explicit conversational development.

All 43 substantive sections of the current two articles are represented: 28 in A1 and 15 in A2, excluding abstracts, keywords and bibliographies. Each section has a short translated excerpt, source-message links and an alignment rationale. Coverage means that a record exists; it does not mean that every interpretation has been independently approved. The later Italian assembly of A2 is not claimed to be a preserved developmental conversation.

## Text preparation and attribution

`text` is a public display excerpt or an explicitly labelled editorial summary. Human excerpts correct grammar while retaining questions, uncertainty and the direction of the argument. `analysis_text` is the selected authored span used for retrieval; copied assistant quotations, pasted sources and saved templates are excluded. Omission markers identify discontinuous selections. Article passages are labelled English translations of selected Italian text. The original private wording is not delivered through hidden HTML, browser data or downloadable files.

The numerical corpus therefore measures the curated excerpts, not the complete original utterances. Excerpt selection, normalisation and translation can affect similarity. A close-reading judgement must return to the supporting display text and context note; a final research analysis should also check the private source. In particular, the archive records the human's identity-independent intervention observation in F1-041 before the assistant's articulation and formalisation in F1-042/F1-044. Retrospective article narration cannot replace that sequence.

## Coding and descriptive calculations

The 11 interaction functions and 10 theological themes are defined in `data/confession-codebook.json`. Both are multi-label: a message can carry several codes. All coding and typed relationships are AI-assisted, source-checked, provisional interpretations. No independent inter-coder agreement, population estimate or human approval of every annotation is claimed.

- **Role profiles:** count eligible human or assistant messages bearing a function, divided by the eligible count for that role. This permits comparison despite different role totals; percentages across functions need not sum to 100%.
- **Theme × function:** count messages carrying both labels. Normalised cells divide by the eligible messages carrying the theme, so a large theme does not automatically look more concentrated.
- **Co-occurrence:** the intersection of messages bearing two functions. Jaccard divides that intersection by their union; a zero union is undefined.
- **Directional transitions:** use immediately adjacent, eligible messages within one thread. They do not bridge omitted/editorial positions or concatenate threads. Human-to-assistant and assistant-to-human are separate. For a source function, the denominator is the number of eligible adjacent pairs whose source carries that function. Multi-labelled target functions are not mutually exclusive outcomes.
- **Relationship graph:** directed, explicitly annotated relationships such as challenge, qualification, revision and source transfer. Its connections are interpretations with cited endpoints, distinct from automatically retrieved similarities.
- **Theology-to-design map:** selected theological concerns are connected to normative principles, proposed arrangements, and their source exchanges. These are interpretive design arguments, not measured effects or validated security claims.

## Lexical and semantic retrieval

The build computes TF–IDF cosine similarity from eligible `analysis_text` spans. The model, tokenisation, weighting and supported values are exported with the results. A separate locally generated cache uses the pinned `sentence-transformers/all-MiniLM-L6-v2` revision `1110a243fdf4706b3f48f1d95db1a4f5529b4d41`. Model file checksums and input hashes are verified; a stale cache fails the build. No text is sent to an external inference service.

Long inputs are encoded in consecutive 254-content-wordpiece chunks. Attention-mask mean pooling and L2 normalisation are applied per chunk, then a content-token-weighted mean and final L2 normalisation form the 384-dimensional message vector. This is an English general-purpose retrieval model, not a theology-specific model of understanding.

Recurrence matrices and nearest-neighbour networks expose candidate connections under both metrics. The k = 2, 3, 5 controls show how network structure depends on the selected neighbourhood. Two-dimensional PCA is an exploratory projection of centred vectors; its retained variance and neighbour preservation disclose some of the information lost in projection. Distance in that display is not a direct intellectual relationship. Earlier-message recurrence uses thread-local order only.

Similarity can retrieve repetition, paraphrase, disagreement, shared subject matter or a quotation residue. It cannot by itself identify adoption, causal influence, novelty, agreement or learning. Codes and source-grounded relationships provide a separate interpretation, and the website allows those layers to be inspected together.

## Relation to StuGPTViz and theological interpretation

[Chen et al., *StuGPTViz*](https://doi.org/10.1109/TVCG.2024.3456363) supplies the visual-analytics foundation: coded interactions, sequence and pattern exploration, and linked overview/detail inspection. Its source code is not used. The present two-participant codebook, theological themes, cross-thread source dependencies, design map and article-attribution audit are extensions for this case. We do not reproduce its grading, Bloom classifications or information-gain score.

The computational layer makes evidence and patterns inspectable. A theological and pedagogical interpretation must still justify its criteria: e.g. whether a correction demonstrates discernment, whether a design protects agency, whether an article truthfully represents the process, or whether a learner can apply a distinction. Counts are not virtue scores, and fluent AI prose is not evidence of the human's understanding. Conversely, an explicit human objection, later application or source correction can provide situated evidence worth interpreting.

## Reproduction

Run `python3 scripts/build_confession.py` after the curated inputs are present. The public build needs only Python's standard library and the committed embedding cache. It writes the page, complete computed JSON, message-coding CSV, relationship CSV and role-profile CSV. GitHub Pages runs the same build and tests.

To regenerate embeddings, use a separate environment with NumPy, ONNX Runtime 1.23.2 and tokenizers 0.22.1, then run:

```sh
python scripts/embed_confession.py --model-dir /path/to/model-cache --download-model
python scripts/build_confession.py
```

The cache records exact installed versions and SHA-256 hashes of each analysis span. Private exports and model binaries are not required for the public build and are not committed to this repository.
