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

- **Coded functions by speaker:** count eligible human or assistant messages bearing a function, divided by the eligible count for that role. Thus 40 question-bearing human excerpts out of 44 eligible human excerpts gives 90.9%. Each function is counted once per message; percentages across functions need not sum to 100%. These are frequencies in selected excerpts, not shares of intellectual contribution. A long AI response can contain more functions than a short human question; that does not make it a larger or more important intellectual contribution.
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

The neighbourhood view now includes documented relationships by default even when their endpoints are not nearest neighbours. Similarity-only, documented-only and overlapping connections remain visually distinct. Turning the overlay off restores the selected k-nearest-neighbour graph. The union does not change embeddings, cosine values, neighbourhood rankings or the weight of either speaker. It prevents a documented transformation from disappearing merely because its language changed. Direction and rationale remain in the source inspector; the force-layout edge itself is an undirected display connection.

## Coding review and concept development

On 10 December 2026, all 89 eligible excerpts were reviewed using content-based criteria applied to both roles. The initial coding omitted some explicit functions, particularly distinctions embedded in human questions and substantive choices of direction in AI responses. Revised messages carry a `coding_audit` reason; the reviewed codebook documents the rules. Wording, analysis spans, embeddings and eligibility were held fixed. This is a further AI-assisted interpretive review, not independent human agreement or validation.

A distinction can be introduced in an interrogative sentence. A relational model can be expressed in prose before mathematical notation is supplied. Consequently, F1-041 carries the human's distinction between identity-dependent intervention and identity-independent moral address, and F1-043 develops the coverage relation in prose before the AI's mathematical formalisation in F1-044. First documented appearance and later naming must be distinguished; neither is established merely by counting the formalisation code.

The underlying data retains six selected development trails connecting 33 event appearances to their source messages and article alignments; the revised main display groups their material into three thematic views. Events identify what each contribution does and the position reached in the inquiry. The same message can occur in more than one trail. Counts and alignments are derived from these declared selections; the trails are not an exhaustive inventory or automatic discovery of tensions. Curves follow displayed event order, not a scalar measure of disagreement, intellectual progress or moral desirability. Cross-thread steps require an explicit dependency. Unresolved practical questions remain unresolved in the display.

## Situated understanding and sustained inquiry

Five source-linked examples distinguish application of an explanation, a further distinction, elaboration of an earlier human observation, transfer of existing engineering knowledge, and correction with no subsequent human application. They support interpretations of what the human demonstrably does within the exchange. They do not assume that every more technical question indicates new learning, or that every AI explanation has been understood. F1-053 draws on prior engineering work; F1-062 supplies a correction but has no recorded later human application.

The earlier interest annotation retains six selected expressions already present in the public record: valuation of the inquiry, perceived increased depth, concern that sustains questioning, a discovery expression, selection of an important formulation, and an intention to develop a separate article. It represents statements and actions, not inferred emotional intensity. Concern or disagreement can accompany sustained engagement; positive sentiment alone is not the measure. No learning, passion, virtue or originality score is calculated. Present retrospective self-reports must be labelled separately from historical observations if added later.

