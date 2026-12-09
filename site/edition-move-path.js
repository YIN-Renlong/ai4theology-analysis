// A source-ordered view of selected excerpts, not an inferred dialogue tree.
const NS = 'http://www.w3.org/2000/svg';
const COLOURS = ['#1f4aaf', '#77519b', '#a84936', '#5a6650', '#166b70', '#875e13', '#6b5678', '#52697b', '#7d5260'];

function element(tag, className = '', text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}
function svg(tag, attrs = {}, text) {
  const node = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = String(text);
  return node;
}

export function buildMovePath(moves) {
  const points = moves.map((move, index) => ({
    id: move.id, index, x: 62 + index * 112,
    y: move.actor === 'human' ? 84 : 222,
    lane: move.actor === 'human' ? 'human' : 'assistant',
    hypothetical: move.basis === 'hypothetical_content',
  }));
  const segments = [];
  for (let i = 1; i < points.length; i++) {
    if (moves[i - 1].episode_id !== moves[i].episode_id) continue;
    segments.push({
      from: points[i - 1], to: points[i],
      gapped: Boolean(moves[i].gap_before),
      hypothetical: points[i - 1].hypothetical || points[i].hypothetical,
    });
  }
  return {points, segments, width: Math.max(320, moves.length * 112 + 12), height: 284};
}

