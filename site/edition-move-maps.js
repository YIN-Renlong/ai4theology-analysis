// Linked, descriptive views over supplied passage codes; no inference of learning.
const NS = 'http://www.w3.org/2000/svg';
const shortLabels = {
  question: 'Question', distinction: 'Distinction', objection: 'Objection',
  qualification: 'Qualification', source_interpretation: 'Source interpretation',
  reformulation: 'Reformulation', application: 'Application',
  method_reflection: 'Method & evidence', acknowledgment: 'Acknowledgment',
};
function el(tag, className = '', text) {
  const node = document.createElement(tag); if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text); return node;
}
function svgEl(tag, attrs = {}, text) {
  const node = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  if (text !== undefined) node.textContent = String(text); return node;
}
function button(text, fn, className = '') {
  const node = el('button', className, text); node.type = 'button'; node.addEventListener('click', fn); return node;
}
function title(node, text) { node.append(svgEl('title', {}, text)); }
const pct = value => `${(100 * value).toFixed(1)}%`;
const matches = (row, ids) => ids.every(id => row.code_ids.includes(id));

export function computeCodeMatrix(records, codebook) {
  return records.map(row => codebook.map(code => Number(row.code_ids.includes(code.id))));
}
export function computeCodeOverlap(records, codebook) {
  const matrix = computeCodeMatrix(records, codebook);
  return codebook.map((first, i) => codebook.map((second, j) => {
    const left = matrix.reduce((sum, row) => sum + row[i], 0);
    const right = matrix.reduce((sum, row) => sum + row[j], 0);
    const count = matrix.reduce((sum, row) => sum + row[i] * row[j], 0);
    const union = left + right - count;
    return {code_ids: [first.id, second.id], count, union_count: union,
      marginal_counts: [left, right], jaccard: union ? count / union : null,
      denominator: records.length};
  }));
}
export function computeSectionRates(records, codeIds = []) {
  const sections = new Map();
  for (const row of records) {
    if (!sections.has(row.section)) sections.set(row.section, []);
    sections.get(row.section).push(row);
  }
  return [...sections].map(([section, rows]) => {
    // The unfiltered view describes coverage of any code, not 100% by vacuity.
    const selected = rows.filter(row => codeIds.length ? matches(row, codeIds) : row.code_ids.length > 0);
    return {section, count: selected.length, denominator: rows.length,
      proportion: rows.length ? selected.length / rows.length : 0,
      block_ids: selected.map(row => row.block_id)};
  });
}
export function overlapColour(value) {
  const t = Math.max(0, Math.min(1, Number(value) || 0));
  const from = [247, 248, 252], to = [25, 58, 177];
  return `rgb(${from.map((v, i) => Math.round(v + (to[i] - v) * t)).join(', ')})`;
}

