import {mountArticleMaps} from './edition-move-maps.js';
import {mountMovePath} from './edition-move-path.js';

// Descriptive views over supplied, source-linked move annotations.
function el(tag, className = '', text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}
function button(text, action, className = '') {
  const node = el('button', className, text);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}
function option(value, text) {
  const node = el('option', '', text); node.value = value; return node;
}
export function selectArticleMoves(records, section = '', codeIds = []) {
  return records.filter(row => (!section || row.section === section) && codeIds.every(id => row.code_ids.includes(id)));
}
export function countArticleCodes(records, codebook) {
  return codebook.map(code => {
    const blockIds = records.filter(row => row.code_ids.includes(code.id)).map(row => row.block_id);
    return {code_id: code.id, count: blockIds.length, denominator: records.length, block_ids: blockIds};
  });
}
export function formatCodeSets(sets, labels) {
  return sets.map(ids => ids.length ? `{${ids.map(id => labels.get(id) || id).join(' + ')}}` : '{Uncoded}').join(' → ');
}

export function mountMoves(container, report, callbacks) {
  if (!container || !report) return;
  container.replaceChildren(); container.classList.add('mv-analysis');
  const labels = new Map(report.codebook.map(code => [code.id, code.label]));
  const records = report.article.records;
  let selectedCodes = [], section = '', selectedBlockId = null;
  let maps;
  const overview = el('section');
  overview.append(el('p', 'mv-kicker', 'Whole article · Provisional argumentative-function coding'),
    el('h3', '', 'What each passage does'),
    el('p', 'note', `${report.article.coverage.reviewed_passages} of ${report.article.coverage.body_passages} body passages have a supplied interpretation; ${report.article.coverage.coded_passages} carry a code. Short passages are included. One passage can have several functions, so percentages need not sum to 100%.`));
  const controls = el('div', 'mv-controls');
  const sectionLabel = el('label', '', 'Article section'); sectionLabel.htmlFor = 'mv-section';
  const sectionSelect = el('select'); sectionSelect.id = 'mv-section';
  sectionSelect.append(option('', 'Whole article'));
  for (const name of new Set(records.map(row => row.section))) sectionSelect.append(option(name, name));
  const reset = button('Show all functions', () => {selectedCodes = []; selectedBlockId = null; renderArticle();});
  controls.append(sectionLabel, sectionSelect, reset);
  const visualMaps = el('div', 'mv-visual-maps');
  const countDetails = el('details', 'mv-count-details');
  countDetails.append(el('summary', '', 'Counts for each function'));
  const counts = el('div', 'mv-code-counts');
  counts.setAttribute('role', 'group'); counts.setAttribute('aria-label', 'Argumentative functions; choose one to inspect passages');
  const codeDescription = el('p', 'note');
  const pairDetails = el('details', 'mv-pairs');
  pairDetails.append(el('summary', '', 'Which functions occur together?'), el('p', 'note', 'Counts refer to passages carrying both codes. Co-occurrence does not establish an inferential or causal relationship. Select a pair to inspect the passages.'));
  const pairList = el('div', 'mv-pair-list'); pairDetails.append(pairList);
  const evidenceDetails = el('details', 'mv-evidence'); evidenceDetails.open = true;
  const evidenceSummary = el('summary', '', 'Inspect passage interpretations');
  const status = el('p', 'note'); status.setAttribute('role', 'status');
  const evidenceList = el('div', 'mv-evidence-list'); evidenceList.tabIndex = 0;
  evidenceList.setAttribute('role', 'region'); evidenceList.setAttribute('aria-label', 'Filtered passage interpretations');
  evidenceDetails.append(evidenceSummary, status, evidenceList);
  countDetails.append(counts);
  overview.append(controls, visualMaps, countDetails, codeDescription, pairDetails, evidenceDetails);
  container.append(overview);

  function renderArticle() {
    const scoped = selectArticleMoves(records, section);
    const filtered = selectArticleMoves(records, section, selectedCodes);
    const shown = selectedBlockId ? filtered.filter(row => row.block_id === selectedBlockId) : filtered;
    sectionSelect.value = section;
    maps?.update({section, selectedCodes, selectedBlockId});
    const counted = countArticleCodes(scoped, report.codebook);
    counts.replaceChildren();
    for (const row of counted) {
      const pct = row.denominator ? 100 * row.count / row.denominator : 0;
      const choice = button('', () => {selectedBlockId = null; selectedCodes = selectedCodes.length === 1 && selectedCodes[0] === row.code_id ? [] : [row.code_id]; renderArticle();}, 'mv-code');
      choice.setAttribute('aria-pressed', String(selectedCodes.length === 1 && selectedCodes[0] === row.code_id));
      choice.append(el('span', '', labels.get(row.code_id)), el('strong', '', `${row.count} / ${row.denominator} · ${pct.toFixed(1)}%`));
      const bar = el('span', 'mv-bar'); bar.style.setProperty('--mv-width', `${pct}%`); bar.setAttribute('aria-hidden', 'true'); choice.append(bar);
      counts.append(choice);
    }
    codeDescription.textContent = selectedCodes.length ? selectedCodes.map(id => {
      const code = report.codebook.find(item => item.id === id); return `${code.label}: ${code.definition}`;
    }).join(' ') : 'Choose a function or a combination to read its rationale and exact supporting text. These classifications await researcher review.';
    pairList.replaceChildren();
    const pairs = [];
    for (let i = 0; i < report.codebook.length; i++) for (let j = i + 1; j < report.codebook.length; j++) {
      const ids = [report.codebook[i].id, report.codebook[j].id];
      const count = selectArticleMoves(scoped, '', ids).length;
      if (count) pairs.push({ids, count});
    }
    pairs.sort((a, b) => b.count - a.count || a.ids.join().localeCompare(b.ids.join()));
    for (const pair of pairs) {
      const choice = button(`${pair.ids.map(id => labels.get(id)).join(' + ')} · ${pair.count} / ${scoped.length}`, () => {selectedBlockId = null; selectedCodes = pair.ids; renderArticle();});
      choice.setAttribute('aria-pressed', String(pair.ids.length === selectedCodes.length && pair.ids.every(id => selectedCodes.includes(id))));
      pairList.append(choice);
    }
    if (!pairs.length) pairList.append(el('p', 'note', 'No paired codes in this selection.'));
    status.textContent = `${selectedBlockId ? selectedBlockId + ' selected · ' : ''}${shown.length} of ${scoped.length} passages${section ? ` in ${section}` : ' across the article'}${selectedCodes.length ? ` · ${selectedCodes.map(id => labels.get(id)).join(' + ')}` : ''}.`;
    evidenceList.replaceChildren();
    for (const row of shown) {
      const item = el('article', 'mv-reading');
      item.append(button(`${row.block_id} · Read the complete passage`, () => callbacks.openParagraph(row.block_id), 'mv-source'),
        el('p', 'mv-tags', row.code_ids.length ? row.code_ids.map(id => labels.get(id)).join(' · ') : 'No function assigned'),
        el('blockquote', '', row.quote), el('p', '', row.rationale), el('p', 'note', 'Assistant-proposed interpretation · ' + row.section));
      evidenceList.append(item);
    }
    if (!shown.length) evidenceList.append(el('p', '', 'No passages carry this combination in the current coding.'));
    evidenceList.scrollTop = 0;
  }
  function choosePassage(id) {
    selectedBlockId = id; selectedCodes = [];
    if (section && !records.some(row => row.block_id === id && row.section === section)) section = '';
    renderArticle(); evidenceDetails.open = true;
    evidenceDetails.scrollIntoView({block: 'nearest', behavior: 'auto'});
  }
  maps = mountArticleMaps(visualMaps, report, {
    onCodes(ids) { selectedCodes = ids; selectedBlockId = null; renderArticle(); },
    onSection(name) { section = name; selectedBlockId = null; renderArticle(); },
    onPassage: choosePassage,
  });
  sectionSelect.addEventListener('change', () => {section = sectionSelect.value; selectedBlockId = null; renderArticle();});
  renderArticle();

  const dialogue = report.dialogue, dc = dialogue.coverage;
  const exchange = el('section', 'mv-exchange');
  exchange.append(el('p', 'mv-kicker', 'Original exchange · E02 / Episode 2'), el('h3', '', 'An acknowledgment does not finish the repair'),
    el('p', '', 'The comparison changes, an objection is acknowledged, and a qualification returns. Follow the preserved excerpts alongside the proposed coding.'),
    el('p', 'note', `${dc.excerpts} selected excerpts from ${dc.messages} messages · ${dc.recorded_moves} recorded moves · ${dc.hypothetical_moves} hypothetical-content records. Message order is preserved; unshown material remains marked. This is a partial record.`));
  const distribution = el('details'); distribution.append(el('summary', '', 'Functions in the recorded moves'));
  const distributionList = el('ul', 'mv-dialogue-counts');
  for (const row of dialogue.code_counts) distributionList.append(el('li', '', `${labels.get(row.code_id)}: ${row.count} / ${row.denominator} recorded moves`));
  distribution.append(distributionList, el('p', 'note', 'Multiple codes can apply. Hypothetical content is excluded from these counts and from the ordered recorded-move patterns.'));
  exchange.append(distribution);
  const columns = el('div', 'mv-dialogue-columns'), timeline = el('ol', 'mv-timeline'), detail = el('section', 'mv-move-detail');
  timeline.setAttribute('aria-label', 'Selected excerpts in recorded order'); detail.setAttribute('aria-label', 'Selected original exchange and interpretation');
  const moveById = new Map(dialogue.moves.map(move => [move.id, move]));
  const timelineButtons = new Map();
  const patternButtons = new Map();
  let pathView, highlightedMoveIds = [], highlightedTransitions = [], patternLabel = '';
  const pathHost = el('div', 'mv-path-host');
  exchange.append(pathHost);
  let selectedMove = dialogue.moves.find(move => move.excerpt_id === 'M60-E1')?.id || dialogue.moves[0]?.id;
  function showMove(id) {
    selectedMove = id;
    pathView?.update({selectedMove, highlightedMoveIds, highlightedTransitions, patternLabel});
    for (const [moveId, choice] of timelineButtons) choice.setAttribute('aria-pressed', String(moveId === id));
    const move = moveById.get(id); detail.replaceChildren(); if (!move) return;
    const actor = move.actor === 'human' ? 'YIN Renlong' : 'AI assistant';
    detail.append(el('p', 'mv-kicker', `${move.excerpt_id} · ${actor}`), el('h4', '', move.code_ids.map(code => labels.get(code)).join(' · ') || 'No code assigned'));
    if (move.basis === 'hypothetical_content') detail.append(el('p', 'mv-hypothetical', 'Hypothetical content: this describes a possible action, not an observed completed action.'));
    detail.append(el('blockquote', '', move.display_text || move.text));
    if (move.display_text && move.display_text !== move.text) {
      const original = el('details'); original.append(el('summary', '', 'Read the exact original wording'), el('blockquote', '', move.text)); detail.append(original);
    }
    detail.append(el('h4', '', 'Proposed interpretation'), el('p', '', move.rationale), el('p', 'note', 'Assistant-proposed coding · Source offsets and original wording are preserved in the downloadable record.'));
    if (move.paragraph_ids?.length) {
      const links = el('div', 'mv-source-links');
      for (const id of move.paragraph_ids) links.append(button(`Article ${id}`, () => { choosePassage(id); callbacks.openParagraph(id); }));
      detail.append(links);
    }
  }
  for (const move of dialogue.moves) {
    const li = el('li', move.basis === 'hypothetical_content' ? 'is-hypothetical' : '');
    if (move.gap_before) li.append(el('p', 'mv-gap', 'Unshown text before this excerpt'));
    const choice = button('', () => showMove(move.id), 'mv-move-choice');
    choice.append(el('span', 'mv-message', `${move.excerpt_id} · ${move.actor === 'human' ? 'Human' : 'AI'}`),
      el('span', '', move.code_ids.map(id => labels.get(id)).join(' + ') || 'Uncoded'));
    timelineButtons.set(move.id, choice); li.append(choice); timeline.append(li);
  }
  columns.append(timeline, detail); exchange.append(columns);
  pathView = mountMovePath(pathHost, dialogue, report.codebook, {onMove: showMove});
  const patterns = el('details', 'mv-patterns'); patterns.open = true;
  patterns.append(el('summary', '', 'Ordered patterns in the selected moves'),
    el('p', 'note', 'Length counts recorded moves, not words. A brace groups codes on one move without ordering those codes. Arrows follow consecutive entries in the selected recorded-move list; gaps can contain other actions. Occurrence counts and episode counts are separate.'));
  const patternControls = el('div', 'mv-controls');
  const lengthLabel = el('label', '', 'Pattern length'); lengthLabel.htmlFor = 'mv-pattern-length';
  const lengthSelect = el('select'); lengthSelect.id = 'mv-pattern-length';
  lengthSelect.append(option('', 'Two and three recorded moves'), option('2', 'Two recorded moves'), option('3', 'Three recorded moves'));
  const patternStatus = el('p', 'note'); patternStatus.setAttribute('role', 'status');
  function selectPattern(pattern, occurrenceIndex = null) {
    const occurrences = occurrenceIndex === null ? pattern.occurrences : [pattern.occurrences[occurrenceIndex]];
    highlightedMoveIds = [...new Set(occurrences.flatMap(item => item.move_ids))];
    highlightedTransitions = occurrences.flatMap(item => item.move_ids.slice(1).map((id, i) => [item.move_ids[i], id]));
    patternLabel = `${occurrences.length} selected occurrence${occurrences.length === 1 ? '' : 's'} · ${pattern.length} moves per occurrence`;
    for (const [id, btn] of patternButtons) btn.setAttribute('aria-pressed', String(id === pattern.id));
    patternStatus.textContent = `${patternLabel}. ${occurrences.some(item => item.gapped) ? 'Source gaps occur within the selection.' : 'No source gaps within these selected excerpts.'} Read each highlighted move on the path.`;
    showMove(occurrences[0]?.move_ids[0]);
    pathHost.scrollIntoView({block: 'nearest', behavior: 'auto'});
  }
  const clearPattern = button('Clear highlighted pattern', () => {
    highlightedMoveIds = []; highlightedTransitions = []; patternLabel = ''; patternStatus.textContent = 'No pattern selected.';
    for (const btn of patternButtons.values()) btn.setAttribute('aria-pressed', 'false');
    pathView.update({selectedMove, highlightedMoveIds, highlightedTransitions, patternLabel});
  });
  patternControls.append(lengthLabel, lengthSelect, clearPattern);
  patterns.append(patternControls, patternStatus);
  const patternTable = el('table');
  const head = el('thead'), headerRow = el('tr');
  for (const text of ['Selected sequence', 'Length', 'Occurrences', 'Episodes']) {const th = el('th', '', text); th.scope = 'col'; headerRow.append(th);}
  head.append(headerRow); const body = el('tbody');
  for (const pattern of dialogue.patterns) {
    const row = el('tr'), first = el('td'); row.dataset.patternLength = pattern.length;
    const matches = pattern.occurrences || [];
    const select = button(formatCodeSets(pattern.code_sets, labels), () => selectPattern(pattern), 'mv-select-pattern');
    select.setAttribute('aria-pressed', 'false'); patternButtons.set(pattern.id, select); first.append(select);
    const links = el('div', 'mv-pattern-links');
    matches.forEach((occurrence, index) => {
      links.append(button(`Occurrence ${index + 1}: ${occurrence.move_ids.map(id => moveById.get(id)?.excerpt_id || id).join(' → ')}`, () => selectPattern(pattern, index)));
      if (occurrence.gapped) links.append(el('span', 'note', 'Gaps in source'));
    });
    first.append(links); row.append(first, el('td', '', pattern.length), el('td', '', pattern.count), el('td', '', pattern.episode_count)); body.append(row);
  }
  lengthSelect.addEventListener('change', () => {
    for (const row of body.children) row.hidden = Boolean(lengthSelect.value && row.dataset.patternLength !== lengthSelect.value);
  });
  patternTable.append(head, body); const scroll = el('div', 'mv-table-scroll'); scroll.tabIndex = 0; scroll.append(patternTable); patterns.append(scroll); exchange.append(patterns);
  container.append(exchange);
  showMove(selectedMove);
  const method = el('details', 'mv-method'); method.append(el('summary', '', 'Calculations, exports and code definitions'));
  method.append(el('p', '', 'The calculations begin with explicit passage annotations and preserved dialogue excerpts. Python builds the exported results; the browser recomputes section selections from the same records.'));
  const formulas = el('dl', 'mv-formulas');
  for (const [name, explanation] of [
    [`Binary matrix B: ${records.length} passages × ${report.codebook.length} functions`, 'B[p,c] = 1 when a passage has the function, and 0 otherwise. Zero means that the code was not assigned.'],
    ['Co-occurrence C = BᵀB', 'C[a,b] counts passages carrying both functions. The diagonal gives the individual function counts n[a].'],
    ['Jaccard J[a,b] = C[a,b] / (n[a] + n[b] − C[a,b])', 'Overlap is normalised by the number of passages carrying either function. An empty union has no defined score. This is not a correction for chance or a measure of causal connection.'],
    ['Section proportion = matching passages / all body passages in that section', 'For a selected pair, a matching passage must carry both codes; unequal section lengths retain their own denominators.'],
    ['Sequence windows: length 2 or 3', 'Enumerate consecutive entries in the selected recorded-move list within each episode, group identical ordered code sets, and count occurrences and distinct episodes. Hypothetical content is excluded; source gaps remain recorded.'],
  ]) formulas.append(el('dt', '', name), el('dd', '', explanation));
  method.append(formulas);
  const exports = el('p', 'mv-downloads');
  for (const [label, href] of [['Computed matrices and patterns (JSON)', 'data/move-analysis.json'], ['Binary passage matrix (CSV)', 'data/article-function-matrix.csv'], ['Co-occurrence and Jaccard (CSV)', 'data/function-cooccurrences.csv'], ['Passage coding and rationales (CSV)', 'data/article-moves.csv'], ['Recorded dialogue (CSV)', 'data/dialogue-moves.csv']]) {
    const link = el('a', '', label); link.href = href; exports.append(link);
  }
  method.append(exports);
  method.append(el('p', '', 'The linked overview, pattern inspection and source reading adapt StuGPTViz (§§4.2, 5.3 and 5.4). The binary article map, Jaccard heatmap and section normalisation are this project’s extensions, as is coding both dialogue participants. The single-episode path does not reproduce a cohort-level interaction tree. Article order and recorded dialogue order remain separate. Counts organise evidence for close reading; they do not measure understanding.'));
  const citation = el('a', '', 'Read StuGPTViz'); citation.href = 'https://doi.org/10.1109/TVCG.2024.3456363'; citation.target = '_blank'; citation.rel = 'noopener'; method.append(citation);
  for (const code of report.codebook) method.append(el('h4', '', code.label), el('p', '', code.definition), el('p', 'note', `Include: ${code.inclusion} Exclude: ${code.exclusion}`));
  container.append(method);
}