export function mountMovePath(container, dialogue, codebook, callbacks = {}) {
  if (!container) return {update() {}};
  container.replaceChildren(); container.classList.add('mp-path');
  const moves = dialogue?.moves || [];
  const model = buildMovePath(moves);
  const codeIndex = new Map(codebook.map((code, index) => [code.id, index]));
  const labels = new Map(codebook.map(code => [code.id, code.label]));
  container.append(element('h4', '', 'Follow the recorded interaction'),
    element('p', 'note', 'Human and AI excerpts occupy separate lanes. Equal horizontal spacing shows excerpt order, not elapsed time; lines connect the selected excerpts in source order. Choose a node to inspect its wording and interpretation.'));
  if (!moves.length) {
    container.append(element('p', 'note', 'No recorded excerpts are available.'));
    return {update() {}};
  }

  const legend = element('ul', 'mp-legend'); legend.setAttribute('aria-label', 'Function colours and numbers');
  codebook.forEach((code, index) => {
    const item = element('li'), number = element('span', 'mp-code-number', index + 1);
    number.style.setProperty('--mp-colour', COLOURS[index % COLOURS.length]);
    item.append(number, element('span', '', code.label)); legend.append(item);
  });
  container.append(legend);
  const viewport = element('div', 'mp-scroll');
  viewport.tabIndex = 0; viewport.setAttribute('role', 'region'); viewport.setAttribute('aria-label', 'Recorded interaction path; scroll horizontally on small screens');
  const drawing = svg('svg', {viewBox: `0 0 ${model.width} ${model.height}`, role: 'group', 'aria-label': 'Selected excerpts in recorded order, separated into human and AI lanes'});
  drawing.style.setProperty('--mp-min-width', `${Math.min(model.width, 1100)}px`);
  drawing.append(svg('rect', {x: 0, y: 39, width: model.width, height: 92, class: 'mp-lane-bg'}),
    svg('rect', {x: 0, y: 177, width: model.width, height: 92, class: 'mp-lane-bg mp-lane-ai'}),
    svg('text', {x: 10, y: 24, class: 'mp-lane-label'}, 'HUMAN · YIN Renlong'),
    svg('text', {x: 10, y: 162, class: 'mp-lane-label'}, 'AI ASSISTANT'));
  const segments = [];
  for (const segment of model.segments) {
    const {from, to} = segment;
    const line = svg('path', {
      d: `M ${from.x} ${from.y} C ${from.x + 50} ${from.y}, ${to.x - 50} ${to.y}, ${to.x} ${to.y}`,
      class: `mp-segment${segment.gapped ? ' is-gapped' : ''}${segment.hypothetical ? ' touches-hypothetical' : ''}`,
      'aria-hidden': 'true',
    });
    drawing.append(line); segments.push({line, segment});
    if (segment.gapped) {
      const gap = svg('g', {'aria-hidden': 'true'});
      const x = (from.x + to.x) / 2, y = (from.y + to.y) / 2;
      gap.append(svg('rect', {x: x - 10, y: y - 9, width: 20, height: 18, rx: 3, class: 'mp-gap-backing'}),
        svg('text', {x, y: y + 4, 'text-anchor': 'middle', class: 'mp-gap-symbol'}, '…'));
      drawing.append(gap);
    }
  }
  const nodes = new Map();
  model.points.forEach(point => {
    const move = moves[point.index];
    const description = `${move.excerpt_id}, ${point.lane === 'human' ? 'Human' : 'AI'}; ${move.code_ids.map(id => labels.get(id) || id).join('; ') || 'No code assigned'}${move.gap_before ? '; unshown text before this excerpt' : ''}${point.hypothetical ? '; hypothetical content, excluded from recorded-move counts and patterns' : ''}`;
    const node = svg('g', {
      class: `mp-node${point.hypothetical ? ' is-hypothetical' : ''}`,
      transform: `translate(${point.x - 44}, ${point.y - 28})`,
      tabindex: 0, role: 'button', 'aria-label': description, 'aria-pressed': 'false',
      'data-move-id': move.id,
    });
    node.append(svg('title', {}, description),
      svg('rect', {width: 88, height: 56, rx: 3, class: 'mp-node-box'}),
      svg('text', {x: 44, y: 19, 'text-anchor': 'middle', class: 'mp-node-id'}, move.excerpt_id));
    const codes = move.code_ids || [], step = codes.length ? 76 / codes.length : 76;
    codes.forEach((id, index) => {
      const n = codeIndex.get(id);
      node.append(svg('rect', {x: 6 + index * step, y: 27, width: Math.max(1, step - 2), height: 20, fill: COLOURS[(n ?? 0) % COLOURS.length], rx: 1}),
        svg('text', {x: 6 + index * step + (step - 2) / 2, y: 41, 'text-anchor': 'middle', class: 'mp-code-digit'}, n === undefined ? '?' : n + 1));
    });
    if (!codes.length) node.append(svg('text', {x: 44, y: 41, 'text-anchor': 'middle', class: 'mp-uncoded'}, 'Uncoded'));
    if (point.hypothetical) node.append(svg('text', {x: 44, y: 70, 'text-anchor': 'middle', class: 'mp-hypothesis-label'}, 'Hypothetical'));
    const activate = () => callbacks.onMove?.(move.id);
    node.addEventListener('click', activate);
    node.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {event.preventDefault(); activate();}
    });
    nodes.set(move.id, node); drawing.append(node);
  });
  viewport.append(drawing); container.append(viewport);
  container.append(element('p', 'mp-scroll-hint', 'Scroll horizontally to follow the whole exchange →'),
    element('p', 'mp-key', 'Solid connection: selected excerpts without a flagged source gap · Dotted connection / …: unshown source material · Dashed node: hypothetical content, excluded from recorded-move patterns.'));
  const status = element('p', 'mp-selection'); status.setAttribute('role', 'status');
  container.append(status);

  let previousHighlight = '';
  function update({selectedMove, highlightedMoveIds = [], highlightedTransitions, patternLabel = ''} = {}) {
    const highlighted = new Set(highlightedMoveIds);
    const transitions = highlightedTransitions === undefined ? null : new Set(highlightedTransitions.map(([from, to]) => JSON.stringify([from, to])));
    for (const [id, node] of nodes) {
      node.setAttribute('aria-pressed', String(id === selectedMove));
      node.classList.toggle('is-selected', id === selectedMove);
      node.classList.toggle('in-pattern', highlighted.has(id));
      node.classList.toggle('outside-pattern', highlighted.size > 0 && !highlighted.has(id));
    }
    for (const {line, segment} of segments) {
      line.classList.toggle('in-pattern', transitions
        ? transitions.has(JSON.stringify([segment.from.id, segment.to.id]))
        : highlighted.has(segment.from.id) && highlighted.has(segment.to.id));
    }
    status.textContent = highlighted.size
      ? `${highlighted.size} excerpts highlighted for ${patternLabel || 'the selected pattern occurrence'}. Blue outlines identify pattern members; the filled blue marker identifies the excerpt open below.`
      : 'Choose a pattern below to highlight its supporting excerpts here; choose any node to read the source.';
    const highlightKey = [...highlighted].sort().join('|');
    if (highlightKey && highlightKey !== previousHighlight && viewport.scrollWidth > viewport.clientWidth) {
      const first = model.points.find(point => highlighted.has(point.id));
      if (first) viewport.scrollLeft = Math.max(0, first.x * drawing.getBoundingClientRect().width / model.width - viewport.clientWidth / 2);
    }
    previousHighlight = highlightKey;
  }
  update();
  return {update};
}
