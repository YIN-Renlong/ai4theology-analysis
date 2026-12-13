// A path joins two directed annotations at one shared message. It may skip turns.
const label = {
  challenges: 'Challenge', revises: 'Revision', formalises: 'Formalisation',
  develops: 'Development', qualifies: 'Qualification', returns_to: 'Return',
  applies: 'Application', source_transfer: 'Source transfer',
};
const esc = value => String(value).replace(/[&<>"']/g, c =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const pathLabel = path => path.types.map(t => label[t] || t).join(' → ');
const sourceKey = path => path.ids.join(' → ');
const speaker = message => message.speaker === 'human' ? 'Human' : 'AI';
const featured = 'F1-048 → F1-049 → F1-050';

export function groupPaths(paths, thread) {
  const groups = new Map();
  for (const path of paths) {
    if (thread !== 'all' && thread !== path.thread) continue;
    const key = path.types.join('/');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(path);
  }
  return [...groups.values()].sort((a,b) => b.length - a.length ||
    pathLabel(a[0]).localeCompare(pathLabel(b[0]), 'en'));
}

export function pathChart(groups, messages, selected) {
  return groups.map(group => {
    const name = pathLabel(group[0]);
    const marks = group.map(path => {
      const gaps = messages.get(path.ids[2]).position - messages.get(path.ids[0]).position > 2;
      const description = esc(`${name} · ${sourceKey(path)} · ${gaps ? 'With intervening turns' : 'Consecutive'}`);
      return `<button type="button" class="pw-dot${gaps?' gap':''}" data-pathway="${esc(path.links.join('/'))}"
        aria-label="${description}" aria-pressed="${path===selected}" title="${description}"></button>`;
    });
    return `<div class="pw-row"><span>${esc(name)}</span><div class="pw-marks">${marks.join('')}</div><strong>${group.length}</strong></div>`;
  }).join('');
}

// Only a contribution's own sources qualify. Context and follow-up references
// alone are insufficient to associate its article links with a selected turn.
export function articleMatches(path, contributions) {
  return contributions.filter(c => c.article_links.length && c.source_ids.some(id => path.ids.includes(id)));
}

export function pathDetail(path, messages, links, contributions) {
  const cards = path.ids.map((id,i) => {
    const m = messages.get(id);
    const relation = links.get(path.links[i]);
    const gap = relation ? messages.get(relation.target).position - m.position - 1 : 0;
    return `<button type="button" class="pw-turn ${speaker(m)==='AI'?'assistant':'human'}" data-source="${esc(id)}">
      <span>${esc(id)} · ${speaker(m)} ↗</span>${esc(m.title)}</button>` +
      (relation ? `<div class="pw-link"><button type="button" data-relation="${esc(relation.id)}"
        aria-label="Read the rationale for ${esc(relation.source)} to ${esc(relation.target)}"
        title="${esc(relation.rationale)}">${esc(label[relation.type] || relation.type)}</button>
        ${gap?`<small>${gap} intervening turn${gap===1?'':'s'}</small>`:''}</div>` : '');
  });
  const matches = articleMatches(path, contributions);
  const rows = matches.map(c => {
    const origins = c.source_ids.filter(id => path.ids.includes(id));
    return `<div class="pw-alignment"><span><b>${esc(origins.join(' · '))}</b> ${esc(c.label)}</span>
      <div>${c.article_links.map(a => `<button type="button" class="source-button" data-source="${esc(a.section_id)}"
        title="${esc(a.rationale)}">${esc(a.section_id)} · ${esc(a.relationship)} ↗</button>`).join('')}</div></div>`;
  });
  return `<h4 class="pw-current">${esc(pathLabel(path))} <small>${esc(path.thread)} · ${esc(path.ids.map(id=>speaker(messages.get(id))).join(' → '))}</small></h4>
    <div class="pw-chain">${cards.join('')}</div>
    <h4>Where does the idea enter the articles?</h4>
    ${rows.join('') || '<p class="figure-note">No article link is recorded for a specific contribution from these three turns.</p>'}
    <p class="figure-note">Select a message, a link between messages or an article section to inspect it. The article links follow individual propositions. They do not establish who wrote the section or what the learner understood.</p>`;
}

function mount(root, data) {
  const paths = data.dynamics.paths;
  const messages = new Map(data.messages.map(m => [m.id,m]));
  const links = new Map(data.relationships.map(r => [r.id,r]));
  const contributions = data.inquiry_analysis.contributions;
  const threads = [...new Set(paths.map(p => p.thread))].sort();
  root.innerHTML = `<div class="figure-card pw-card">
    <div class="figure-head"><h3>From reasoning to revision</h3>
      <label class="compact-control">Path scope<select class="pw-thread">
        <option value="all">All threads</option>${threads.map(t=>`<option>${esc(t)}</option>`).join('')}</select></label></div>
    <p class="figure-note">Each dot joins three messages in one thread. Read across each label to see how the second message responds to the first, then how the third responds to the second. Each path needs two annotated links. Paths may overlap or span intervening turns.</p>
    <div class="pw-key"><span class="pw-count"></span><span>Consecutive</span><span>With gaps</span></div>
    <div class="pw-plot" role="group" aria-label="Choose a path by its two relationships"></div>
    <button type="button" class="quiet-button pw-expand" aria-expanded="false">Show all patterns</button>
    <div class="pw-detail" aria-live="polite"></div>
  </div>`;
  const plot = root.querySelector('.pw-plot');
  const detail = root.querySelector('.pw-detail');
  const scope = root.querySelector('.pw-thread');
  const expand = root.querySelector('.pw-expand');
  const count = root.querySelector('.pw-count');
  let groups, selected, expanded = false;
  function draw() {
    const shown = expanded ? groups : groups.slice(0,8);
    const selectedGroup = groups.find(group => group.includes(selected));
    if (!shown.includes(selectedGroup)) shown[shown.length-1] = selectedGroup;
    const visible = shown.flat().length;
    const total = groups.flat().length;
    count.textContent = (visible === total ? total : `${visible} of ${total}`) + ' paths';
    plot.innerHTML = pathChart(shown, messages, selected);
    expand.hidden = groups.length <= 8;
    expand.setAttribute('aria-expanded', String(expanded));
    expand.textContent = expanded ? 'Show fewer patterns' : `Show all ${groups.length} patterns`;
    detail.innerHTML = pathDetail(selected, messages, links, contributions);
  }
  function changeScope() {
    groups = groupPaths(paths, scope.value);
    const visible = groups.flat();
    selected = visible.find(p => sourceKey(p)===featured) || visible[0];
    expanded = !groups.slice(0,8).flat().includes(selected);
    draw();
  }
  scope.addEventListener('change', changeScope);
  expand.addEventListener('click', () => {
    expanded = !expanded;
    draw();
  });
  plot.addEventListener('click', event => {
    const button = event.target.closest('[data-pathway]');
    if (!button) return;
    selected = paths.find(p => p.links.join('/')===button.dataset.pathway);
    plot.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
    button.setAttribute('aria-pressed','true');
    detail.innerHTML = pathDetail(selected, messages, links, contributions);
    if (detail.getBoundingClientRect().top > window.innerHeight - 180) {
      detail.scrollIntoView({block:'start'});
    }
  });
  changeScope();
}

if (typeof document !== 'undefined') {
  document.addEventListener('confession:render', ({detail:{data}}) => {
    const root = document.getElementById('dynamics-pathways');
    if (root && !root.childElementCount && data.dynamics?.paths.length) mount(root,data);
  });
}
