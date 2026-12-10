// Counts describe annotated actions and expressions in a bounded source record.
// The units are argument developments and local human turns, not authorship shares.
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const roleName = role => role === 'human' ? 'Human' : 'AI';
const THREADS = ['F3','F1','F2'];
const PHASES = ['Earlier third','Middle third','Later third'];
export function filterTrajectory(trajectory, visibleIds) {
  const events = trajectory.events.filter(event => visibleIds.has(event.message));
  return {...trajectory, events, partial:events.length !== trajectory.events.length, total_events:trajectory.events.length};
}
export function eventCounts(events) {
  return {human:events.filter(e=>e.speaker==='human').length, assistant:events.filter(e=>e.speaker==='assistant').length, unique:new Set(events.map(e=>e.message)).size};
}
export function learningCells(records) {
  const categories = [
    {id:'application',label:'Application',type:'situated application'},
    {id:'distinction',label:'Distinction',type:'reformulation and further inference'},
    {id:'elaboration',label:'Elaboration',type:'elaboration of an earlier human observation'},
    {id:'transfer',label:'Transfer',type:'cross-domain transfer and specification'},
    {id:'open',label:'Open correction',type:'open learning opportunity'}
  ];
  return {categories,rows:records.map(row=>({id:row.id,cells:categories.map(c=>c.type===row.evidence_type)}))};
}
export function visibleDevelopments(developments, visibleIds) {
  return developments.filter(d=>d.source_ids.some(id=>visibleIds.has(id))).map(d=>({
    ...d,
    visible_actions:d.actions.filter(a=>a.sources.length && a.sources.every(id=>visibleIds.has(id))),
    partial:d.source_ids.some(id=>!visibleIds.has(id))
  }));
}
export function contributionCounts(developments, actions) {
  return actions.map(action=>({
    ...action,
    human:developments.filter(d=>(d.visible_actions || d.actions).some(a=>a.kind===action.id && a.speaker==='human')).map(d=>d.id),
    assistant:developments.filter(d=>(d.visible_actions || d.actions).some(a=>a.kind===action.id && a.speaker==='assistant')).map(d=>d.id)
  }));
}
export function localThirds(records) {
  // Stable bins are assigned before filtering; no cross-thread ordering is inferred.
  const sorted=[...records].sort((a,b)=>Number(a.message.split('-').at(-1))-Number(b.message.split('-').at(-1)));
  const bins=PHASES.map((label,i)=>({id:i,label,records:[]}));
  sorted.forEach((record,i)=>bins[Math.min(2,Math.floor(i*3/sorted.length))].records.push(record));
  return bins;
}
export function featureSummary(records,dimensions,visibleIds) {
  const bins=localThirds(records);
  return dimensions.map(d=>({...d,bins:bins.map(bin=>{
    const visible=bin.records.filter(r=>visibleIds.has(r.message));
    const ids=visible.filter(r=>r.features.includes(d.id)).map(r=>r.message);
    return {id:bin.id,label:bin.label,numerator:ids.length,denominator:visible.length,source_ids:ids,
      full_ids:bin.records.map(r=>r.message),value:visible.length?ids.length/visible.length:null};
  })}));
}
function sourceButtons(ids) {
  return `<div class="source-buttons">${[...new Set(ids)].map(id=>`<button class="source-button" data-source="${esc(id)}">${esc(id)} ↗</button>`).join('')}</div>`;
}
let current=null, visible=new Set(), shown=[], selectedThread='F1';
function actionLabel(id) {return current?.development_analysis?.ledger.actions.find(a=>a.id===id)?.label || id;}
function actionCell(development,kind) {
  const entries=development.visible_actions.filter(a=>a.kind===kind);
  const roles=['human','assistant'].filter(role=>entries.some(a=>a.speaker===role));
  if(!roles.length)return '<span class="dev-empty" aria-label="No action coded in the visible evidence">—</span>';
  return `<button class="dev-role-cell ${roles.length===2?'both':roles[0]}" data-argument="${esc(development.id)}" data-argument-action="${esc(kind)}" aria-label="${esc(development.title+': '+actionLabel(kind)+'; '+roles.map(roleName).join(' and '))}">${roles.map(role=>`<span class="${role}">${role==='human'?'H':'AI'}</span>`).join('')}</button>`;
}
function argumentDetail(d, selectedKind=null) {
  if(!d)return '';
  const articleRows=d.article_sections ? [...d.article_sections] : [];
  if(!d.article_sections)for(const article of current.articles || [])for(const section of article.sections || [])if(section.source_ids?.some(id=>d.source_ids.includes(id)))articleRows.push(section.id);
  return `<p class="dev-kicker">${esc(d.id)} · ${esc(d.title)}</p><div class="dev-change-context"><div><span class="dev-detail-label">Earlier position</span><p>${esc(d.before)}</p></div><div><span class="dev-detail-label">Position reached</span><p>${esc(d.after)}</p></div></div><div class="dev-action-explanations">${d.actions.map(a=>`<div class="dev-action-explanation ${a.speaker} ${selectedKind===a.kind?'selected':''}"><p class="dev-detail-label">${roleName(a.speaker)} · ${esc(actionLabel(a.kind))}</p><p>${esc(a.rationale)}</p>${sourceButtons(a.sources)}</div>`).join('')}</div><p class="figure-note">${esc(Array.isArray(d.limits)?d.limits.join(' '):d.limits || '')}</p>${d.partial?'<p class="dev-filter-note">The explanation retains the whole development. Some context is outside the current filters; the matrix counts only actions whose supporting sources all remain visible.</p>':''}${articleRows.length?`<details class="dev-interpretation"><summary>${articleRows.length} article sections with an aligned source</summary><p class="figure-note">Direct source overlap identifies places to inspect, not ownership or a causal contribution score.</p>${sourceButtons(articleRows)}</details>`:''}`;
}
function contributionProfile(developments, actions) {
  const counts=contributionCounts(developments,actions),denominator=developments.length;
  return `<div class="figure-card dev-contribution-profile"><div class="figure-head"><h3>Who changes the argument?</h3><span class="metric-label">${denominator} visible argument developments</span></div><p class="figure-note">Each bar counts developments containing a documented contribution of that kind. One development can contain both human and AI work. Select a count to inspect every supporting development.</p><div class="dev-contribution-rows">${counts.map(row=>`<div class="dev-contribution-row"><div class="dev-contribution-label" title="${esc(row.description)}">${esc(row.label)}</div><div class="dev-contribution-tracks">${['human','assistant'].map(role=>`<button class="dev-contribution-track ${role}" data-contribution-kind="${esc(row.id)}" data-contribution-role="${role}" aria-label="${roleName(role)}: ${esc(row.label)}, ${row[role].length} of ${denominator} developments"><span class="dev-track-role">${role==='human'?'H':'AI'}</span><span class="dev-track"><span style="width:${denominator?row[role].length/denominator*100:0}%"></span></span><span class="dev-track-count">${row[role].length} / ${denominator}</span></button>`).join('')}</div></div>`).join('')}</div><div id="dev-contribution-selection" class="dev-contribution-selection" aria-live="polite"><p>Select a bar to see the developments behind it.</p></div><details class="dev-interpretation"><summary>What the unit changes</summary><p>A short intervention and a long reply each count once within a development and action category. This reduces the advantage of writing more text. It does not assign equal intellectual value to every development or calculate a share of authorship.</p><p>${esc(current.development_analysis.ledger.selection_rule || current.development_analysis.ledger.scope || '')}</p></details></div>`;
}
function strandCard(strand,developments,actions) {
  const rows=developments.filter(d=>d.strand===strand.id);
  return `<article class="dev-strand" data-strand="${esc(strand.id)}"><div class="figure-head"><h3>${esc(strand.title)}</h3><span class="metric-label">${rows.length} developments</span></div>${rows.length?`<div class="dev-chart-scroll"><table class="dev-contribution-matrix"><caption>H = human · AI = assistant · two colours = both contribute to this action</caption><thead><tr><th scope="col">What changes</th>${actions.map(a=>`<th scope="col" title="${esc(a.description)}">${esc(a.label)}</th>`).join('')}</tr></thead><tbody>${rows.map(d=>`<tr><th scope="row"><button data-argument="${esc(d.id)}">${esc(d.title)}</button></th>${actions.map(a=>`<td>${actionCell(d,a.id)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><div id="dev-argument-${esc(strand.id)}" class="dev-argument-detail" aria-live="polite">${argumentDetail(rows[0])}</div>`:'<p class="figure-note">No developments match these filters.</p>'}</article>`;
}
function recordDetail(record,dimensions,kind,selectedFeature=null) {
  if(!record)return '<p>No human excerpts match these filters.</p>';
  const features=selectedFeature?dimensions.filter(d=>d.id===selectedFeature):dimensions.filter(d=>record.features.includes(d.id));
  const message=current?.messages.find(m=>m.id===record.message);
  const adjacent=message?current.messages.filter(m=>m.thread===message.thread && m.speaker==='assistant' && Math.abs(m.position-message.position)===1):[];
  return `<p class="dev-kicker">${esc(record.message)} · ${kind==='engagement'?'Expressed involvement':'Question development'}</p>${features.length?features.map(d=>`<div class="dev-feature-evidence"><h4>${esc(d.label)}</h4><p class="figure-note">${esc(d.description)}</p>${record.features.includes(d.id)?`<blockquote>${esc(record.evidence[d.id])}</blockquote>`:'<p>No explicit evidence for this feature is annotated in the selected excerpt.</p>'}</div>`).join(''):'<p>No explicit feature in this rubric is annotated here. This does not make the turn unimportant.</p>'}${sourceButtons([record.message])}${adjacent.length?`<div class="dev-adjacent-context"><span class="dev-detail-label">Adjacent exchange</span>${sourceButtons(adjacent.map(m=>m.id))}</div>`:''}`;
}
function prevalenceChart(rows,kind) {
  return `<div class="dev-prevalence-grid">${rows.map(row=>`<article class="dev-prevalence-card"><h4 title="${esc(row.description)}">${esc(row.label)}</h4>${row.bins.map(bin=>`<button class="dev-prevalence-bin" data-feature-bin="${kind}:${esc(row.id)}:${bin.id}" aria-label="${esc(row.label)}, ${bin.label}: ${bin.numerator} of ${bin.denominator} visible excerpts"><span>${bin.label}</span><span class="dev-bin-track"><span style="width:${bin.value===null?0:bin.value*100}%"></span></span><strong>${bin.denominator?`${bin.numerator}/${bin.denominator}`:'—'}</strong></button>`).join('')}</article>`).join('')}</div>`;
}
function featureMatrix(records,dimensions,kind) {
  const bins=localThirds(records),ordered=bins.flatMap(b=>b.records);
  if(!ordered.length)return '<p>No coded excerpts are available for this thread.</p>';
  const starts=new Set(bins.filter(b=>b.records.length).map(b=>b.records[0].message));
  return `<div class="dev-chart-scroll"><table class="dev-feature-matrix ${kind}"><caption>Every eligible human excerpt in this thread · coloured cell = explicit evidence · pale cell = not coded · grey cell = filtered out</caption><thead><tr><th scope="col" rowspan="2">Observable feature</th>${bins.filter(b=>b.records.length).map(b=>`<th scope="colgroup" colspan="${b.records.length}">${b.label}</th>`).join('')}</tr><tr>${ordered.map(r=>`<th scope="col" class="${starts.has(r.message)?'third-start':''}"><button data-feature-record="${kind}:${esc(r.message)}" title="${esc(r.message)}" ${visible.has(r.message)?'':'disabled'}>${esc(r.message.split('-').at(-1))}</button></th>`).join('')}</tr></thead><tbody>${dimensions.map(d=>`<tr><th scope="row" title="${esc(d.description)}">${esc(d.label)}</th>${ordered.map(r=>`<td class="${starts.has(r.message)?'third-start':''}"><button class="dev-feature-tile ${r.features.includes(d.id)?'present':'absent'} ${visible.has(r.message)?'':'filtered'}" data-feature-record="${kind}:${esc(r.message)}" data-selected-feature="${esc(d.id)}" aria-label="${esc(r.message+': '+d.label+'; '+(visible.has(r.message)?(r.features.includes(d.id)?'explicit evidence':'not coded'):'filtered out'))}" ${visible.has(r.message)?'':'disabled'}>${visible.has(r.message)?(r.features.includes(d.id)?'●':'·'):'×'}</button></td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function featurePanel(kind,questions) {
  const engagement=kind==='engagement',dimensions=engagement?questions.engagement_dimensions:questions.dimensions;
  const records=(engagement?questions.engagement_records:questions.records).filter(r=>r.message.startsWith(selectedThread+'-'));
  const candidates=records.filter(r=>visible.has(r.message)), first=candidates.find(r=>r.features.length)||candidates[0];
  const title=engagement?'How involvement is expressed':'How the questions become specified';
  const note=engagement?'Interest, concern, persistence and project commitment can coexist. Concern may address endangered people, the inquiry or its public reception: open the quotation to see which. The marks record expressed involvement; they do not rate felt intensity.':'Follow mechanisms, criteria and connections in your own questions. Each feature is measured separately; a later turn need not contain more features than an earlier one.';
  return `<div class="figure-card dev-feature-panel ${kind}"><div class="figure-head"><h3>${title}</h3><span class="metric-label">${candidates.length} / ${records.length} human excerpts visible</span></div><p class="figure-note">${note}</p>${prevalenceChart(featureSummary(records,dimensions,visible),kind)}<p class="figure-note">Numerators count excerpts with the feature; denominators count visible excerpts in each third. Thirds are fixed from local source order and are not elapsed-time intervals.</p>${featureMatrix(records,dimensions,kind)}<div id="dev-${kind}-detail" class="dev-feature-detail" aria-live="polite">${recordDetail(first,dimensions,kind)}</div></div>`;
}
function learningDetail(e) {
  if(!e)return '';
  return `<p class="dev-kicker">${esc(e.evidence_type)}</p><h4>${esc(e.title)}</h4><p>${esc(e.interpretation)}</p><div class="dev-learning-chain"><div><span>Earlier context</span>${sourceButtons(e.earlier)}</div><div><span>Human evidence</span>${sourceButtons(e.human_evidence)}</div><div><span>Subsequent response</span>${sourceButtons(e.later)}</div></div><p class="figure-note">${esc(e.limits)}</p>`;
}
function renderLearning() {
  const root=document.getElementById('learning-evidence-content'), analysis=current?.development_analysis;
  if(!root || !analysis)return;
  const questions=analysis.questions;
  const threads=THREADS.filter(thread=>questions.records.some(r=>r.message.startsWith(thread+'-')));
  if(!threads.includes(selectedThread))selectedThread=threads[0];
  const evidence=current.development_evidence;
  root.innerHTML=`<div class="dev-learning-toolbar"><div><p class="dev-kicker">Question development and involvement</p><p>Compare changes within a conversation, then open the source behind any mark.</p></div><label for="dev-question-thread">Conversation<select id="dev-question-thread">${threads.map(thread=>`<option value="${thread}" ${thread===selectedThread?'selected':''}>${thread} · ${thread==='F1'?'Conversion, architecture and trust':thread==='F3'?'Confession and institutional roles':'Interpretation and source corrections'}</option>`).join('')}</select></label></div>${featurePanel('questions',questions)}${featurePanel('engagement',questions)}<details class="dev-interpretation dev-learning-examples"><summary>Inspect five examples of application, transfer and unresolved correction</summary><div class="dev-example-buttons">${(evidence?.learning_evidence || []).map(e=>`<button data-learning-record="${esc(e.id)}">${esc(e.title)}</button>`).join('')}</div><div id="learning-record-detail" class="dev-learning-detail" aria-live="polite">${learningDetail(evidence?.learning_evidence?.[0])}</div></details><details class="dev-interpretation"><summary>How to interpret development and involvement</summary><p>The opening questions already contain substantive reasoning. Increased specification can draw on existing knowledge as well as something learned in the conversation. These annotations record features expressed in selected excerpts; they do not infer unexpressed feelings, durable learning or what would have happened without AI.</p><p>The question-paths view adds a dated retrospective account and optional first-person reflections on particular moments. These complement the recorded expressions; they are not historical ratings reconstructed from wording.</p><ul>${(evidence?.methods_references || []).map(r=>`<li><a href="${esc(r.url)}" rel="noreferrer">${esc(r.title)}</a></li>`).join('')}</ul></details>`;
}
export function renderDevelopment(data,visibleIds) {
  const root=document.getElementById('development-evidence-content'),learning=document.getElementById('learning-evidence-content');
  if(!root||!learning)return;
  current=data;visible=visibleIds;
  const analysis=data.development_analysis;
  if(!analysis){root.innerHTML='<p>The argument-development analysis is not available in this data edition.</p>';learning.innerHTML='<p>The question-development analysis is not available in this data edition.</p>';return;}
  shown=visibleDevelopments(analysis.ledger.developments,visibleIds);
  const sourceIds=new Set(shown.flatMap(d=>d.source_ids.filter(id=>visibleIds.has(id))));
  root.innerHTML=`<p class="figure-note">The unit is a change to the argument: who introduces a relationship, specifies a criterion, connects knowledge, or revises the proposed answer? Three strands bring related developments together.</p><div class="dev-summary"><div><strong>${shown.length} / ${analysis.ledger.developments.length}</strong><span>Argument developments visible</span></div><div><strong>${sourceIds.size}</strong><span>Distinct supporting messages visible</span></div><div><strong>${analysis.strands.length}</strong><span>Connected thematic strands</span></div></div>${contributionProfile(shown,analysis.ledger.actions)}${analysis.strands.map(strand=>strandCard(strand,shown,analysis.ledger.actions)).join('')}<p class="figure-note">Source-linked interpretations remain open to review. Reused sources may support several distinct developments; these are selected analytical units, not independent experimental observations.</p>`;
  renderLearning();
}
function act(target) {
  if(!current?.development_analysis)return;
  const argument=target.closest('[data-argument]');
  if(argument){const d=shown.find(d=>d.id===argument.dataset.argument);if(d){document.getElementById('dev-argument-'+d.strand).innerHTML=argumentDetail(d,argument.dataset.argumentAction);document.querySelectorAll(`[data-strand="${d.strand}"] [data-argument]`).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.argument===d.id)));if(!argument.closest('[data-strand]'))document.getElementById('dev-argument-'+d.strand).scrollIntoView({block:'nearest'});}return;}
  const contribution=target.closest('[data-contribution-kind]');
  if(contribution){const kind=contribution.dataset.contributionKind,role=contribution.dataset.contributionRole,rows=shown.filter(d=>d.visible_actions.some(a=>a.kind===kind&&a.speaker===role));document.getElementById('dev-contribution-selection').innerHTML=`<p><strong>${roleName(role)} · ${esc(actionLabel(kind))}</strong> — ${rows.length} of ${shown.length} visible developments.</p><div class="dev-selected-developments">${rows.length?rows.map(d=>`<button data-argument="${esc(d.id)}" data-argument-action="${esc(kind)}">${esc(d.title)}</button>`).join(''):'<span>No supporting developments in the current selection.</span>'}</div>`;return;}
  const recordTarget=target.closest('[data-feature-record]');
  if(recordTarget){const [kind,id]=recordTarget.dataset.featureRecord.split(':'),q=current.development_analysis.questions,records=kind==='engagement'?q.engagement_records:q.records,dimensions=kind==='engagement'?q.engagement_dimensions:q.dimensions;document.getElementById('dev-'+kind+'-detail').innerHTML=recordDetail(records.find(r=>r.message===id),dimensions,kind,recordTarget.dataset.selectedFeature);return;}
  const binTarget=target.closest('[data-feature-bin]');
  if(binTarget){const [kind,feature,index]=binTarget.dataset.featureBin.split(':'),q=current.development_analysis.questions,records=(kind==='engagement'?q.engagement_records:q.records).filter(r=>r.message.startsWith(selectedThread+'-')),dimensions=kind==='engagement'?q.engagement_dimensions:q.dimensions,row=featureSummary(records,dimensions,visible).find(r=>r.id===feature),bin=row.bins[+index];document.getElementById('dev-'+kind+'-detail').innerHTML=`<p class="dev-kicker">${esc(selectedThread)} · ${esc(bin.label)}</p><h4>${esc(row.label)}</h4><p>${esc(row.description)}</p><p>${bin.numerator} of ${bin.denominator} visible excerpts contain explicit evidence.</p><div class="dev-selected-developments">${bin.source_ids.length?bin.source_ids.map(id=>`<button data-feature-record="${kind}:${esc(id)}" data-selected-feature="${esc(feature)}">${esc(id)}</button>`).join(''):'<span>No explicit evidence is annotated in these visible excerpts.</span>'}</div>`;return;}
  const learning=target.closest('[data-learning-record]');
  if(learning)document.getElementById('learning-record-detail').innerHTML=learningDetail(current.development_evidence.learning_evidence.find(e=>e.id===learning.dataset.learningRecord));
}
if(typeof document!=='undefined'){
  document.addEventListener('confession:render',event=>renderDevelopment(event.detail.data,new Set(event.detail.visibleIds)));
  document.addEventListener('click',event=>act(event.target));
  document.addEventListener('change',event=>{if(event.target.id==='dev-question-thread'){selectedThread=event.target.value;renderLearning();document.getElementById('dev-question-thread').focus();}});
}
