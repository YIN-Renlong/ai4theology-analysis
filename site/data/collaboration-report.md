# Collaboration analysis

Generated reproducibly by `scripts/analyze_collaboration.py` (0.4.0).

This is a descriptive analysis of selected assistant-proposed annotations in one published article. It is not a measurement of learning or a complete conversation history.

## Verified counts

| Unit | Count |
| --- | ---: |
| body blocks | 118 |
| annotated body blocks | 21 |
| nodes | 25 |
| relations | 21 |
| relation types | 14 |
| episodes | 6 |
| patterns | 5 |
| unresolved anchors | 0 |

## Candidate patterns

Counts refer to the supplied episode annotations. Episodes may receive multiple pattern codes.

| Pattern | Episodes | Count |
| --- | --- | ---: |
| Examining a distinction | E01, E02, E03, E04, E05 | 5 |
| Repairing the question | E02 | 1 |
| Qualifying through scholarship | E03, E06 | 2 |
| Returning to preserved work | E04 | 1 |
| Testing through application | E05 | 1 |

## Proposed changes in expressed reasoning

### E01 · Understanding and origination come apart

Evidence basis: retrospective_account; sequence: reported_order.

Conclusion: **unresolved**. Justification: **elaborated**.

The account adds distinctions to the question of what counts as the writer's own thinking, but expressly says the human–AI comparison remains unanswered. This records conceptual elaboration, not an established change in learning.

Evidence: P027, P032.

Limit: The published paragraph reports acceptance and a remaining question. It does not supply an independent before-and-after test of understanding.

### E02 · An acknowledgment does not finish the repair

Evidence basis: retrospective_account; sequence: reported_order.

Conclusion: **unresolved**. Justification: **repaired**.

The repair concerns the comparison and its assumptions, not a settled verdict on permission. The published account explicitly moves from asking where a boundary is drawn to questioning whether feedback and idea generation can be separated in that way. Acknowledgment is followed by recurrence, so the repair cannot be counted as a single uncomplicated success.

Evidence: P004, P036, P037, P038, P042, P120.

Limit: The pattern coding follows the published account. Selected original excerpts M58–M62 are now aligned separately in the reader; they preserve acknowledgment and the recurring qualification within M60, followed by the renewed question in M61. Agreement by the model does not establish that a criticism is correct or that learning occurred.

### E03 · Hardwig qualifies the demand for self-sufficiency

Evidence basis: later_literature; sequence: analytical_grouping.

Conclusion: **not_established**. Justification: **qualified**.

The article explicitly states that the later reading qualifies an emerging emphasis on explaining and defending everything. It does not record a completed before-and-after demonstration of the writer's theological competence or a definite change in the overarching conclusion.

Evidence: P032, P050.

Limit: This is the author's later interpretation of scholarship, not a recorded exchange with Hardwig or an observation of a student learning.

### E04 · The writer becomes a reader of preserved work

Evidence basis: retrospective_account; sequence: analytical_grouping.

Conclusion: **not_established**. Justification: **elaborated**.

The later formulation distinguishes the evidence required for learning from the evidence required for contribution. The source asks what can be explained at different times; it does not supply the paired performance evidence needed to establish an individual learning gain.

Evidence: P056, P065, P126.

Limit: This grouping links passages published in different sections. Their ordering on the page is not evidence that every associated thought occurred in that order.

### E05 · A theological inference is tested in a hypothetical case

Evidence basis: hypothetical_example; sequence: hypothetical.

Conclusion: **not_established**. Justification: **not_established**.

These are contrasting possible applications, explicitly presented as proposed tests rather than observations from a completed study. No learner is recorded moving from the mistaken inference to the alternative.

Evidence: P040, P108.

Limit: The hypothetical branches provide a possible assessment task. They must not enter statistics as observed learner errors, corrections, or learning transitions.

### E06 · ICAP qualifies what conversation alone can show

Evidence basis: later_literature; sequence: analytical_grouping.

Conclusion: **not_established**. Justification: **qualified**.

The paragraph explicitly reports a qualification of what can be inferred from conversational format. No earlier coded passage establishes that the writer had asserted that all chatbot dialogue proves learning, so an earlier claim is left unassigned.

Evidence: P056, P063, P065.

Limit: The source actor denotes scholarly criteria reported by the author; it does not represent a participant in the original chat. The framework is not an independent measurement of this writer's learning.

## Graph queries

45 reachable ordered node pairs. Breadth-first search; one shortest directed path for each reachable ordered node pair; ties resolved by relationship ID.

These paths follow annotated relationships. Their heterogeneous labels are not automatically transitive, chronological or causal.

## Explicit structural queries

These rules search the supplied interpreted graph; they do not independently classify the article.

### An objection returns after acknowledgment

Four distinct retrospective nodes: an author questions a claim's relevance; an assistant acknowledges that challenge; an author returns to it; an explicit follows-acknowledgment edge connects that return to the acknowledgment.

