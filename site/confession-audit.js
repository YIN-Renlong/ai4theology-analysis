// Whole-record checks use fixed denominators and the existing source inspector.
// Private transcripts never enter the browser. See scripts/confession_reuse.py.
const esc = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[char]));
const sources = ids => ids.map(id =>
  `<button type="button" class="source-button" data-source="${esc(id)}">${esc(id)}</button>`).join(' ');
const percent = (count, total) => total ? (100 * count / total).toFixed(1) : '0.0';
const scopes = ['all', 'opposite', 'local_opposite'];
const labels = ['All messages', 'Other speaker', 'Other speaker in thread'];
const times = n => n === 1 ? 'pair' : 'pairs';

function countBar(label, n, total, tone = '') {
  const pct = percent(n, total);
  return `<div class="audit-bar ${tone}"><span>${esc(label)}</span>
    <span class="audit-track" aria-hidden="true"><i style="width:${pct}%"></i></span>
    <strong>${n}/${total}</strong><span class="audit-pct">${pct}%</span></div>`;
}

export function wording(reuse, threshold) {
  const forward = reuse.AI_to_human, reverse = reuse.human_to_AI;
  const row = forward[threshold], back = reverse[threshold], check = row.local_comparison;
  return `<p class="audit-intro">How often does a human reply share at least <b>${threshold} consecutive words</b> with the AI response immediately before it?</p>
    ${countBar('Original messages', row.raw, forward.total)}
    ${countBar('Edited analysis text', row.edited, forward.total, 'audit-alt')}
    <p class="audit-reading">In <strong>${row.challenges} of ${forward.challenge_total}</strong> documented challenges, the human reply shares a passage of this length with the response it challenges. Quoting a claim can be the first step in disputing it.</p>
    <h4>Does it matter which reply we compare?</h4>
    <p class="figure-note">For the same ${check.n} human turns, compare two preceding AI replies in the original conversation. Both must be eligible.</p>
    ${countBar('Immediately before', check.adjacent, check.n)}
    ${countBar('One exchange earlier', check.one_reply_earlier, check.n, 'audit-alt')}
    <p class="figure-note">In the reverse direction, ${back.raw} of ${reverse.total} AI replies match the preceding human message. In ${back.all_shared_runs_in_previous_message} of those ${back.raw} cases, every shared sequence of ${threshold} words also appears in the AI reply before the human message.</p>`;
}

// Rows always use the same local target set. Counts in the last column show
// how many distinct candidates a reader would need to check for each method.
export function retrievalRows(audit, metric, k) {
  const c = audit.corpus;
  const rows = scopes.map(scope => audit.retrieval.find(r => r.metric === metric && r.k === k && r.scope === scope));
  const local = rows[2];
  return [
    ...rows.map((r, i) => [labels[i], r.matched_local, r.challenge_hits, r.all_pairs]),
    ['Consecutive turns', c.adjacent_covered, c.adjacent_challenges, c.adjacent_candidates],
    ['Consecutive + in-thread search', local.matched_local_with_adjacency,
      local.challenge_hits_with_adjacency, local.candidates_with_adjacency],
  ];
}

function fraction(n, total) {
  return `<span class="audit-fill"><i aria-hidden="true" style="width:${percent(n,total)}%"></i><b>${n}/${total}</b></span>`;
}

