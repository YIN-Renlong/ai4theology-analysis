// Selected contributions, documented uptake and the pursuit of particular questions.
// The interface distinguishes textual evidence from the researcher's own self-report.
const E = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ROLES = ['human', 'assistant'];
const roleName = role => role === 'human' ? 'Human' : 'AI';
const P = value => Number.isFinite(value) ? `${Math.round(value * 100)}%` : '—';
const PURSUIT = [
  {id:'valuing',label:'Recognises value or depth'},
  {id:'concern',label:'Expresses concern or stakes'},
  {id:'return',label:'Returns to the question'},
  {id:'challenge',label:'Presses an unresolved problem'},
  {id:'source',label:'Brings a source or prior inquiry'},
  {id:'commitment',label:'Commits to further work'}
];
const RATING_FIELDS = [
  {id:'interest',label:'Interest',colour:'#245058'},
  {id:'absorption',label:'Absorption',colour:'#a7643b'},
  {id:'continuation',label:'Desire to continue',colour:'#6b7c4d'}
];
const STORAGE_KEY = 'ai4theology.confession.reflections.v1';

export function selectedContributions(contributions, visibleIds) {
  return contributions.filter(c => c.source_ids.length && c.source_ids.every(id => visibleIds.has(id)));
}

export function directionSummary(contributions, definitions) {
  const totals=Object.fromEntries(ROLES.map(role=>[role,contributions.filter(c=>c.speaker===role).length]));
  return definitions.map(d=>({...d,...Object.fromEntries(ROLES.map(role=>{
    const ids=contributions.filter(c=>c.speaker===role && c.direction_kinds.includes(d.id)).map(c=>c.id);
    return [role,{count:ids.length,total:totals[role],rate:totals[role]?ids.length/totals[role]:null,ids}];
  }))}));
}

export function uptakeSummary(contributions, definitions) {
  // Origin filters select the contributions; later interlocutor evidence remains context.
  // A hidden later reply therefore never turns a documented uptake into a failure.
  const eligible=contributions.filter(c=>c.followup.status==='observed');
  const coverage=Object.fromEntries(ROLES.map(role=>[role,{
    selected:contributions.filter(c=>c.speaker===role).length,
    observed:eligible.filter(c=>c.speaker===role).length,
    none:contributions.filter(c=>c.speaker===role && c.followup.status==='none_in_record').length,
    uncertain:contributions.filter(c=>c.speaker===role && c.followup.status==='uncertain').length
  }]));
  const rows=definitions.map(d=>({...d,...Object.fromEntries(ROLES.map(role=>{
    const ids=eligible.filter(c=>c.speaker===role && c.outcomes.some(o=>o.kind===d.id)).map(c=>c.id);
    return [role,{count:ids.length,total:coverage[role].observed,rate:coverage[role].observed?ids.length/coverage[role].observed:null,ids}];
  }))}));
  return {rows,coverage};
}

export function orderedPath(path, messages, visibleIds) {
  const byId=new Map(messages.map(m=>[m.id,m]));
  const seen=new Set();
  return [...path.events].sort((a,b)=>(byId.get(a.message)?.position ?? a.position)-(byId.get(b.message)?.position ?? b.position)).map(event=>{
    const message=byId.get(event.message), relationships=[...new Map(event.relationships.map(r=>[r.id,r])).values()];
    const newIds=relationships.filter(r=>!seen.has(r.id)).map(r=>r.id);
    relationships.forEach(r=>seen.add(r.id));
    return {...event,speaker:message?.speaker || event.speaker,position:message?.position ?? event.position,
      relationships,relationship_count:relationships.length,new_relationship_ids:newIds,
      visible:visibleIds.has(event.message)};
  });
}

export function pathSummary(events, articleLinks) {
  const shown=events.filter(e=>e.visible), humans=shown.filter(e=>e.speaker==='human');
  const returns=humans.filter(e=>e.pursuit.some(p=>p.kind==='return' || p.kind==='challenge'));
  const shownIds=new Set(shown.map(e=>e.id));
  return {events:shown.length,total_events:events.length,human_events:humans.length,
    relationships:new Set(shown.flatMap(e=>e.relationships.map(r=>r.id))).size,
    renewed_pursuit:returns.length,
    returns_with_new_relationship:returns.filter(e=>e.new_relationship_ids.length).length,
    article_sections:new Set(articleLinks.filter(l=>l.event_ids.some(id=>shownIds.has(id))).map(l=>l.section_id)).size};
}