Matches: 1. The match depends on the article's reported sequence and the proposed coding. The rule does not itself establish sustained correction or learning; the separately aligned original excerpts must be inspected alongside it.

- Nodes A04, A05, A06, A25; relations R03, R04, R20, R21.

### Later scholarship qualifies a claim

A qualifies edge begins at a node whose evidence basis is later_literature.

Matches: 2. This detects a coded qualification. It does not establish when the original conversation occurred or that the writer's understanding improved.

- Nodes A11, A12; relations R09.
- Nodes A13, A14; relations R10.

### An alternative addresses a misapplication

An offers_alternative_to edge targets the source of an illustrates_misapplication edge; all three nodes must differ.

Matches: 1. The current match belongs to a hypothetical example. It is an argument configuration, not an observed learner outcome.

- Nodes A16, A23, A24; relations R18, R19.

## Lexical retrieval

Paragraph retrieval using logarithmic term frequency, smoothed inverse document frequency and cosine similarity.

Earlier and later mean positions in the published article. Lexical similarity identifies candidate passages to inspect; it does not establish a return in the conversation, semantic agreement, or learning.

| Earlier article block | Later article block | Cosine | Shared terms |
| --- | --- | ---: | --- |
| P004 | P128 | 0.282499 | rejecting, accepting, friend, justify, develop, suggestion, comparison, intellectual |
| P022 | P054 | 0.215716 | guidance, application, permits, stated, process, assess, graduate, reasoning |
| P044 | P128 | 0.189122 | suggestion, friend, develop, relevant, intellectual, policy, work |
| P004 | P044 | 0.185776 | suggestion, friend, exactly, develop, first, intellectual, work, argument |
| P082 | P116 | 0.175749 | assumptions, support, explicit, assessment, capacity, need, judgment, make |
| P023 | P042 | 0.17135 | activities, changed, objection, way, asked, idea, wording, difficulty |
| P037 | P119 | 0.168572 | correct, reply, complete, proposal, comparison, feedback, answer, part |
| P027 | P089 | 0.16801 | sentence, revised, idea, reasoning, first, every, contribution |
| P072 | P075 | 0.167882 | kestin, structured, teaching, results, colleagues, higher, students, original |
| P007 | P012 | 0.165441 | wanted, produces, generate, precise, leave, open, uses, become |
| P026 | P054 | 0.156924 | candidate's, document, supplies, reasoning, application, admissions, assessed, process |
| P005 | P116 | 0.153968 | previous, assumptions, disclosure, interaction, work, assessment, inquiry, question |

## Concepts in context

Selected passages are interpreted in context through an assistant-proposed codebook. Each record identifies the subject and the argumentative role of an exact source passage. Python validates the quotations and aggregates the proposed classifications; it does not infer these meanings from keyword occurrences.

This is selected close-reading coverage of one article, not exhaustive semantic classification. A paragraph may receive more than one concept code. An unclassified cell means no passage was selected for that code, not that the concept is absent. Reported experience, conceptual arguments and hypothetical contrasts support different claims. All interpretations await researcher review and no count measures learning or authorship share.

34 contextual readings across 31 of 118 body blocks.

| Concept | Selected passages |
| --- | ---: |
| The learner’s understanding | 6 |
| The model’s capacities | 5 |
| Authorship and contribution | 7 |
| Evidence and assessment | 6 |
| Reliance and responsibility | 4 |
| Returning and learning | 6 |

## Whole-article argumentative moves

118 of 118 body passages reviewed in this assistant-proposed coding; 115 carry at least one code. Multiple codes can apply to a passage.

| Code | Passages | Denominator |
| --- | ---: | ---: |
| Formulating a question | 27 | 118 |
| Making a distinction | 52 | 118 |
| Raising an objection | 21 | 118 |
| Qualifying a claim | 79 | 118 |
| Interpreting a source | 54 | 118 |
| Reformulating the inquiry | 13 | 118 |
| Examining an application | 31 | 118 |
| Examining method and evidence | 46 | 118 |
| Acknowledging a point or mismatch | 5 | 118 |

### Binary matrix and normalised co-occurrence

Our article-level extension represents supplied coding as a binary passage-by-code matrix B. Rows follow published body-passage order and columns follow code_order; 1 means an assigned code and 0 means unassigned. Column sums are code frequencies, and B^T B contains same-passage code co-occurrences. A zero does not independently establish absence of the rhetorical function.

Our extension reports Jaccard overlap: the number of passages coded with both functions divided by the number coded with either function (nA + nB - intersection). An empty union gives null, not zero similarity. This normalises observed overlap by the union of assignments; it does not correct for chance, establish temporal order or measure semantic similarity. These article-level calculations are not StuGPTViz's information-gain metric.

Our extension divides each section's code count by all body passages in that section, including passages assigned no code. This makes sections of different lengths comparable descriptively. Codes may co-occur, so their proportions need not sum to one. Section order is publication order, not a measured learning trajectory.