export function coverage(audit, metric, k) {
  const c = audit.corpus;
  const get = scope => audit.retrieval.find(r => r.metric === metric && r.k === k && r.scope === scope);
  const broad = get('all'), local = get('local_opposite');
  const extra = local.candidates_with_adjacency - c.adjacent_candidates;
  const added = local.added_to_adjacency;
  const missing = audit.pairs.filter(p => p.local_cross && !p.adjacent &&
    (p.ranks[metric+'_local_opposite'] ?? Infinity) > k);
  const link = p => `<button type="button" class="source-button" data-audit-pair="${esc(p.relation_ids[0])}">${esc(p.source)} → ${esc(p.target)}</button>`;
  return `<table class="audit-coverage"><caption>How much of the documented exchange does each method recover?</caption>
    <thead><tr><th scope="col">Search rule</th><th scope="col">Links found</th><th scope="col">Challenges</th><th scope="col">Pairs to check</th></tr></thead>
    <tbody>${retrievalRows(audit,metric,k).map(([label,hits,challenges,candidates]) =>
      `<tr><th scope="row">${label}</th><td>${fraction(hits,c.eligible_local_cross_role)}</td><td>${fraction(challenges,c.local_challenges)}</td><td>${candidates}</td></tr>`
    ).join('')}</tbody></table>
    <p class="audit-reading">Adding the in-thread search to consecutive turns finds <strong>${added.length} additional documented ${times(added.length)}</strong> among ${extra} extra candidates. Other candidates may include links that have yet to be coded.</p>
    ${added.length ? `<div class="audit-extra"><span>Added by search</span>${added.map(([a,b]) =>
      link(audit.pairs.find(p => p.a === a && p.b === b))).join('')}</div>` : ''}
    ${missing.length ? `<div class="audit-extra"><span>Still missed</span>${missing.map(link).join('')}</div>` : ''}
    <p class="figure-note">Across the wider set of ${c.eligible_pairs} eligible links, unrestricted ${metric} search finds ${broad.matched_eligible} and misses ${c.eligible_pairs - broad.matched_eligible}. Of its ${broad.all_pairs} candidate pairs, ${broad.same_speaker} connect the same speaker. These can be useful for studying recurring ideas.</p>`;
}

export function rankDetail(data, pair, metric, k) {
  const relations = pair.relation_ids.map(id => data.relationships.find(r => r.id === id));
  const messages = [pair.source, pair.target].map(id => data.messages.find(m => m.id === id));
  return `<div class="audit-ranks">${scopes.map((scope,i) => {
    const rank = pair.ranks[metric+'_'+scope];
    const status = rank == null ? 'Outside search' : rank <= k ? 'Found' : 'Missed';
    return `<div class="${status === 'Found' ? 'audit-hit' : ''}"><span>${labels[i]}</span><b>${rank == null ? '—' : '№ '+rank}</b><small>${status}</small></div>`;
  }).join('')}</div>
    <p class="figure-note">${pair.adjacent ? 'These turns are consecutive.' : 'These messages are not consecutive.'} ${pair.local_cross ? 'This pair belongs to the in-thread comparison above.' : 'This pair falls outside the in-thread, cross-speaker comparison above.'}</p>
    <div class="audit-endpoints">${messages.map(m => `<div>${sources([m.id])} <b>${m.speaker==='human'?'Human':'AI'}</b> · ${esc(m.title)}</div>`).join('')}</div>
    ${relations.map(r => `<p class="audit-rationale"><button type="button" data-relation="${esc(r.id)}" class="source-button">${esc(r.type.replaceAll('_',' '))} ↗</button> ${esc(r.rationale)}</p>`).join('')}`;
}

export function sectionCoverage(data) {
  const messages = new Map(data.messages.map(m => [m.id,m]));
  const sections = data.articles.flatMap(a => a.sections);
  const count = onlyEligible => sections.filter(s => new Set(s.source_ids.map(id => messages.get(id))
    .filter(m => m && (!onlyEligible || m.eligible)).map(m => m.speaker)).size === 2).length;
  return {total: sections.length, both:count(false), eligible:count(true)};
}