export function validReflection(record, path, events) {
  if(!record || typeof record!=='object' || Array.isArray(record))return false;
  const allowed=new Set(['path_id','event_id','message','recorded_at','interest','absorption','continuation','note']);
  if(Object.keys(record).some(k=>!allowed.has(k)))return false;
  const event=events.find(e=>e.id===record.event_id);
  if(record.path_id!==path.id || !event || record.message!==event.message)return false;
  if(typeof record.note!=='string' || record.note.length>4000)return false;
  if(typeof record.recorded_at!=='string' || !Number.isFinite(Date.parse(record.recorded_at)))return false;
  return RATING_FIELDS.every(f=>record[f.id]===null || (Number.isInteger(record[f.id]) && record[f.id]>=1 && record[f.id]<=5));
}

export function reflectionSeries(records, events, field) {
  return events.map((event,index)=>{
    const r=records.find(r=>r.event_id===event.id);
    return {event_id:event.id,message:event.message,index,value:r?.[field] ?? null};
  });
}

let current=null, visibleIds=new Set(), selected=[], selectedPathId=null, selectedEventId=null;
let directionMode='count', uptakeMode='rate', contributionSelection=null;
let reflections=[], reflectionLoaded=false, storageMessage='';

function sourceButtons(ids) {
  return `<div class="source-buttons">${[...new Set(ids)].map(id=>`<button class="source-button" data-source="${E(id)}">${E(id)} ↗</button>`).join('')}</div>`;
}
function definition(kind,id) {
  const list=kind==='direction'?current.inquiry_analysis.direction_kinds:current.inquiry_analysis.outcome_kinds;
  const found=list.find(d=>d.id===id);
  return found && id==='revision'?{...found,label:'Prompts a revision by the other participant'}:found;
}
function sourcesOutside(ids) {return ids.some(id=>!visibleIds.has(id));}
function comparisonRows(rows,kind,mode) {
  const maximum=Math.max(1,...rows.flatMap(r=>ROLES.map(role=>r[role].count)));
  return `<div class="inq-compare-rows">${rows.map(row=>`<div class="inq-compare-row"><div class="inq-row-label" title="${E(row.description)}">${E(row.label)}</div><div class="inq-paired-tracks">${ROLES.map(role=>{
    const value=row[role], width=mode==='rate'?(value.rate===null?0:value.rate*100):value.count/maximum*100;
    return `<button class="inq-compare-track ${role}" data-inquiry-bar="${kind}:${E(row.id)}:${role}" aria-label="${roleName(role)}: ${E(row.label)}, ${value.count} of ${value.total} selected contributions"><span>${role==='human'?'H':'AI'}</span><span class="inq-bar-track"><span style="width:${width}%"></span></span><strong>${mode==='rate'?P(value.rate):value.count}<small>${value.count}/${value.total}</small></strong></button>`;
  }).join('')}</div></div>`).join('')}</div>`;
}
function comparisonFigure(kind,rows,coverage=null) {
  const direction=kind==='direction', mode=direction?directionMode:uptakeMode;
  const title=direction?'Who opens or redirects the inquiry?':'Which contributions are subsequently developed?';
  const note=direction?'Count substantive moves within the selected contribution inventory. A new direction can be stated as a question; later naming is a different contribution.':'Follow a contribution into the other participant’s response. A reply alone is not uptake. Outcomes can overlap; acceptance is not proof of correctness.';
  return `<article class="figure-card inq-comparison"><div class="figure-head"><h3>${title}</h3></div><p class="figure-note">${note}</p><div class="inq-mode" role="group" aria-label="${direction?'Direction':'Uptake'} chart measure"><button data-inquiry-mode="${kind}:count" aria-pressed="${mode==='count'}">Counts</button><button data-inquiry-mode="${kind}:rate" aria-pressed="${mode==='rate'}">Share of eligible contributions</button></div>${comparisonRows(rows,kind,mode)}${coverage?`<div class="inq-followup-coverage">${ROLES.map(role=>`<p><strong>${roleName(role)}</strong> · ${coverage[role].observed}/${coverage[role].selected} have an observed follow-up opportunity; ${coverage[role].none} have none in this record; ${coverage[role].uncertain} remain uncertain.</p>`).join('')}</div><p class="figure-note">Rates use only contributions with an observed follow-up opportunity. Filters select the originating contributions; later counterpart evidence stays available as context.</p><p class="figure-note">Dialogue roles affect these rates: AI replies usually address prompts, while human replies may redirect the inquiry. Rates describe documented use, not intellectual value.</p>`:'<p class="figure-note">Shares use the selected contributions by that speaker. Categories can overlap. Counts measure documented initiative, not originality beyond this archive.</p>'}</article>`;
}
function contributionDetail(c) {
  if(!c)return '<p>Select a contribution to inspect the originating proposition and what follows.</p>';
  return `<div class="inq-detail-title"><span class="inq-kicker">${E(c.id)} · ${roleName(c.speaker)}</span><h4>${E(c.label)}</h4></div><p>${E(c.proposition)}</p><div class="inq-evidence-quotes">${c.evidence.map(e=>`<blockquote>${E(e.quote)}</blockquote>${sourceButtons([e.source])}`).join('')}</div>${c.context_sources.length?`<details><summary>Preceding or shared context</summary>${sourceButtons(c.context_sources)}</details>`:''}<h5>Subsequent response</h5><p>${E(c.followup.rationale)}</p>${sourceButtons(c.followup.source_ids)}${c.outcomes.map(o=>`<div class="inq-outcome"><strong>${E(definition('uptake',o.kind)?.label || o.kind)}</strong><p>${E(o.rationale)}</p>${sourceButtons(o.source_ids)}</div>`).join('')}${c.article_links.length?`<h5>In the article</h5>${c.article_links.map(l=>`<p><strong>${E(l.relationship)}</strong> · ${E(l.rationale)}</p>${sourceButtons([l.section_id])}`).join('')}`:''}${sourcesOutside([...c.context_sources,...c.followup.source_ids,...c.outcomes.flatMap(o=>o.source_ids)])?'<p class="inq-context-note">Some later or preceding context lies outside the current message filters. It remains visible here to preserve the documented relationship.</p>':''}<p class="figure-note">${E(c.limits)}</p>`;
}
function renderComparisonSelection() {
  const root=document.getElementById('inq-comparison-selection');if(!root)return;
  if(!contributionSelection){root.innerHTML='<p>Select a bar to inspect its contributing cases.</p>';return;}
  const [kind,id,role]=contributionSelection.split(':'),label=definition(kind,id)?.label || id;
  const rows=selected.filter(c=>c.speaker===role && (kind==='direction'?c.direction_kinds.includes(id):c.followup.status==='observed'&&c.outcomes.some(o=>o.kind===id)));
  root.innerHTML=`<p class="inq-kicker">${roleName(role)} · ${E(label)} · ${rows.length} contributions</p><div class="inq-case-buttons">${rows.length?rows.map(c=>`<button data-inquiry-contribution="${E(c.id)}">${E(c.id)} · ${E(c.label)}</button>`).join(''):'<span>No contributing cases in this selection.</span>'}</div><div id="inq-contribution-detail" aria-live="polite">${contributionDetail(rows[0])}</div>`;
}
function renderComparisons() {
  const root=document.getElementById('inquiry-comparison-content'),a=current?.inquiry_analysis;
  if(!root || !a)return;
  selected=selectedContributions(a.contributions,visibleIds);
  const uptake=uptakeSummary(selected,a.outcome_kinds.map(d=>definition('uptake',d.id)));
  root.innerHTML=`<p class="figure-note">${selected.length} of ${a.contributions.length} selected substantive contributions match the source filters. The inventory includes both speakers and is open to review; it is not a complete allocation of intellectual credit.</p><div class="inq-comparison-grid">${comparisonFigure('direction',directionSummary(selected,a.direction_kinds))}${comparisonFigure('uptake',uptake.rows,uptake.coverage)}</div><div id="inq-comparison-selection" class="inq-detail" aria-live="polite"></div><details class="inq-method"><summary>Selection and counting</summary><p>${E(a.selection_rule)}</p><p>Each contribution counts once per category, even when it has several sources or subsequent responses. A contribution can develop another participant’s earlier suggestion; the evidence panel preserves that context.</p><ul>${a.limitations.map(x=>`<li>${E(x)}</li>`).join('')}</ul></details>`;
  renderComparisonSelection();
}