Three methodological sources inform these distinctions: [Chi and Wylie (2014), ICAP](https://csi.asu.edu/wp-content/uploads/2018/01/ChiWylie2014ICAP.pdf), [Soderstrom and Bjork (2015), learning versus performance](https://bjorklab.psych.ucla.edu/wp-content/uploads/sites/13/2016/11/soderstorm_ra_learningvsperformance.pdf), and [Hidi and Renninger (2006), interest development](https://works.swarthmore.edu/fac-education/12/). Their frameworks motivate content-based examination, the distinction between supported performance and durable learning, and attention to expressions of interest over an inquiry. This case does not reproduce a validated measurement instrument or assign an interest-development stage.

## Argument-level contributions and question development

The revised main display uses three thematic strands: protection and personal agency; moral address and institutional design; and trust, confidentiality and theological boundaries. These group the six previously annotated trails without asserting a global chronological order. The earlier role-frequency chart remains available as supporting analysis.

`contribution-ledger.json` declares a bounded selection of argument developments, with an earlier position, a later position, and source-grounded actions by each speaker. The selection includes AI-originated distinctions and AI corrections as well as human observations and objections. For each action, the summary counts distinct developments in which a role performs that action. Several messages or repeated actions within one development add only one count for that role/action. Both roles may contribute to the same development; the denominator is the declared set of developments, not all possible intellectual work or a percentage of authorship. Separating an initial relation from its later naming makes conceptual development inspectable without treating every question as an original idea. Linked article sections are computed by source-ID intersection, not inferred causal ownership.

`question-development.json` covers every one of the 44 eligible human excerpts. Five binary facets identify mechanisms, explicit distinctions, integration of domains, conditions for an adequate answer and testing of a claim. Each positive annotation has a literal supporting span from the public excerpt. Four additional facets describe explicit expressions of engagement. An unmarked facet means that this selected excerpt does not supply the specified explicit evidence; it does not establish that the person lacks the relevant ability, knowledge or feeling. Grammar correction, excerpt selection, and coding judgment remain relevant limitations.

For each thread, the eligible human excerpts are ordered locally and split into three contiguous, non-overlapping groups. A facet's prevalence is the number of excerpts bearing that facet divided by the number in that group. The interface shows raw marks and numerators/denominators. Active filters retain the original bin membership and use only visible records for the displayed denominator. Empty groups are unavailable, not zero. These are descriptive changes within this single conversation corpus, not independent samples, effect sizes, an ordered proficiency scale or a significance test. Comparing threads as if they represented successive levels of learning would confound topic, purpose and chronology.

The opening questions already contain substantive reasoning, and later questions sometimes remain unresolved. No monotonic trajectory is imposed. In particular, F1-017, F1-051 and F1-053 support an interpretation of increasing specification of confidentiality requirements; F1-061/F1-062 retains a source-category correction with no later human application. The question facets describe textual actions, while the learning examples help distinguish new application, prior knowledge and conceptual elaboration.

The involvement display distinguishes expressions of interest, concern, persistence and commitment rather than assigning positive sentiment or inferred felt intensity. A researcher's retrospective account of increased passion is valid autoethnographic material when labelled as that account. It should be compared with the historical messages, not silently converted into numerical ratings at earlier points. Event-level replies and subsequent reformulations support process explanations of how the interaction developed; a general causal effect of AI on motivation or learning would require additional evidence.

Related work includes [Kim et al., CoTrace (2026)](https://arxiv.org/abs/2605.21363), which distinguishes shaping goals and requirements from execution, and [He, Houde and Weisz (2025)](https://arxiv.org/abs/2502.18357), which examines how contribution type, amount and initiative affect credit judgments. This exhibit uses its own declared, reviewed argument ledger. It does not implement CoTrace's automated influence weights or inherit that framework's validation. StuGPTViz remains the linked visual-analytics foundation.

## Relation to StuGPTViz and theological interpretation

[Chen et al., *StuGPTViz*](https://doi.org/10.1109/TVCG.2024.3456363) supplies the visual-analytics foundation: coded interactions, sequence and pattern exploration, and linked overview/detail inspection. Its source code is not used. The present two-participant codebook, theological themes, cross-thread source dependencies, design map and article-attribution audit are extensions for this case. We do not reproduce its grading, Bloom classifications or information-gain score.

The computational layer makes evidence and patterns inspectable. A theological and pedagogical interpretation must still justify its criteria: e.g. whether a correction demonstrates discernment, whether a design protects agency, whether an article truthfully represents the process, or whether a learner can apply a distinction. Counts are not virtue scores, and fluent AI prose is not evidence of the human's understanding. Conversely, an explicit human objection, later application or source correction can provide situated evidence worth interpreting.

## Reproduction

Run `python3 scripts/build_confession.py` after the curated inputs are present. The public build needs only Python's standard library and the committed embedding cache. It writes the page, complete computed JSON, message-coding CSV, relationship CSV, role-profile CSV, argument-contribution ledger CSV and question-development CSV. GitHub Pages runs the same build and tests.

To regenerate embeddings, use a separate environment with NumPy, ONNX Runtime 1.23.2 and tokenizers 0.22.1, then run:

```sh
python scripts/embed_confession.py --model-dir /path/to/model-cache --download-model
python scripts/build_confession.py
```

The cache records exact installed versions and SHA-256 hashes of each analysis span. Private exports and model binaries are not required for the public build and are not committed to this repository.