function interpretation(data) {
  const counts = sectionCoverage(data);
  const q = data.development_analysis.questions;
  const rows = [
    ['criterion', 'Sets a criterion', q.question_bins],
    ['testing', 'Tests a proposal', q.question_bins],
    ['persistence', 'Reopens a question', q.engagement_bins],
    ['value_interest', 'Expresses interest or value', q.engagement_bins],
  ];
  const term = data.reuse.F3_Saul;
  return `<div class="figure-card">
    <div class="figure-head"><h3>What changed in the human questions?</h3><span class="metric-label">F1 · Eligible human turns</span></div>
    <p class="audit-intro">The researcher tests proposals and returns to unresolved questions more frequently towards the end of this thread. Expressions of interest were already frequent near the beginning.</p>
    <table class="audit-trajectory"><caption>Human messages with each code, grouped in local conversation order</caption>
      <thead><tr><th scope="col">Observed action</th><th scope="col">Early</th><th scope="col">Middle</th><th scope="col">Late</th></tr></thead>
      <tbody>${rows.map(([id,label,bins]) => `<tr><th scope="row">${label}</th>${bins.filter(b => b.thread==='F1').map(b =>
        `<td>${fraction(b.features.find(f => f.id===id).count,b.denominator)}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>
    <p class="figure-note">The groups contain equal numbers of human turns. Topic, length and editorial selection affect what the coding captures. The researcher’s recollection of growing enthusiasm is a separate source of evidence. <a href="#learning-evidence">Inspect the coded turns ↑</a></p>
  </div>
  <div class="figure-card audit-cases">
    <div class="figure-head"><h3>Who contributed what?</h3><span class="metric-label">Follow the source IDs</span></div>
    <p class="audit-intro">${counts.both} of ${counts.total} article sections link to both speakers. Restricting the count to eligible excerpts gives ${counts.eligible} of ${counts.total}. A link can record a decision to include an idea, a new application or the first formulation of a claim.</p>
    <article><h4>Applying a biblical example</h4>
      <p>In the original exchange, the AI introduces Saul and Paul. The researcher takes up the example and returns to the question of responsibility. The source notes identify material omitted from the excerpts. What would justify interpreting a change of conduct as conversion?</p>
      <p class="figure-note">Among eligible F3 turns, ${term.raw} original messages contain the name “Saul”. The edited count is ${term.edited}. An excerpt search alone can obscure how an example travels.</p>
      ${sources(['F3-008','F3-009','F3-013','F3-014'])}</article>
    <article><h4>Introducing and naming a distinction</h4>
      <p>The researcher observes that a person can still be addressed morally even when their identity is uncertain. The AI gives the distinction a name and develops a model. What does each step add to the argument?</p>
      ${sources(['F1-041','F1-042','F1-043','F1-044','A2-S01'])}</article>
    <article><h4>Testing a practical judgement</h4>
      <p>The AI considers two options and recommends a separate pastoral service. The researcher questions whether people would use it. The AI revises its recommendation. How should concern for those unlikely to use the proposed service inform practical judgement?</p>
      ${sources(['F1-048','F1-049','F1-050'])}</article>
    <article><h4>Asking what could warrant trust</h4>
      <p>The AI had already mentioned independent audit. The researcher brings earlier work on deletion into the conversation and asks how a penitent could verify a promise of confidentiality. What would make that promise truthful and reliance on it prudent?</p>
      ${sources(['F1-018','F1-051','F1-052','F1-053','F1-054','A2-S07','A2-S08'])}</article>
    <article><h4>Distinguishing a correction from understanding</h4>
      <p>Two threads share an Italian formulation about the sacramental seal and other kinds of confidentiality. The researcher still asks about a possible exception. The article records a distinction. Could the researcher explain and apply it independently in a different case?</p>
      ${sources(['F2-028','F1-061','F1-062','A2-S05'])}</article>
    <article><h4>Directing a draft</h4>
      <p>In these two article sections, the only linked human turn is a drafting instruction that draws on a preceding AI proposal. It documents an editorial choice. The origins of the claims require a separate reading.</p>
      ${sources(['F1-032','F1-033','A1-S14','A1-S22'])}</article>
  </div>`;
}

function mount(root,data) {
  const audit = data.retrieval_audit, c = audit.corpus;

  const metrics = [...new Set(audit.retrieval.map(r => r.metric))];
  const first = audit.pairs.find(p => p.source==='F1-048' && p.target==='F1-049') ?? audit.pairs[0];
  root.innerHTML = `<div class="figure-card">
    <div class="figure-head"><h3>How much wording survives editing?</h3>
      <label class="compact-control">Minimum shared run<select id="audit-threshold">${[8,12,20,30].map(n=>`<option value="${n}" ${n===12?'selected':''}>${n} words</option>`).join('')}</select></label></div>
    <div id="audit-words" aria-live="polite"></div>
    <details><summary>How the wording check works</summary><p>Each consecutive pair in a thread counts once if both messages are eligible and share an unbroken run of words. The comparison removes URLs, ignores case and treats punctuation as word boundaries. It covers English and Italian wording. Quoted replies, shared sources and repeated instructions can all produce a match.</p><p>Edited passages isolate the selected contribution and omit copied passages. The original messages stay private. Only summary counts are published.</p></details>
  </div>
  <div class="figure-card">
    <div class="figure-head"><h3>Which connections does the search find?</h3>
      <div class="control-row"><label class="compact-control">Similarity<select id="audit-metric">${metrics.map(m => `<option value="${m}">${m==='semantic'?'Semantic':'Lexical'}</option>`).join('')}</select></label>
      <label class="compact-control">Neighbours<select id="audit-k"><option value="2">k = 2</option><option value="3" selected>k = 3</option><option value="5">k = 5</option></select></label></div>
    </div>
    <p class="audit-intro">The comparison follows <strong>${c.eligible_local_cross_role} documented links</strong> between speakers in the same thread. ${c.local_challenges} of these links record a challenge. Every row uses the same targets.</p>
    <div id="audit-coverage" aria-live="polite"></div>
    <details><summary>How the search and the comparison work</summary>
    <p>${c.raw_labels} provisional relationship labels describe ${c.unique_pairs} distinct pairs. Both messages are eligible in ${c.eligible_pairs} pairs. ${c.eligible_local_cross_role} of these cross speakers within one thread. The annotations often concern direct replies, which favours the consecutive-turn comparison.</p>
    <p>The first three rows rank eligible neighbours across the whole record, across speakers, or across speakers within one thread. A pair counts if either endpoint selects the other among its closest k neighbours. The last row combines the third and fourth rows and counts each pair once.</p>
    <p id="audit-projection"></p>
    <a href="data/confession-retrieval.csv" download>Download retrieval comparisons · CSV ↓</a></details>
    <div class="audit-explorer" id="audit-explorer"><label class="compact-control">Inspect a documented pair<select id="audit-pair">${audit.pairs.map(p =>
      `<option value="${esc(p.relation_ids[0])}" ${p===first?'selected':''}>${esc(p.source)} → ${esc(p.target)} · ${esc(p.labels.join(' / ').replaceAll('_',' '))}</option>`).join('')}</select></label>
    <p class="figure-note">A lower rank means a closer match. Each column shows the better rank from either end of the link, under the search settings above.</p>
    <div id="audit-detail" aria-live="polite"></div></div>
  </div>${interpretation(data)}`;
  const el = id => root.querySelector('#audit-'+id);
  const updateWords = () => { el('words').innerHTML = wording(data.reuse,el('threshold').value); };
  const updatePair = () => {
    const pair = audit.pairs.find(p => p.relation_ids[0] === el('pair').value);
    el('detail').innerHTML = rankDetail(data,pair,el('metric').value,Number(el('k').value));
  };
  const updateSearch = () => {
    const metric = el('metric').value;
    el('coverage').innerHTML = coverage(audit,metric,Number(el('k').value));
    const projection = data.projections?.[metric]?.neighbour_preservation;
    el('projection').innerHTML = projection ? `For a separate check of the <a href="#recurrence">two-dimensional map</a>, the ${metric} projection retains ${(100*projection.mean_overlap).toFixed(1)}% of each message’s ${projection.effective_k} closest neighbours on average. For ${projection.per_message.filter(m=>m.overlap===0).length} of ${projection.per_message.length} messages, none survive. The comparison above uses the original similarity scores.` : '';
    updatePair();
  };
  el('threshold').addEventListener('change',updateWords);
  el('metric').addEventListener('change',updateSearch);
  el('k').addEventListener('change',updateSearch);
  el('pair').addEventListener('change',updatePair);
  el('coverage').addEventListener('click',e=>{
    const button = e.target.closest('[data-audit-pair]');
    if(button){ el('pair').value = button.dataset.auditPair; updatePair(); el('pair').focus(); }
  });
  updateWords();
  updateSearch();
}

if (typeof document !== 'undefined') {
  document.addEventListener('confession:render', ({detail:{data}}) => {
    const root = document.getElementById('audit-content');
    if (!root || root.childElementCount) return;
    mount(root,data);
    if (location.hash === '#evidence-checks') requestAnimationFrame(() => {
      if (location.hash === '#evidence-checks') root.parentElement.scrollIntoView({behavior:'instant'});
    });
  });
}