function currentPath() {return current?.inquiry_analysis.paths.find(p=>p.id===selectedPathId);}
function pathEvents() {const p=currentPath();return p?orderedPath(p,current.messages,visibleIds):[];}
function eventDetail(event,path) {
  if(!event)return '<p>Select a question state to inspect its evidence.</p>';
  const incoming=path.links.filter(l=>l.target===event.id), lookup=new Map(path.events.map(e=>[e.id,e]));
  return `<p class="inq-kicker">${E(event.message)} · ${roleName(event.speaker)} · ${E(event.label)}</p><h4>${E(event.state)}</h4>${sourceButtons([event.message])}${!event.visible?'<p class="inq-context-note">This event lies outside the current filters; its place in the question’s development has been retained.</p>':''}${event.relationships.length?`<h5>${event.relationships.length} explicit conceptual ${event.relationships.length===1?'relationship':'relationships'}</h5>${event.relationships.map(r=>`<div class="inq-relation-evidence"><strong>${E(r.label)}</strong>${event.new_relationship_ids.includes(r.id)?'<span class="inq-new-tag">First in this selected path</span>':'<span class="inq-return-tag">Revisited</span>'}<blockquote>${E(r.quote)}</blockquote></div>`).join('')}`:'<p>No explicit conceptual relationship is annotated in this event; it can still contribute a question or decision.</p>'}${event.pursuit.length?`<h5>Expressed involvement and pursuit</h5>${event.pursuit.map(p=>`<div class="inq-relation-evidence"><strong>${E(PURSUIT.find(x=>x.id===p.kind)?.label || p.kind)}</strong><blockquote>${E(p.quote)}</blockquote><p>${E(p.rationale)}</p></div>`).join('')}`:''}${incoming.length?`<h5>How this connects</h5>${incoming.map(l=>`<p><strong>${E(l.kind)}</strong> · ${E(l.rationale)}</p>${sourceButtons([lookup.get(l.source)?.message].filter(Boolean))}`).join('')}`:''}`;
}
function pathGraph(path,events) {
  const rowHeight=108,height=events.length*rowHeight+20,byId=new Map(events.map((e,i)=>[e.id,{...e,index:i}]));
  const max=Math.max(1,...events.map(e=>e.relationship_count));
  const edges=path.links.map((l,i)=>{
    const from=byId.get(l.source),to=byId.get(l.target);if(!from||!to)return '';
    const y1=from.index*rowHeight+42,y2=to.index*rowHeight+42,bend=22+(i%4)*20;
    return `<path d="M 116 ${y1} C ${bend} ${y1}, ${bend} ${y2}, 116 ${y2}" class="inq-path-edge ${E(l.kind)} ${!from.visible||!to.visible?'muted':''}" marker-end="url(#inq-arrow-${E(path.id)})" role="button" tabindex="0" data-inquiry-link="${i}" aria-label="${E(from.message+' to '+to.message+': '+l.kind+'. '+l.rationale)}"><title>${E(l.rationale)}</title></path>`;
  }).join('');
  return `<div class="inq-graph-scroll"><div class="inq-path-graph" style="height:${height}px"><svg class="inq-edge-layer" width="125" height="${height}" viewBox="0 0 125 ${height}" aria-label="Documented relationships between selected question states"><defs><marker id="inq-arrow-${E(path.id)}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L8 4 L0 8 z" fill="#819c9a"/></marker></defs>${edges}</svg>${events.map((event,i)=>`<button class="inq-state-node ${event.speaker} ${event.visible?'':'filtered'} ${event.id===selectedEventId?'selected':''}" data-inquiry-event="${E(event.id)}" style="top:${i*rowHeight}px" aria-pressed="${event.id===selectedEventId}"><span class="inq-state-id">${E(event.message)} · ${event.speaker==='human'?'H':'AI'}${event.visible?'':' · filtered'}</span><span class="inq-state-label">${E(event.label)}</span><span class="inq-state-count"><span class="inq-state-bar"><span style="width:${event.relationship_count/max*100}%"></span></span><strong>${event.relationship_count}</strong><small>relations</small></span></button>`).join('')}</div></div><p class="figure-note">Selected states follow local message order. Curves show documented developments, returns and revisions. Bar lengths count distinct explicit relationships in that event; they are not a quality or learning score.</p>`;
}
function pursuitMatrix(events) {
  return `<div class="inq-table-scroll"><table class="inq-pursuit-matrix"><caption>Expressed involvement around this question · select a mark for its exact wording</caption><thead><tr><th scope="col">What the contribution does</th>${events.map(e=>`<th scope="col"><button data-inquiry-event="${E(e.id)}" title="${E(e.message+' · '+e.label)}">${E(e.message.split('-').at(-1))}<small>${e.speaker==='human'?'H':'AI'}</small></button></th>`).join('')}</tr></thead><tbody>${PURSUIT.map(d=>`<tr><th scope="row">${E(d.label)}</th>${events.map(e=>{const yes=e.pursuit.some(p=>p.kind===d.id);return `<td><button class="inq-pursuit-cell ${yes?'present '+e.speaker:'absent'} ${e.visible?'':'filtered'}" data-inquiry-event="${E(e.id)}" data-inquiry-pursuit="${d.id}" aria-label="${E(e.message+': '+d.label+'; '+(yes?'explicit evidence':'not annotated')+(e.visible?'':'; outside filter'))}">${e.visible?(yes?'●':'·'):'×'}</button></td>`;}).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function articleMatrix(path,events) {
  const sections=[...new Set(path.article_links.map(l=>l.section_id))],sectionIndex=new Map(current.articles.flatMap(a=>a.sections).map(s=>[s.id,s]));
  if(!sections.length)return '<p>No article connection is annotated for this path.</p>';
  return `<div class="inq-table-scroll"><table class="inq-article-matrix"><caption>Question states × article sections · Q question · C criterion · O objection · P proposal · A claim</caption><thead><tr><th scope="col">Question state</th>${sections.map(id=>`<th scope="col"><button data-source="${E(id)}" title="${E(sectionIndex.get(id)?.title || id)}">${E(id)}</button></th>`).join('')}</tr></thead><tbody>${events.map(e=>`<tr><th scope="row"><button data-inquiry-event="${E(e.id)}">${E(e.message)}<small>${E(e.label)}</small></button></th>${sections.map(section=>{const links=path.article_links.filter(l=>l.section_id===section && l.event_ids.includes(e.id));return `<td>${links.length?`<button class="inq-article-cell ${e.speaker} ${e.visible?'':'filtered'}" data-inquiry-alignment="${E(e.id)}:${E(section)}" aria-label="${E(e.message+' to '+section+': '+links.map(l=>l.role).join(', '))}">${[...new Set(links.map(l=>({question:'Q',criterion:'C',objection:'O',proposal:'P',claim:'A'}[l.role] || '?')))].join(' ')}</button>`:'<span class="inq-empty">—</span>'}</td>`;}).join('')}</tr>`).join('')}</tbody></table></div><p class="figure-note">Connections identify the role a question or contribution plays in the article. Retention does not establish sole authorship or intellectual quality.</p><div id="inq-alignment-detail" class="inq-detail" aria-live="polite"><p>Select a connected cell to inspect its interpretation and article passage.</p></div>`;
}
function loadReflections() {
  if(reflectionLoaded)return;reflectionLoaded=true;
  try {
    const raw=JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if(!Array.isArray(raw))throw new Error('invalid data');
    reflections=raw.filter(r=>{const p=current.inquiry_analysis.paths.find(p=>p.id===r.path_id);return p&&validReflection(r,p,p.events);});
    if(reflections.length!==raw.length)storageMessage='Some saved entries no longer match this source edition and have not been plotted.';
  } catch {reflections=[];storageMessage='Saved reflections could not be read. You can still enter and export a new reflection.';}
}
function ratingPlot(records,events) {
  const present=records.some(r=>RATING_FIELDS.some(f=>r[f.id]!==null));
  if(!present)return '<div class="inq-rating-empty"><p>No first-person ratings have been entered for this path.</p><p>The historical record is shown above. Your own retrospective ratings can add how absorbed, interested or motivated you remember feeling, without assigning those feelings from the text.</p></div>';
  const w=740,h=240,left=44,right=20,top=22,bottom=40,x=i=>left+(events.length>1?i/(events.length-1):.5)*(w-left-right),y=value=>h-bottom-(value-1)/4*(h-top-bottom);
  return `<div class="inq-table-scroll"><svg class="inq-rating-plot" viewBox="0 0 ${w} ${h}" role="img" aria-label="Researcher-entered retrospective ratings by selected source event"><g>${[1,2,3,4,5].map(v=>`<line x1="${left}" x2="${w-right}" y1="${y(v)}" y2="${y(v)}" stroke="#dce2d8"/><text x="${left-12}" y="${y(v)+4}" text-anchor="end">${v}</text>`).join('')}${events.map((e,i)=>`<text x="${x(i)}" y="${h-15}" text-anchor="middle">${E(e.message.split('-').at(-1))}</text>`).join('')}${RATING_FIELDS.map(f=>{
    const series=reflectionSeries(records,events,f.id);
    // Only neighbouring observed event ratings are joined. Missing ratings remain gaps.
    const lines=series.slice(1).map((p,i)=>p.value!==null&&series[i].value!==null?`<line x1="${x(i)}" y1="${y(series[i].value)}" x2="${x(i+1)}" y2="${y(p.value)}" stroke="${f.colour}" stroke-width="1.5"/>`:'').join('');
    return lines+series.filter(p=>p.value!==null).map(p=>`<circle cx="${x(p.index)+(f.id==='interest'?-3:f.id==='continuation'?3:0)}" cy="${y(p.value)}" r="4.5" fill="${f.colour}"><title>${E(p.message+' · '+f.label+': '+p.value)}</title></circle>`).join('');
  }).join('')}</g></svg></div><div class="inq-rating-legend">${RATING_FIELDS.map(f=>`<span><i style="background:${f.colour}"></i>${f.label}</span>`).join('')}</div><p class="figure-note">Self-reported retrospective ratings · 1 low to 5 high. Missing values remain gaps. This is your account, separate from the historical coding above.</p>`;
}
function reflectionPanel(path,events) {
  loadReflections();
  const r=current.inquiry_analysis.retrospective,records=reflections.filter(r=>r.path_id===path.id),event=events.find(e=>e.id===selectedEventId)||events[0],saved=records.find(r=>r.event_id===event?.id);
  return `<section class="inq-reflection"><div class="figure-head"><h3>The researcher's account of involvement</h3></div><div class="inq-retrospective"><p class="inq-kicker">${E(r.status)} · ${E(r.recorded_date)} · paraphrase</p><p>${E(r.text)}</p><p class="figure-note">This later account concerns the overall experience; it does not assign a historical intensity to each message.</p></div><details id="inq-reflection-editor"><summary>Add your own retrospective ratings and reflections</summary><p class="figure-note">Optional research notes, saved only in this browser when you select Save. Nothing is uploaded or added to the public dataset. Leave any rating blank when you cannot recall it; export a copy to retain your notes.</p><div id="inq-reflection-plot">${ratingPlot(records,events)}</div><form id="inq-reflection-form"><label>Source event<select name="event_id">${events.map(e=>`<option value="${E(e.id)}" ${e.id===event?.id?'selected':''}>${E(e.message+' · '+e.label)}</option>`).join('')}</select></label><div class="inq-rating-fields">${RATING_FIELDS.map(f=>`<label>${f.label}<select name="${f.id}"><option value="">Not rated / cannot recall</option>${[1,2,3,4,5].map(v=>`<option value="${v}" ${saved?.[f.id]===v?'selected':''}>${v}${v===1?' · low':v===5?' · high':''}</option>`).join('')}</select></label>`).join('')}</div><label>What do you remember, and what in the exchange mattered?<textarea name="note" rows="4" maxlength="4000" placeholder="Describe your experience and any uncertainty in the recollection.">${E(saved?.note || '')}</textarea></label><div class="inq-reflection-actions"><button type="submit">Save reflection in this browser</button><button type="button" data-inquiry-reflection="remove">Remove this saved entry</button><button type="button" data-inquiry-reflection="export">Export all reflections · JSON</button></div><p id="inq-reflection-status" class="figure-note" role="status">${E(storageMessage || (saved?'This event has a saved retrospective entry.':'No entry is saved for this event.'))}</p></form></details></section>`;
}
function renderPath() {
  const root=document.getElementById('inquiry-path-content'),a=current?.inquiry_analysis;
  if(!root || !a)return;
  if(!a.paths.some(p=>p.id===selectedPathId))selectedPathId=a.paths[0]?.id;
  const path=currentPath();if(!path){root.innerHTML='<p>No question paths are available in this edition.</p>';return;}
  const events=pathEvents();if(!events.some(e=>e.id===selectedEventId))selectedEventId=events.find(e=>e.visible)?.id || events[0]?.id;
  const stats=pathSummary(events,path.article_links);
  root.innerHTML=`<div class="inq-path-toolbar"><p>Follow one question through new distinctions, unresolved demands and a decision to pursue it further.</p><label for="inq-path-select">Question path<select id="inq-path-select">${a.paths.map(p=>`<option value="${E(p.id)}" ${p.id===selectedPathId?'selected':''}>${E(p.thread+' · '+p.title)}</option>`).join('')}</select></label></div><div class="inq-path-intro"><h3>${E(path.title)}</h3><p>${E(path.summary)}</p></div><div class="inq-path-metrics"><div><strong>${stats.events}/${stats.total_events}</strong><span>Selected events visible</span></div><div><strong>${stats.relationships}</strong><span>Distinct relationships in visible events</span></div><div><strong>${stats.renewed_pursuit}</strong><span>Human returns or challenges</span></div><div><strong>${stats.article_sections}</strong><span>Article sections linked</span></div></div><div class="figure-card"><div class="figure-head"><h3>How a question develops</h3><span class="metric-label">${E(path.thread)} · local source order</span></div>${pathGraph(path,events)}<div id="inq-event-detail" class="inq-detail" aria-live="polite">${eventDetail(events.find(e=>e.id===selectedEventId),path)}</div></div><div class="figure-card"><div class="figure-head"><h3>How pursuit becomes sustained</h3></div><p class="figure-note">Examine where a concern is renewed, a source is brought in or the inquiry becomes a research commitment. Interest can coexist with concern and disagreement.</p>${pursuitMatrix(events)}<p class="figure-note">${stats.returns_with_new_relationship} of ${stats.renewed_pursuit} visible human returns or challenges articulate a relationship not previously stated in this selected path. This records elaboration, not emotional intensity.</p></div><div class="figure-card"><div class="figure-head"><h3>How the inquiry enters the article</h3></div>${articleMatrix(path,events)}</div>${reflectionPanel(path,events)}`;
}

export function renderInquiry(data, visible) {
  current=data;visibleIds=visible;
  for(const id of ['inquiry-comparison-content','inquiry-path-content']){
    const root=document.getElementById(id);
    if(root && !data.inquiry_analysis)root.innerHTML='<p>This analysis is not available in the loaded data edition.</p>';
  }
  if(!data.inquiry_analysis)return;
  renderComparisons();renderPath();
}
function persistReflections(message) {
  storageMessage=message;
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify(reflections));}
  catch{storageMessage='This browser could not save the entry. It remains available in this page; export it before leaving.';}
}
function showReflectionStatus() {
  const status=document.getElementById('inq-reflection-status');if(status)status.textContent=storageMessage;
  const plot=document.getElementById('inq-reflection-plot');if(plot)plot.innerHTML=ratingPlot(reflections.filter(r=>r.path_id===selectedPathId),pathEvents());
}
function populateReflection(eventId) {
  const form=document.getElementById('inq-reflection-form'),r=reflections.find(r=>r.path_id===selectedPathId&&r.event_id===eventId);
  if(!form)return;
  RATING_FIELDS.forEach(f=>form.elements[f.id].value=r?.[f.id] ?? '');form.elements.note.value=r?.note || '';
  storageMessage=r?'This event has a saved retrospective entry.':'No entry is saved for this event.';showReflectionStatus();
}
function act(target) {
  if(!current?.inquiry_analysis || !target?.closest)return;
  const mode=target.closest('[data-inquiry-mode]');
  if(mode){const [kind,value]=mode.dataset.inquiryMode.split(':');if(kind==='direction')directionMode=value;else uptakeMode=value;renderComparisons();return;}
  const bar=target.closest('[data-inquiry-bar]');
  if(bar){contributionSelection=bar.dataset.inquiryBar;renderComparisonSelection();return;}
  const contribution=target.closest('[data-inquiry-contribution]');
  if(contribution){const c=selected.find(c=>c.id===contribution.dataset.inquiryContribution);document.getElementById('inq-contribution-detail').innerHTML=contributionDetail(c);return;}
  const eventButton=target.closest('[data-inquiry-event]');
  if(eventButton){selectedEventId=eventButton.dataset.inquiryEvent;const path=currentPath(),event=pathEvents().find(e=>e.id===selectedEventId);document.getElementById('inq-event-detail').innerHTML=eventDetail(event,path);document.querySelectorAll('.inq-state-node').forEach(el=>{el.classList.toggle('selected',el.dataset.inquiryEvent===selectedEventId);el.setAttribute('aria-pressed',String(el.dataset.inquiryEvent===selectedEventId));});return;}
  const link=target.closest('[data-inquiry-link]');
  if(link){const path=currentPath(),l=path.links[+link.dataset.inquiryLink],events=pathEvents(),from=events.find(e=>e.id===l.source),to=events.find(e=>e.id===l.target);document.getElementById('inq-event-detail').innerHTML=`<p class="inq-kicker">${E(l.kind)} · ${E(from.message)} → ${E(to.message)}</p><h4>${E(l.rationale)}</h4>${sourceButtons([from.message,to.message])}<div class="inq-case-buttons"><button data-inquiry-event="${E(from.id)}">Inspect earlier state</button><button data-inquiry-event="${E(to.id)}">Inspect later state</button></div>`;return;}
  const alignment=target.closest('[data-inquiry-alignment]');
  if(alignment){const [eventId,sectionId]=alignment.dataset.inquiryAlignment.split(':'),path=currentPath(),event=pathEvents().find(e=>e.id===eventId),links=path.article_links.filter(l=>l.section_id===sectionId&&l.event_ids.includes(eventId));document.getElementById('inq-alignment-detail').innerHTML=`<p class="inq-kicker">${E(event.message)} → ${E(sectionId)}</p>${links.map(l=>`<p><strong>${E(l.role)}</strong> · ${E(l.rationale)}</p>`).join('')}${sourceButtons([event.message,sectionId])}`;return;}
  const action=target.closest('[data-inquiry-reflection]');
  if(action){const form=document.getElementById('inq-reflection-form');
    if(action.dataset.inquiryReflection==='remove'){reflections=reflections.filter(r=>!(r.path_id===selectedPathId&&r.event_id===form.elements.event_id.value));persistReflections('The selected saved entry has been removed.');populateReflection(form.elements.event_id.value);return;}
    if(action.dataset.inquiryReflection==='export'){
      const blob=new Blob([JSON.stringify({schema_version:1,source:'researcher-entered retrospective reflections',exported_at:new Date().toISOString(),ratings:{range:[1,5],missing:null},records:reflections},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='confession-retrospective-reflections.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);storageMessage=`Exported ${reflections.length} saved reflections. No upload occurred.`;showReflectionStatus();
    }
  }
}
if(typeof document!=='undefined'){
  document.addEventListener('confession:render',e=>renderInquiry(e.detail.data,new Set(e.detail.visibleIds)));
  document.addEventListener('click',e=>act(e.target));
  document.addEventListener('keydown',e=>{
    if((e.key==='Enter'||e.key===' ') && e.target.closest?.('[data-inquiry-link]')){
      e.preventDefault();act(e.target);
    }
  });
  document.addEventListener('change',e=>{
    if(e.target.id==='inq-path-select'){selectedPathId=e.target.value;selectedEventId=null;renderPath();document.getElementById('inq-path-select').focus();}
    else if(e.target.matches('#inq-reflection-form select[name="event_id"]'))populateReflection(e.target.value);
  });
  document.addEventListener('submit',e=>{
    if(e.target.id!=='inq-reflection-form')return;e.preventDefault();
    const form=e.target,path=currentPath(),event=path.events.find(x=>x.id===form.elements.event_id.value);
    const record={path_id:path.id,event_id:event.id,message:event.message,recorded_at:new Date().toISOString(),note:form.elements.note.value.trim(),...Object.fromEntries(RATING_FIELDS.map(f=>[f.id,form.elements[f.id].value?+form.elements[f.id].value:null]))};
    if(!record.note&&!RATING_FIELDS.some(f=>record[f.id]!==null)){storageMessage='Add a note or a rating before saving; unknown ratings can remain blank.';showReflectionStatus();return;}
    if(!validReflection(record,path,path.events)){storageMessage='This entry could not be saved because it does not match the selected source event.';showReflectionStatus();return;}
    reflections=reflections.filter(r=>!(r.path_id===path.id&&r.event_id===event.id));reflections.push(record);persistReflections('Saved in this browser. Export a copy if you wish to retain it elsewhere.');showReflectionStatus();
  });
}
