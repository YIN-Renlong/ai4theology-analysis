// These comparisons reuse the pairs in the original transition charts.
const esc = value => String(value).replace(/[&<>"']/g, c =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const role = id => id === 'human' ? 'Human' : 'AI';
const pct = (n,d) => d ? `${(100*n/d).toFixed(1)}%` : '—';
const signed = (x,digits) => Number.isFinite(x)
  ? (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(digits) : '—';
const gap = x => Number.isFinite(x) ? `${signed(100*x,1)} pp` : '—';
const label = id => ({
  question:'Question', distinction:'Distinction', objection:'Objection', qualification:'Qualification',
  source:'Source use', proposal:'Proposal', formalisation:'Formalisation', revision:'Revision',
  synthesis:'Synthesis', direction:'Direction', reflection:'Reflection',
})[id] || id;
const rateText = (n,d) => d ? `${n}/${d} · ${pct(n,d)}` : 'No pairs';
const summary = r => `${label(r.source)} → ${label(r.target)}. With code · ${rateText(r.a,r.a+r.b)}. Without · ${rateText(r.c,r.c+r.d)}. φ ${signed(r.phi,3)}. Difference ${gap(r.delta)}.`;

export function pairGroups(pairs, messages, row) {
  const groups = {a:[],b:[],c:[],d:[]};
  for (const pair of pairs) {
    if (pair.direction !== row.direction || (row.thread !== 'all' && pair.thread !== row.thread)) continue;
    const start = messages.get(pair.source).functions.includes(row.source);
    const end = messages.get(pair.target).functions.includes(row.target);
    groups[start ? (end ? 'a' : 'b') : (end ? 'c' : 'd')].push(pair);
  }
  return groups;
}

function rateBar(heading,n,d,group) {
  return `<button type="button" class="dx-rate" data-rate="${group}" ${!d?'disabled':''}
      aria-label="${esc(heading)}, ${rateText(n,d)}${d?'. Inspect these pairs':''}">
    <span>${esc(heading)}</span>
    <span class="dx-track">${d?`<i style="width:${100*n/d}%"></i>`:''}</span>
    <span class="dx-count">${d ? n+'/'+d : 'No pairs'}</span>
    <b>${pct(n,d)}</b></button>`;
}

export function comparison(row) {
  const {source,target,direction,a,b,c,d,phi,delta} = row;
  const start = source==='objection' ? 'an objection' : label(source).toLowerCase();
  const end = label(target).toLowerCase();
  const replyRole = direction === 'human' ? 'AI' : 'Human';
  const small = Math.min(a+b,c+d,a+c,b+d);
  return `<div class="dx-section">
    <div class="dx-bars"><h4>${replyRole} replies coded for ${esc(end)}</h4>
      ${rateBar('With '+start, a, a+b, 'ab')}
      ${rateBar('Without '+start, c, c+d, 'cd')}
    </div>
    <div class="dx-scores"><div><span>Difference</span><strong>${gap(delta)}</strong></div>
      <div><span>φ = Spearman’s ρ</span><strong>${signed(phi,3)}</strong></div>
    </div>
  </div>
  <p class="figure-note dx-caption">${a+b+c+d} adjacent ${role(direction)} → ${replyRole} pairs · The bars group replies by the preceding message. Select a bar to see the pairs. Differences are in percentage points (pp).</p>
  ${phi===null?`<p class="dx-caution">${delta===null?'One of the two groups has no pairs. The difference and correlation are undefined.':'The reply code is constant. Its correlation is undefined even though the two rates are equal.'}</p>`:
    small<5?'<p class="dx-caution">At least one code is present or absent in fewer than five pairs. A single exchange can change this comparison substantially.</p>':''}`;
}

// A response may revise something without revising the specific objection.
export function revisionNote(row, both, links) {
  if (row.direction!=='human' || row.source!=='objection' || row.target!=='revision' || !both.length) return '';
  const linked = both.filter(p=>p.links.some(id=>links.get(id).type==='revises'));
  const examples = [['F1-049','Reconsidering a design'],['F1-061','Correcting a distinction']]
    .filter(([id])=>linked.some(p=>p.source===id))
    .map(([id,title])=>`<button type="button" class="source-button" data-dx-pair="${id}">${id} · ${title} →</button>`);
  return `<div class="dx-note"><b>${linked.length} of ${both.length}</b> replies coded for revision after an objection also have an explicit revision link. The code describes the reply itself. The link records a judgement about how the reply revises the earlier contribution.
    ${examples.length?`<div>${examples.join(' ')}</div>`:''}</div>`;
}

// Even pairs without a coded relationship retain both source messages.
function evidence(groups,row) {
  const x = label(row.source).toLowerCase(), y = label(row.target).toLowerCase();
  return `<summary>Inspect all ${row.a+row.b+row.c+row.d} pairs and their annotations</summary>
    <p class="figure-note">The first label describes the opening turn and the second describes its reply. Select a pair to read both excerpts and any annotated relationship.</p>
    ${Object.entries(groups).map(([id,pairs])=>`<div class="dx-group" data-group="${id}">
      <h4>${'ab'.includes(id)?'With':'Without'} ${esc(x)} → ${'ac'.includes(id)?'with':'without'} ${esc(y)} <b>${pairs.length}</b></h4>
      <div>${pairs.map(p=>`<button type="button" class="source-button" data-dx-pair="${esc(p.source)}">${esc(p.source)} → ${esc(p.target.slice(3))}</button>`).join('')}</div>
    </div>`).join('')}`;
}

export function pairDetail(pair, messages, links) {
  return `<div class="dx-inspect">
    ${pair.links.length?pair.links.map(id=>{const rel=links.get(id);
      return `<p><button class="source-button" data-relation="${esc(id)}">${esc(rel.type.replaceAll('_',' '))} ↗</button> ${esc(rel.rationale)}</p>`;
    }).join(''):'<p>These excerpts are consecutive. The record contains no separate annotation linking this pair.</p>'}
    ${[pair.source,pair.target].map(id=>{
      const m=messages.get(id);
      return `<hr class="inspector-rule"><button class="source-button" data-source="${esc(id)}">${esc(id)} · ${role(m.speaker)} ↗</button>
        <h3>${esc(m.title)}</h3><div class="inspector-quote">${esc(m.text)}</div>
        <p>${m.functions.map(f=>esc(label(f))).join(' · ')}</p>`;
    }).join('')}</div>`;
}

function palette(v) {
  // A fixed, symmetric scale keeps every thread and both directions comparable.
  const end = v<0 ? [151,71,34] : [26,78,83];
  const t = Math.sqrt(Math.abs(v));
  const rgb = [241,240,232].map((b,i)=>Math.round(b+(end[i]-b)*t));
  return rgb;
}

function colour(v) {
  if (v===null) return '';
  const rgb = palette(v);
  const luma = rgb.map(x=>((x/255+.055)/1.055)**2.4);
  return `background:rgb(${rgb.join(',')});color:${luma[0]*.2126+luma[1]*.7152+luma[2]*.0722<.18?'#fff':'#101617'}`;
}

export function heatmap(rows, codes, selected, metric) {
  const grid = new Map(rows.map(r=>[r.source+'|'+r.target,r]));
  const current = r => selected.source===r.source && selected.target===r.target;
  const heading = c=>`<span title="${esc(c.label)}">${esc(label(c.id))}</span>`;
  return `<table class="dx-grid" aria-label="Associations between the first turn and the reply, ${metric==='phi'?'phi coefficient':'percentage point difference'}">
    <thead><tr><td>First turn ↓<br>Reply →</td>${codes.map(c=>`<th scope="col">${heading(c)}</th>`).join('')}</tr></thead>
    <tbody>${codes.map((x,i)=>`<tr><th scope="row">${heading(x)}</th>${codes.map((y,j)=>{
      const r = grid.get(x.id+'|'+y.id), active = current(r), value = r[metric];
      const number = metric==='phi'?signed(value,2).replace(/^([+−]?)0\./,'$1.'):signed(value===null?null:100*value,0);
      return `<td><button type="button" data-dx-cell="${i},${j}" tabindex="${active?0:-1}"
        aria-pressed="${active}" style="${colour(value)}" aria-label="${esc(summary(r))}"
        title="${esc(summary(r))}">${number}</button></td>`;
    }).join('')}</tr>`).join('')}</tbody></table>`;
}

function mount(root,data,inspect) {
  const {pairs,associations} = data.dynamics;
  const messages = new Map(data.messages.map(m=>[m.id,m]));
  const links = new Map(data.relationships.map(r=>[r.id,r]));
  const codes = data.codebook.functions;
  const options = chosen => codes.map(c=>`<option value="${esc(c.id)}" ${chosen===c.id?'selected':''}>${esc(label(c.id))}</option>`).join('');
  root.innerHTML = `<div class="figure-card">
    <div class="figure-head"><h3>Compare replies</h3><button type="button" class="quiet-button" id="dx-reset">Reset comparison</button></div>
    <div class="dx-controls">
      <label class="compact-control">Thread<select id="dx-thread"><option value="all">All threads</option>
        ${data.threads.map(t=>`<option value="${esc(t.id)}">${esc(t.id)} · ${esc(t.label)}</option>`).join('')}</select></label>
      <label class="compact-control">Direction<select id="dx-direction"><option value="human">Human → AI</option><option value="assistant">AI → Human</option></select></label>
      <label class="compact-control">First turn<select id="dx-source">${options('objection')}</select></label>
      <label class="compact-control">Next reply<select id="dx-target">${options('revision')}</select></label>
    </div>
    <div id="dx-readout" aria-live="polite"></div>
    <details id="dx-evidence"></details>
    <details class="dx-method"><summary>How to read these comparisons</summary>
      <p id="dx-definitions"></p>
      <p>Each eligible pair contains consecutive turns by different speakers in the same thread. An excluded message breaks the sequence. A code counts once per turn. Several codes can apply to the same turn.</p>
      <p>Each bar gives the share of replies with the selected response code. The first group has the opening code and the second lacks it. Subtract the second rate from the first for the difference in percentage points.</p>
      <p>For two yes/no codes the phi coefficient (φ) equals Spearman’s rank correlation (ρ) with average ranks for ties. A positive value means the response code occurs more often in the first group. A dash means the quantity is undefined.</p>
      <p>The excerpts share one researcher and three threads. Small counts, changes of subject and the provisional coding can influence the results. These descriptive comparisons cannot establish causation, learning or virtue.</p>
      <a href="data/confession-pairs.csv" download>Adjacent pairs · CSV ↓</a> &nbsp; <a href="data/confession-associations.csv" download>All comparisons · CSV ↓</a>
    </details>
    <div class="figure-head dx-matrix-title"><h3>Associations across turns</h3>
      <label class="compact-control">Cell measure<select id="dx-measure"><option value="phi">φ · Binary correlation</option><option value="delta">Rate difference · pp</option></select></label>
    </div>
    <p class="figure-note" id="dx-scope"></p>
    <div class="dx-scale"></div>
    <div class="dx-scroll"></div>
    <div class="dx-focus"><span aria-live="polite"></span> <a href="#dynamics-comparison">Compare above ↑</a></div>
    <p class="figure-note">One researcher’s exchanges, coded provisionally. A large coefficient can arise from just a few pairs. Inspect the counts and read the passages before interpreting a pattern.</p>
  </div>`;
  const el = id => root.querySelector('#dx-'+id);
  const matrix = root.querySelector('.dx-scroll');
  const fields = ['thread','direction','source','target'];
  function refresh() {
    const [thread,direction,source,target] = fields.map(id=>el(id).value);
    const metric = el('measure').value;
    const rows = associations.filter(r=>r.thread===thread && r.direction===direction);
    const row = rows.find(r=>r.source===source && r.target===target);
    const groups = pairGroups(pairs,messages,row);
    el('readout').innerHTML = comparison(row) + revisionNote(row,groups.a,links);
    el('definitions').innerHTML = [...new Set([source,target])].map(id=>{
      const c = codes.find(c=>c.id===id);
      return `<b>${esc(c.label)}</b> · ${esc(c.description)}`;
    }).join('<br>');
    el('evidence').innerHTML = evidence(groups,row);
    el('scope').textContent = `${thread==='all'?'All threads':thread} · ${role(direction)} first, ${direction==='human'?'AI':'human'} reply. Select a cell to compare the two rates. Use the arrow keys to move between cells.`;
    const scale = metric==='phi'?1:100;
    root.querySelector('.dx-scale').innerHTML = `−${scale} <i aria-hidden="true" style="background:linear-gradient(to right,${[-1,-.5,-.25,0,.25,.5,1].map(v=>`rgb(${palette(v).join(',')}) ${(v+1)*50}%`).join(',')})"></i> +${scale}<span>— Undefined</span>`;
    matrix.innerHTML = heatmap(rows,codes,row,metric);
    root.querySelector('.dx-focus span').textContent = summary(row);
    // The default column is off screen on small displays.
    const cell = matrix.querySelector('[aria-pressed=true]');
    const left = cell.getBoundingClientRect().left;
    const rect = matrix.getBoundingClientRect();
    const min = rect.left + matrix.querySelector('tbody th').offsetWidth + 3;
    matrix.scrollLeft += Math.min(0,left-min) || Math.max(0,left+cell.offsetWidth-rect.right+3);
    if (matrix.scrollWidth>matrix.clientWidth) el('scope').textContent += ' Scroll sideways to see all columns.';
  }

  function selectCell(i,j) {
    if (!codes[i] || !codes[j]) return;
    el('source').value = codes[i].id;
    el('target').value = codes[j].id;
    const y = matrix.getBoundingClientRect().top;
    refresh();
    // A note or an open list above the table can change height on selection.
    window.scrollBy({top:matrix.getBoundingClientRect().top-y,behavior:'instant'});
    const cell = matrix.querySelector('[aria-pressed=true]');
    cell.focus({preventScroll:true});
  }
  root.addEventListener('change',e=>{if(e.target.matches('select')) refresh();});
  root.addEventListener('click',e=>{
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.id==='dx-reset') {
      for (const field of [...fields,'measure']) el(field).selectedIndex = 0;
      el('source').value='objection';
      el('target').value='revision';
      el('evidence').open=false;
      refresh();
    } else if (btn.dataset.dxCell) {
      selectCell(...btn.dataset.dxCell.split(',').map(Number));
    } else if (btn.dataset.rate) {
      el('evidence').open = true;
      const first = el('evidence').querySelector(`[data-group="${btn.dataset.rate[0]}"] button, [data-group="${btn.dataset.rate[1]}"] button`);
      first?.focus();
    } else if (btn.dataset.dxPair) {
      const pair = pairs.find(p=>p.source===btn.dataset.dxPair);
      inspect(`${pair.source} → ${pair.target}`,'Adjacent excerpts · Provisional coding',
        pairDetail(pair,messages,links),[pair.source,pair.target]);
    }
  });
  matrix.addEventListener('keydown',e=>{
    const step = {ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[e.key];
    if (!e.target.dataset.dxCell || !step) return;
    e.preventDefault();
    const [i,j]=e.target.dataset.dxCell.split(',').map(Number);
    selectCell(i+step[0],j+step[1]);
    matrix.querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  });
  refresh();
}

if (typeof document !== 'undefined') {
  document.addEventListener('confession:render', ({detail:{data,inspector}})=>{
    const root = document.getElementById('dynamics-comparison');
    if (!root || root.childElementCount) return;
    mount(root,data,inspector);
    if (['#interaction-dynamics','#dynamics-comparison','#dynamics-pathways'].includes(location.hash)) {
      requestAnimationFrame(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView({behavior:'instant'}));
    }
  });
}