| Function pair | Both | Either (union) | Jaccard |
| --- | ---: | ---: | ---: |
| Qualifying a claim + Interpreting a source | 42 | 91 | 0.4615 |
| Qualifying a claim + Examining method and evidence | 31 | 94 | 0.3298 |
| Making a distinction + Qualifying a claim | 30 | 101 | 0.2970 |
| Making a distinction + Interpreting a source | 22 | 84 | 0.2619 |
| Qualifying a claim + Examining an application | 17 | 93 | 0.1828 |
| Interpreting a source + Examining method and evidence | 16 | 84 | 0.1905 |
| Formulating a question + Qualifying a claim | 14 | 92 | 0.1522 |
| Interpreting a source + Examining an application | 13 | 72 | 0.1806 |
| Making a distinction + Examining method and evidence | 11 | 87 | 0.1264 |
| Formulating a question + Making a distinction | 11 | 68 | 0.1618 |
| Examining an application + Examining method and evidence | 10 | 67 | 0.1493 |
| Making a distinction + Examining an application | 10 | 73 | 0.1370 |
| Making a distinction + Raising an objection | 9 | 64 | 0.1406 |
| Raising an objection + Qualifying a claim | 9 | 91 | 0.0989 |
| Formulating a question + Examining method and evidence | 9 | 64 | 0.1406 |
| Making a distinction + Reformulating the inquiry | 7 | 58 | 0.1207 |
| Raising an objection + Examining method and evidence | 7 | 60 | 0.1167 |
| Qualifying a claim + Reformulating the inquiry | 6 | 86 | 0.0698 |
| Formulating a question + Examining an application | 6 | 52 | 0.1154 |
| Formulating a question + Interpreting a source | 6 | 75 | 0.0800 |
| Raising an objection + Interpreting a source | 5 | 70 | 0.0714 |
| Raising an objection + Acknowledging a point or mismatch | 4 | 22 | 0.1818 |
| Formulating a question + Raising an objection | 4 | 44 | 0.0909 |
| Interpreting a source + Reformulating the inquiry | 4 | 63 | 0.0635 |
| Raising an objection + Examining an application | 3 | 49 | 0.0612 |
| Formulating a question + Reformulating the inquiry | 3 | 37 | 0.0811 |
| Reformulating the inquiry + Examining method and evidence | 3 | 56 | 0.0536 |
| Making a distinction + Acknowledging a point or mismatch | 2 | 55 | 0.0364 |
| Raising an objection + Reformulating the inquiry | 2 | 32 | 0.0625 |
| Examining an application + Acknowledging a point or mismatch | 1 | 35 | 0.0286 |
| Qualifying a claim + Acknowledging a point or mismatch | 1 | 83 | 0.0120 |
| Formulating a question + Acknowledging a point or mismatch | 1 | 31 | 0.0323 |
| Reformulating the inquiry + Acknowledging a point or mismatch | 1 | 17 | 0.0588 |
| Examining method and evidence + Acknowledging a point or mismatch | 0 | 51 | 0.0000 |
| Reformulating the inquiry + Examining an application | 0 | 44 | 0.0000 |
| Interpreting a source + Acknowledging a point or mismatch | 0 | 59 | 0.0000 |

## Selected original-exchange moves

10 selected excerpts; 9 recorded moves and 1 hypothetical-content records. The selection is incomplete.

Patterns describe consecutive entries in the selected recorded-move list, not necessarily adjacent actions in the full conversation. Omitted text and hypothetical content remain marked. No learning score or transition probability is inferred.

Method: adapted from StuGPTViz (Chen et al., DOI: 10.1109/TVCG.2024.3456363), especially sections 4.2 and 5.3. Article-function coding and coding both dialogue participants are this project's adaptations. Response information-gain and task-grade metrics are not implemented.

## Input SHA-256

- `analysis`: `064de58bc78dde32e375287dc0c5a0b1f825f4053bf6615996a45ed4339f25b1`
- `codebook`: `ac2343437498e2460f96c8fd8340820a975c69ba17a23dfff7138d5687144e53`
- `episodes`: `567f0fa51bb242c575cba456a5fb836088c39200bfa9f19e323a4578614c567e`
- `contextual`: `afe1278bab60b8992040ca472beb8813a401b2b48d4c2e71594ce885f4144164`
- `move_codebook`: `8dc1fa740d301d381266608c4fa2ef3fb8fd97d01536eaf5a661eeac109774c9`
- `article_moves`: `f0374fc4c7b8a276b105277b29f24a464c2038a068b5ed010b897f41fc3b2bdf`
- `dialogue_moves`: `1b3d712ad4e122c70c839db23c5d15d98334fa5a91bcb9b7c0e865840ee3be15`
- `inquiry`: `e4ab9c21a36924377e58fd292574c21149ac697bd6fccbf42daed1a75e562abd`
