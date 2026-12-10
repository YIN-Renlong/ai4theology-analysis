// Source-linked development views. The supplied interpretations remain distinct
// from computed counts; positions never become a learning or emotion score.
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const roleName = role => role === 'human' ? 'Human' : 'AI';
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
function sourceButtons(ids) {
  return `<div class="source-buttons">${[...new Set(ids)].map(id=>`<button class="source-button" data-source="${esc(id)}">${esc(id)} ↗</button>`).join('')}</div>`;
}
function eventDetail(t,index) {
  const e=t.events[index]; if(!e)return '';
  return `<p class="dev-kicker">${esc(e.message)} · ${roleName(e.speaker)} · ${esc(e.kind)}</p><h4>${esc(e.state)}</h4><p>${esc(e.contribution)}</p>${sourceButtons([e.message])}`;
}
function trajectoryGraphic(t) {
  const gap=122,left=65,width=Math.max(620,left+gap*(t.events.length-1)+65),height=190;
  const xy=t.events.map((e,i)=>({x:left+i*gap,y:e.speaker==='human'?45:104}));
  let svg=`<svg viewBox="0 0 ${width} ${height}" style="min-width:${width}px" role="group" aria-label="${esc(t.title)}: selected human and AI contributions"><title>${esc(t.question)}</title><text x="8" y="49" class="dev-axis">H</text><text x="8" y="108" class="dev-axis">AI</text><line x1="35" x2="${width-15}" y1="45" y2="45" class="dev-guide"/><line x1="35" x2="${width-15}" y1="104" y2="104" class="dev-guide"/>`;
  xy.forEach((p,i)=>{
    if(i){const prev=xy[i-1];svg+=`<path d="M ${prev.x} ${prev.y} C ${prev.x+53} ${prev.y} ${p.x-53} ${p.y} ${p.x} ${p.y}" class="dev-sequence"/>`;}
    const e=t.events[i];
    svg+=`<g role="button" tabindex="0" data-development-event="${esc(t.id)}:${i}" aria-label="${esc(e.message+' '+roleName(e.speaker)+': '+e.state)}"><title>${esc(e.kind+': '+e.contribution)}</title><circle cx="${p.x}" cy="${p.y}" r="18" class="dev-node ${e.speaker}"/><text x="${p.x}" y="${p.y+4}" text-anchor="middle" class="dev-node-number">${i+1}</text><text x="${p.x}" y="145" text-anchor="middle" class="dev-id">${esc(e.message)}</text><text x="${p.x}" y="163" text-anchor="middle" class="dev-kind">${esc(e.kind.length>20?e.kind.slice(0,19)+'…':e.kind)}</text></g>`;
  });
  return svg+'</svg>';
}
function trajectoryCard(t) {
  const n=eventCounts(t.events), articles=t.stats?.article_section_ids || [];
  return `<article class="dev-trajectory" data-trajectory="${esc(t.id)}"><div class="dev-card-head"><div><p class="dev-kicker">${esc(t.id)} · ${t.events.length}/${t.total_events} selected events</p><h3>${esc(t.title)}</h3><p>${esc(t.question)}</p></div><div class="dev-role-counts" aria-label="Events in this selected trail"><span class="human">${n.human} H</span><span class="assistant">${n.assistant} AI</span></div></div>${t.partial?'<p class="dev-filter-note">Filters show only part of this trail. Connecting curves show displayed order; they do not replace omitted exchanges.</p>':''}<div class="dev-chart-scroll">${trajectoryGraphic(t)}</div><div id="dev-detail-${esc(t.id)}" class="dev-event-detail" aria-live="polite">${eventDetail(t,0)}</div><p class="dev-outcome"><strong>Position reached:</strong> ${esc(t.end_status)}</p><details class="dev-interpretation"><summary>Interpretation and article connections</summary><p>${esc(t.interpretation)}</p><p>${esc(t.theological_connection)}</p>${t.cross_thread_note?`<p>${esc(t.cross_thread_note)}</p>`:''}<p>${esc(t.limits.join(' '))}</p><p>${articles.length} linked article sections in the complete selected trail. Links identify documented antecedents, not shares of authorship.</p>${sourceButtons(articles)}</details></article>`;
}
function learningDetail(e) {
  if(!e)return '';
  return `<p class="dev-kicker">${esc(e.evidence_type)}</p><h4>${esc(e.title)}</h4><p>${esc(e.interpretation)}</p><div class="dev-learning-chain"><div><span>Earlier context</span>${sourceButtons(e.earlier)}</div><div><span>Human evidence</span>${sourceButtons(e.human_evidence)}</div><div><span>Subsequent response</span>${sourceButtons(e.later)}</div></div><p class="figure-note">${esc(e.limits)}</p>`;
}
function learningMatrix(records) {
  const matrix=learningCells(records);
  return `<div class="dev-chart-scroll"><table class="dev-learning-matrix"><caption>Selected evidence types—not levels of attainment</caption><thead><tr><th scope="col">Documented development</th>${matrix.categories.map(c=>`<th scope="col">${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${records.map((record,i)=>`<tr><th scope="row"><button data-learning-record="${esc(record.id)}">${esc(record.title)}</button></th>${matrix.rows[i].cells.map((cell,j)=>`<td>${cell?`<button class="dev-evidence-cell ${j===4?'open':''}" data-learning-record="${esc(record.id)}" aria-label="${esc(record.title+': '+matrix.categories[j].label)}">${j===4?'?':'●'}</button>`:'<span class="dev-blank" aria-label="Not classified in this selected example">·</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function motivationDetail(item) {
  if(!item)return '';
  return `<p class="dev-kicker">${esc(item.message)} · ${esc(item.kind)}</p><blockquote>${esc(item.quote)}</blockquote><p>${esc(item.interpretation)}</p>${sourceButtons([item.message])}<p class="figure-note">${esc(item.limit)}</p>`;
}
function motivationGraphic(items,messages) {
  const threads=['F3','F1','F2'].filter(thread=>items.some(e=>e.message.startsWith(thread+'-'))),left=70,width=730;
  let svg=`<svg viewBox="0 0 ${width} ${threads.length*74+25}" style="min-width:620px" role="group" aria-label="Selected expressions of interest, concern and discovery in local message order">`;
  threads.forEach((thread,row)=>{
    const count=Math.max(...messages.filter(m=>m.thread===thread).map(m=>m.position)),y=35+row*74;
    svg+=`<text x="5" y="${y+4}" class="dev-id">${thread}</text><line x1="${left}" x2="${width-25}" y1="${y}" y2="${y}" class="dev-guide"/><text x="${left}" y="${y+30}" class="dev-axis">1</text><text x="${width-25}" y="${y+30}" text-anchor="end" class="dev-axis">${count}</text>`;
    items.filter(e=>e.message.startsWith(thread+'-')).forEach(item=>{
      const pos=messages.find(m=>m.id===item.message).position,x=left+(pos-1)/(count-1)*(width-left-25);
      svg+=`<g role="button" tabindex="0" data-motivation-record="${esc(item.message)}" aria-label="${esc(item.message+': '+item.kind)}"><title>${esc(item.quote)}</title><circle class="dev-interest-node" cx="${x}" cy="${y}" r="9"/><text x="${x}" y="${y-15}" text-anchor="middle" class="dev-axis">${String(pos).padStart(3,'0')}</text></g>`;
    });
  });
  return svg+'</svg>';
}
let current=null, shownTrajectories=[];
export function renderDevelopment(data,visibleIds) {
  const root=document.getElementById('development-evidence-content'), learning=document.getElementById('learning-evidence-content');
  if(!root||!learning)return;
  const evidence=data.development_evidence;
  if(!evidence){root.textContent='Development evidence is unavailable in this data edition.';learning.textContent='';return;}
  current=evidence;
  shownTrajectories=evidence.trajectories.map(t=>filterTrajectory(t,visibleIds)).filter(t=>t.events.length);
  const allEvents=shownTrajectories.flatMap(t=>t.events), counts=eventCounts(allEvents);
  root.innerHTML=`<p class="figure-note">Follow who introduces a distinction, challenges an answer and changes a proposal. Curves show selected events in recorded order; spacing measures neither elapsed time nor the strength or resolution of a tension. These are six interpreted trails, not an exhaustive account.</p><div class="dev-summary"><div><strong>${shownTrajectories.length}</strong><span>Visible questions</span></div><div><strong>${allEvents.length}</strong><span>Selected event appearances</span></div><div><strong>${counts.unique}</strong><span>Distinct messages</span></div><div><strong>${counts.human} / ${counts.assistant}</strong><span>Human / AI appearances</span></div></div><p class="figure-note">A message can appear in more than one trail. Counts describe this selection, not intellectual ownership. ${allEvents.length!==evidence.trajectories.flatMap(t=>t.events).length?'Global filters are active.':''}</p>${shownTrajectories.length?shownTrajectories.map(trajectoryCard).join(''):'<p>No trail events match the current filters.</p>'}`;
  const records=evidence.learning_evidence.filter(e=>e.human_evidence.some(id=>visibleIds.has(id)));
  const motivation=evidence.motivation_evidence.filter(e=>visibleIds.has(e.message));
  learning.innerHTML=`<p class="figure-note">Later human applications, distinctions and transfers can support an interpretation of understanding within the exchange. They do not measure retained, unaided understanding. The final unresolved correction remains visible.</p><div class="figure-card"><h3>What does the later human contribution demonstrate?</h3>${records.length?learningMatrix(records):'<p>No human evidence matches these filters.</p>'}<div class="dev-learning-detail" id="learning-record-detail" aria-live="polite">${learningDetail(records[0])}</div><p class="figure-note">Five selected examples; blank cells mean no classification in that example. These categories are not an ordered scale. Context links may include exchanges outside the current filters.</p></div><div class="figure-card"><div class="figure-head"><h3>Interest, concern and continued inquiry</h3><span class="metric-label">${motivation.length} selected expressions</span></div><p class="figure-note">The human's own words mark interest, discovery, concern and an intention to continue. Each lane follows its own message positions; the lanes do not establish a global chronology. No emotional intensity or causal effect is scored.</p><div class="dev-chart-scroll">${motivationGraphic(motivation,data.messages)}</div><div id="motivation-record-detail" class="dev-motivation-detail" aria-live="polite">${motivationDetail(motivation[0])}</div></div><details class="dev-interpretation"><summary>Basis for interpreting learning and interest</summary><p>Content-based evidence supports situated inferences. Question length, technical vocabulary and the fluency of a final article are insufficient on their own. Existing knowledge, new application, conceptual elaboration and opportunities for correction are kept distinct.</p><ul>${(evidence.methods_references||[]).map(r=>`<li><a href="${esc(r.url)}" rel="noreferrer">${esc(r.title)}</a></li>`).join('')}</ul><p>These frameworks inform interpretation. The display does not reproduce a validated ICAP, learning-gain or interest-development instrument.</p></details>`;
}
function act(target) {
  const event=target.closest('[data-development-event]');
  if(event){const [id,i]=event.dataset.developmentEvent.split(':'),t=shownTrajectories.find(t=>t.id===id);if(t)document.getElementById('dev-detail-'+id).innerHTML=eventDetail(t,+i);return;}
  const learning=target.closest('[data-learning-record]');
  if(learning){document.getElementById('learning-record-detail').innerHTML=learningDetail(current.learning_evidence.find(e=>e.id===learning.dataset.learningRecord));return;}
  const motivation=target.closest('[data-motivation-record]');
  if(motivation)document.getElementById('motivation-record-detail').innerHTML=motivationDetail(current.motivation_evidence.find(e=>e.message===motivation.dataset.motivationRecord));
}
if(typeof document!=='undefined'){
  document.addEventListener('confession:render',event=>renderDevelopment(event.detail.data,new Set(event.detail.visibleIds)));
  document.addEventListener('click',event=>act(event.target));
}