export function mountArticleMaps(container, report, callbacks = {}) {
  if (!container || !report) return {update() {}};
  container.replaceChildren(); container.classList.add('mv-maps');
  const records = report.article.records, codes = report.codebook;
  const labels = new Map(codes.map(code => [code.id, code.label]));
  let state = {section: '', selectedCodes: [], selectedBlockId: null}, mode = 'jaccard';
  let selectedPair = [codes.findIndex(code => code.id === 'qualification'), codes.findIndex(code => code.id === 'source_interpretation')];
  if (selectedPair.some(index => index < 0)) selectedPair = [0, Math.min(1, codes.length - 1)];
  let overlap = [], cellFocus = 0, heatFocus = 0;
  const sections = computeSectionRates(records);
  const mapSection = el('section', 'mv-map-section');
  mapSection.append(el('p', 'mv-kicker', '01 · Passage × function'), el('h4', '', 'The argument, in publication order'),
    el('p', 'note', `Each column is one passage; each row is one function. Filled cells indicate an assigned code. The ${records.length} × ${codes.length} binary matrix includes short and uncoded passages.`));
  const mapScroll = el('div', 'mv-map-scroll');
  mapScroll.setAttribute('role', 'region'); mapScroll.setAttribute('aria-label', 'Passage–function matrix; scroll horizontally on narrow screens');
  const left = 166, top = 45, cellW = 9, cellH = 29, plotW = Math.max(cellW, records.length * cellW), width = left + plotW + 10, height = top + codes.length * cellH + 29;
  const svg = svgEl('svg', {viewBox: `0 0 ${width} ${height}`, class: 'mv-binary-map', role: 'group', 'aria-label': 'Binary passage–function matrix. Use arrow keys to move between cells; Enter reads a passage.'});
  const selectionBand = svgEl('rect', {x: left, y: top, width: cellW, height: cellH * codes.length, class: 'mv-map-column-focus', 'pointer-events': 'none', visibility: 'hidden'});
  const cells = [], rowLabels = [], boundaries = [];
  const mapReadout = el('p', 'mv-map-readout', 'Select a cell to inspect its passage. Arrow keys move across passages and functions.');
  mapReadout.setAttribute('aria-live', 'polite');
  function describeCell(i, j) {
    const row = records[i], code = codes[j], coded = row.code_ids.includes(code.id);
    mapReadout.textContent = `${row.block_id} · ${code.label}: ${coded ? 'assigned' : 'not assigned'} · ${row.section}`;
  }
  function activateCell(i, j) { describeCell(i, j); callbacks.onPassage?.(records[i].block_id); }
  for (let j = 0; j < codes.length; j++) {
    const label = svgEl('text', {x: left - 9, y: top + j * cellH + 18, 'text-anchor': 'end', class: 'mv-map-row-label', tabindex: '0', role: 'button', 'aria-label': `Filter ${codes[j].label}`}, shortLabels[codes[j].id] || codes[j].label);
    label.addEventListener('click', () => callbacks.onCodes?.([codes[j].id]));
    label.addEventListener('keydown', event => {if (event.key === 'Enter' || event.key === ' ') {event.preventDefault(); callbacks.onCodes?.([codes[j].id]);}});
    rowLabels.push(label); svg.append(label);
    for (let i = 0; i < records.length; i++) {
      const row = records[i], code = codes[j], assigned = row.code_ids.includes(code.id);
      const rect = svgEl('rect', {x: left + i * cellW + .45, y: top + j * cellH + 3, width: cellW - .9, height: cellH - 6,
        class: `mv-binary-cell${assigned ? ' is-coded' : ''}`, tabindex: i === 0 && j === 0 ? '0' : '-1', role: 'button',
        'aria-label': `${row.block_id}, ${code.label}, ${assigned ? 'assigned' : 'not assigned'}. Read passage.`});
      title(rect, `${row.block_id} · ${code.label}: ${assigned ? 'assigned' : 'not assigned'}`);
      rect.addEventListener('mouseenter', () => describeCell(i, j));
      rect.addEventListener('focus', () => {cells[cellFocus]?.setAttribute('tabindex', '-1'); cellFocus = j * records.length + i; rect.setAttribute('tabindex', '0'); describeCell(i, j);});
      rect.addEventListener('click', () => activateCell(i, j));
      rect.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {event.preventDefault(); activateCell(i, j); return;}
        const steps = {ArrowLeft: [Math.max(0, i - 1), j], ArrowRight: [Math.min(records.length - 1, i + 1), j], ArrowUp: [i, Math.max(0, j - 1)], ArrowDown: [i, Math.min(codes.length - 1, j + 1)], Home: [0, j], End: [records.length - 1, j]};
        if (steps[event.key]) {event.preventDefault(); const [x, y] = steps[event.key]; cells[y * records.length + x]?.focus();}
      });
      cells.push(rect); svg.append(rect);
    }
  }
  let start = 0;
  sections.forEach((section, index) => {
    const x = left + start * cellW, span = section.denominator * cellW;
    const mark = svgEl('g', {class: 'mv-map-boundary', tabindex: '0', role: 'button', 'aria-label': `Filter section ${index + 1}: ${section.section}`});
    mark.append(svgEl('line', {x1: x, x2: x, y1: top - 6, y2: top + codes.length * cellH, class: 'mv-section-rule'}),
      svgEl('rect', {x: x + 1, y: 7, width: span - 2, height: 23, class: 'mv-section-tab'}),
      svgEl('text', {x: x + span / 2, y: 23, 'text-anchor': 'middle'}, String(index + 1).padStart(2, '0')));
    title(mark, section.section);
    mark.addEventListener('click', () => callbacks.onSection?.(state.section === section.section ? '' : section.section));
    mark.addEventListener('keydown', event => {if (event.key === 'Enter' || event.key === ' ') {event.preventDefault(); callbacks.onSection?.(state.section === section.section ? '' : section.section);}});
    boundaries.push(mark); svg.append(mark); start += section.denominator;
  });
  svg.append(selectionBand, svgEl('text', {x: left, y: height - 5, class: 'mv-axis-label'}, records[0]?.block_id || ''),
    svgEl('text', {x: left + plotW, y: height - 5, 'text-anchor': 'end', class: 'mv-axis-label'}, records.at(-1)?.block_id || ''));
  mapScroll.append(svg);
  const sectionKey = el('details', 'mv-section-key'); sectionKey.append(el('summary', '', 'Sections in publication order'));
  const sectionKeyList = el('ol');
  sections.forEach((section, index) => {const li = el('li'); li.append(button(`${String(index + 1).padStart(2, '0')} · ${section.section}`, () => callbacks.onSection?.(section.section))); sectionKeyList.append(li);});
  sectionKey.append(sectionKeyList);
  const binaryLegend = el('p', 'mv-visual-legend'); binaryLegend.append(el('span', 'mv-swatch is-coded'), document.createTextNode('Assigned (1)'), el('span', 'mv-swatch'), document.createTextNode('Not assigned (0)'));
  mapSection.append(mapScroll, el('p', 'mv-mobile-scroll-hint', 'Scroll the matrix horizontally to inspect later passages.'), binaryLegend, mapReadout, sectionKey); container.append(mapSection);

  const pairSection = el('section', 'mv-map-section');
  pairSection.append(el('p', 'mv-kicker', '02 · Relationships among functions'), el('h4', '', 'Which functions share passages?'));
  const pairControls = el('div', 'mv-overlap-controls'); pairControls.setAttribute('role', 'group'); pairControls.setAttribute('aria-label', 'Co-occurrence display');
  const modeButtons = new Map();
  for (const [id, text] of [['jaccard', 'Jaccard overlap'], ['count', 'Shared passages']]) {
    const control = button(text, () => {mode = id; renderOverlap();}); modeButtons.set(id, control); pairControls.append(control);
  }
  const scope = el('p', 'note'), pairLayout = el('div', 'mv-overlap-layout'), heatScroll = el('div', 'mv-heat-scroll');
  heatScroll.setAttribute('role', 'region'); heatScroll.setAttribute('aria-label', 'Function co-occurrence matrix; columns numbered by function');
  const heatTable = el('table', 'mv-overlap-table');
  const head = el('thead'), header = el('tr'); header.append(el('td', '', 'Function'));
  codes.forEach((code, i) => {const th = el('th', '', i + 1); th.scope = 'col'; th.title = code.label; th.setAttribute('aria-label', code.label); header.append(th);}); head.append(header);
  const body = el('tbody'), heatCells = [];
  codes.forEach((code, i) => {
    const tr = el('tr'), th = el('th', '', `${i + 1} · ${shortLabels[code.id] || code.label}`); th.scope = 'row'; th.title = code.label; tr.append(th);
    codes.forEach((second, j) => {
      const td = el('td'), cell = button('', () => {
        selectedPair = [i, j]; renderPairReadout(); callbacks.onCodes?.(i === j ? [code.id] : [code.id, second.id]);
      }, 'mv-overlap-cell');
      cell.dataset.row = i; cell.dataset.col = j; cell.tabIndex = i === 0 && j === 0 ? 0 : -1;
      cell.addEventListener('mouseenter', () => {selectedPair = [i, j]; renderPairReadout();});
      cell.addEventListener('focus', () => {heatCells[heatFocus].tabIndex = -1; heatFocus = i * codes.length + j; cell.tabIndex = 0; selectedPair = [i, j]; renderPairReadout();});
      cell.addEventListener('keydown', event => {
        const steps = {ArrowLeft: [i, Math.max(0, j - 1)], ArrowRight: [i, Math.min(codes.length - 1, j + 1)], ArrowUp: [Math.max(0, i - 1), j], ArrowDown: [Math.min(codes.length - 1, i + 1), j]};
        if (steps[event.key]) {event.preventDefault(); const [r, c] = steps[event.key]; heatCells[r * codes.length + c]?.focus();}
      });
      td.append(cell); tr.append(td); heatCells.push(cell);
    }); body.append(tr);
  }); heatTable.append(head, body); heatScroll.append(heatTable);
  const pairReadout = el('div', 'mv-pair-readout'); pairReadout.setAttribute('aria-live', 'polite');
  const heatWithHint = el('div', 'mv-heat-with-hint');
  heatWithHint.append(heatScroll, el('p', 'mv-mobile-scroll-hint', 'Scroll the matrix horizontally to see all nine function columns.'));
  pairLayout.append(heatWithHint, pairReadout);
  const gradient = el('div', 'mv-gradient-legend'); gradient.append(el('span', '', '0'), el('i'), el('span', 'mv-gradient-max', '1'));
  const pairExplanation = el('p', 'note', 'Jaccard = passages with both functions ÷ passages with either function. Grey diagonal cells show the count of a single function. Select a cell to filter the passage evidence; co-occurrence does not establish a causal or inferential link.');
  const codeKey = el('ol', 'mv-function-key');
  codes.forEach((code, index) => {const li = el('li'); li.append(button(`${index + 1} · ${code.label}`, () => callbacks.onCodes?.([code.id]))); codeKey.append(li);});
  pairSection.append(pairControls, scope, pairLayout, gradient, codeKey, pairExplanation); container.append(pairSection);

  const ratesSection = el('section', 'mv-map-section');
  ratesSection.append(el('p', 'mv-kicker', '03 · Distribution across sections'), el('h4', '', 'Where does the selected function occur?'));
  const rateDescription = el('p', 'note'), rates = el('div', 'mv-section-rates');
  ratesSection.append(rateDescription, rates); container.append(ratesSection);
  const sourceNote = el('p', 'note mv-map-method-note', 'These linked views adapt StuGPTViz’s movement between patterns and source evidence. The article matrix, Jaccard overlap and section-normalised proportions are extensions for this inquiry; they describe the supplied coding of the published text.');
  container.append(sourceNote);

  function renderPairReadout() {
    const [i, j] = selectedPair, pair = overlap[i]?.[j]; pairReadout.replaceChildren(); if (!pair) return;
    const ids = i === j ? [codes[i].id] : [codes[i].id, codes[j].id];
    const isSelected = ids.length === state.selectedCodes.length && ids.every(id => state.selectedCodes.includes(id));
    const selectionLabel = isSelected ? (i === j ? 'Selected function' : 'Selected pair') : 'Cell preview';
    pairReadout.append(el('p', 'mv-kicker', `${selectionLabel} · ${i === j || mode === 'count' ? 'Passage count' : 'Jaccard overlap'}`));
    pairReadout.append(el('h5', '', i === j ? codes[i].label : `${codes[i].label} + ${codes[j].label}`));
    if (i === j) {
      pairReadout.append(el('strong', 'mv-pair-number', `${pair.count} / ${pair.denominator}`), el('p', '', 'passages carry this function.'));
    } else {
      pairReadout.append(el('strong', 'mv-pair-number', mode === 'count' ? pair.count : pair.jaccard === null ? '—' : pair.jaccard.toFixed(3)),
        el('p', '', `${pair.count} shared / ${pair.union_count} carrying either function`),
        el('p', 'mv-equation', `J = ${pair.count} / (${pair.marginal_counts[0]} + ${pair.marginal_counts[1]} − ${pair.count})${pair.jaccard === null ? ' · undefined' : ` = ${pair.jaccard.toFixed(3)}`}`));
      if (pair.jaccard === null) pairReadout.append(el('p', 'note', 'No passages carry either function in this section; overlap is undefined.'));
    }
    pairReadout.append(button(`Inspect ${pair.count} ${pair.count === 1 ? 'passage' : 'passages'}`, () => callbacks.onCodes?.(i === j ? [codes[i].id] : [codes[i].id, codes[j].id])));
  }
  function renderOverlap() {
    const scoped = records.filter(row => !state.section || row.section === state.section); overlap = computeCodeOverlap(scoped, codes);
    scope.textContent = `${state.section || 'Whole article'} · ${scoped.length} passages · rows and columns use the same ${codes.length} functions.`;
    for (const [id, control] of modeButtons) control.setAttribute('aria-pressed', String(id === mode));
    heatCells.forEach((cell, index) => {
      const i = Math.floor(index / codes.length), j = index % codes.length, pair = overlap[i][j], diagonal = i === j;
      cell.textContent = diagonal ? `n${pair.count}` : mode === 'jaccard' ? pair.jaccard === null ? '—' : pair.jaccard.toFixed(2) : pair.count;
      const value = mode === 'jaccard' ? pair.jaccard : pair.denominator ? pair.count / pair.denominator : null;
      cell.style.backgroundColor = diagonal ? '#e4e6eb' : overlapColour(value); cell.style.color = !diagonal && value > .6 ? '#fff' : '#20283c';
      const selected = diagonal ? state.selectedCodes.length === 1 && state.selectedCodes[0] === codes[i].id : state.selectedCodes.length === 2 && pair.code_ids.every(id => state.selectedCodes.includes(id));
      cell.setAttribute('aria-pressed', String(selected));
      cell.setAttribute('aria-label', diagonal ? `${codes[i].label}: ${pair.count} of ${pair.denominator} passages. Filter this function.` : `${codes[i].label} and ${codes[j].label}: ${pair.count} shared passages; Jaccard ${pair.jaccard === null ? 'undefined' : pair.jaccard.toFixed(3)}. Filter this pair.`);
      cell.title = cell.getAttribute('aria-label');
    });
    gradient.lastElementChild.textContent = mode === 'jaccard' ? '1 · complete overlap' : `${scoped.length} · all scoped passages`;
    renderPairReadout();
  }
  function update(next = {}) {
    state = {...state, ...next}; state.selectedCodes ||= [];
    if (state.selectedCodes.length && state.selectedCodes.length <= 2) {
      const indices = state.selectedCodes.map(id => codes.findIndex(code => code.id === id));
      if (indices.every(index => index >= 0)) selectedPair = [indices[0], indices[1] ?? indices[0]];
    }
    cells.forEach((cell, index) => {
      const i = index % records.length, j = Math.floor(index / records.length), row = records[i];
      const sectionMatch = !state.section || row.section === state.section;
      const codeMatch = !state.selectedCodes.length || state.selectedCodes.includes(codes[j].id);
      const passageMatch = matches(row, state.selectedCodes);
      cell.classList.toggle('is-dimmed', !sectionMatch || !codeMatch || !passageMatch);
      cell.classList.toggle('is-selected-passage', row.block_id === state.selectedBlockId);
    });
    rowLabels.forEach((label, index) => label.classList.toggle('is-active', state.selectedCodes.includes(codes[index].id)));
    boundaries.forEach((mark, index) => mark.classList.toggle('is-active', sections[index].section === state.section));
    const selectedIndex = records.findIndex(row => row.block_id === state.selectedBlockId);
    selectionBand.setAttribute('visibility', selectedIndex < 0 ? 'hidden' : 'visible');
    if (selectedIndex >= 0) selectionBand.setAttribute('x', left + selectedIndex * cellW);
    renderOverlap();
    const title = state.selectedCodes.length ? state.selectedCodes.map(id => labels.get(id)).join(' + ') : 'Any assigned function';
    rateDescription.textContent = `${title}. Each bar divides matching passages by all body passages in that section. ${state.selectedCodes.length > 1 ? 'A passage must carry every selected function.' : ''} Select a section to filter the other views.`;
    computeSectionRates(records, state.selectedCodes).forEach((row, index) => {
      const choice = rates.children[index] || button('', () => callbacks.onSection?.(state.section === row.section ? '' : row.section), 'mv-section-rate');
      choice.setAttribute('aria-pressed', String(state.section === row.section));
      choice.setAttribute('aria-label', `${row.section}: ${row.count} of ${row.denominator} passages, ${pct(row.proportion)}. Filter section.`);
      const label = el('span', 'mv-rate-label', `${String(index + 1).padStart(2, '0')} · ${row.section}`), track = el('span', 'mv-rate-track'), bar = el('i');
      bar.style.width = pct(row.proportion); track.append(bar);
      choice.replaceChildren(label, track, el('span', 'mv-rate-value', `${row.count}/${row.denominator} · ${pct(row.proportion)}`)); if (!choice.parentNode) rates.append(choice);
    });
  }
  update();
  return {update};
}
