const SVG_NS = 'http://www.w3.org/2000/svg';
const roleLabel = role => role === 'human' ? 'Human' : 'AI assistant';
const pretty = value => String(value ?? '').replaceAll('_', ' ');
const finite = value => typeof value === 'number' && Number.isFinite(value);
export const formatNumber = value => finite(value) ? value.toLocaleString('en', {maximumFractionDigits: 0}) : 'N/A';
export const formatScore = value => finite(value) ? value.toFixed(3) : 'N/A';
export const formatPercent = value => finite(value) ? `${(value * 100).toFixed(1)}%` : 'N/A';
export const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const E = escapeHTML;
export function filterMessages(messages, filters = {}) {
  return messages.filter(m => (!filters.thread || filters.thread === 'all' || m.thread === filters.thread) && (!filters.speaker || filters.speaker === 'all' || m.speaker === filters.speaker) && (!filters.phase || filters.phase === 'all' || m.phase === filters.phase) && (!filters.theme || filters.theme === 'all' || m.themes.includes(filters.theme)));
}
export function profileRows(messages, functions) {
  const eligible = messages.filter(m => m.eligible);
  return functions.map(f => {
    const result = {...f};
    for (const role of ['human','assistant']) {
      const group = eligible.filter(m => m.speaker === role);
      result[`${role}_total`] = group.length;
      result[`${role}_count`] = group.filter(m => m.functions.includes(f.id)).length;
      result[`${role}_rate`] = group.length ? result[`${role}_count`] / group.length : null;
    }
    return result;
  });
}
export function themeFunctionCounts(messages, themes, functions) {
  const eligible = messages.filter(m => m.eligible);
  return {denominators: themes.map(t => eligible.filter(m => m.themes.includes(t.id)).length), counts: themes.map(t => functions.map(f => eligible.filter(m => m.themes.includes(t.id) && m.functions.includes(f.id)).length))};
}
export function transitionCells(messages, functions, direction, visibleIds = null) {
  const byThread = new Map();
  for (const m of messages) { if (!byThread.has(m.thread)) byThread.set(m.thread, []); byThread.get(m.thread).push(m); }
  const sourceRole = direction === 'human_to_assistant' ? 'human' : 'assistant';
  const pairs = [];
  for (const rows of byThread.values()) {
    rows.sort((a,b) => a.position-b.position);
    for(let i=0;i<rows.length-1;i++) {
      const a=rows[i],b=rows[i+1];
      if(a.eligible && b.eligible && a.speaker===sourceRole && b.speaker!==sourceRole && b.position===a.position+1 && (!visibleIds || (visibleIds.has(a.id) && visibleIds.has(b.id)))) pairs.push({source:a.id,target:b.id});
    }
  }
  const byId = new Map(messages.map(m=>[m.id,m]));
  const denominators = functions.map(f=>pairs.filter(p=>byId.get(p.source).functions.includes(f.id)).length);
  const evidence = functions.map(f=>functions.map(g=>pairs.filter(p=>byId.get(p.source).functions.includes(f.id)&&byId.get(p.target).functions.includes(g.id))));
  const counts = evidence.map(row=>row.map(cell=>cell.length));
  return {pairs,denominators,counts,evidence,rates:counts.map((row,i)=>row.map(n=>denominators[i]?n/denominators[i]:null))};
}
export function chooseGraph(neighbours, k, mode, metric = 'lexical') {
  const rows = neighbours?.[`k${k}`] || [];
  return rows.find(g=>g.mode===mode && (g.metric || 'lexical')===metric) || null;
}
// Similarity selection and documented interpretation remain separate edge channels.
// Undirected display pairs are deduplicated; each annotation retains its direction.
export function combineGraphEdges(graphEdges, relationships, allowedIds, includeDocumented = true) {
  const allowed = allowedIds instanceof Set ? allowedIds : new Set(allowedIds);
  const edges = new Map();
  const keyFor = (source,target) => [source,target].sort().join('::');
  for (const edge of graphEdges || []) {
    if (edge.source === edge.target || !allowed.has(edge.source) || !allowed.has(edge.target)) continue;
    const key = keyFor(edge.source,edge.target);
    if (!edges.has(key)) edges.set(key,{...edge,similarity:true,relation_ids:[],relationships:[]});
  }
  if (includeDocumented) for (const relation of relationships || []) {
    if (relation.source === relation.target || !allowed.has(relation.source) || !allowed.has(relation.target)) continue;
    const key = keyFor(relation.source,relation.target);
    if (!edges.has(key)) {
      const [source,target] = [relation.source,relation.target].sort();
      edges.set(key,{source,target,similarity:false,relation_ids:[],relationships:[]});
    }
    const edge = edges.get(key);
    if (!edge.relation_ids.includes(relation.id)) {
      edge.relation_ids.push(relation.id);
      edge.relationships.push({...relation});
    }
  }
  return [...edges.values()].map(edge=>({...edge,kind:edge.similarity?(edge.relationships.length?'both':'similarity'):'documented'}));
}
export function similaritySlice(metric, ids) {
  if (!metric?.available) return {ids:[],matrix:[]};
  const indices = (metric.ids || []).map((id,i)=>({id,i})).filter(x=>ids.has(x.id));
  return {ids:indices.map(x=>x.id),matrix:indices.map(x=>indices.map(y=>metric.matrix?.[x.i]?.[y.i] ?? null))};
}
export function forceLayout(ids, edges, width=760, height=500) {
  if(!ids.length)return [];
  const radius=Math.min(width,height)*.41;
  const points=ids.map((id,i)=>({id,x:width/2+Math.cos(i*2.39996323)*Math.sqrt((i+.5)/ids.length)*radius,y:height/2+Math.sin(i*2.39996323)*Math.sqrt((i+.5)/ids.length)*radius,vx:0,vy:0}));
  const index=new Map(points.map((point,i)=>[point.id,i]));
  const links=edges.filter(edge=>index.has(edge.source)&&index.has(edge.target));
  for(let step=0;step<300;step++) {
    const moves=points.map(point=>({x:(width/2-point.x)*.008,y:(height/2-point.y)*.008}));
    for(let i=0;i<points.length;i++) for(let j=i+1;j<points.length;j++) {
      const dx=points[i].x-points[j].x,dy=points[i].y-points[j].y,d2=Math.max(1,dx*dx+dy*dy),distance=Math.sqrt(d2),force=35/d2+(distance<19?(19-distance)*.12/distance:0);
      moves[i].x+=dx*force;moves[i].y+=dy*force;moves[j].x-=dx*force;moves[j].y-=dy*force;
    }
    for(const link of links) {
      const a=index.get(link.source),b=index.get(link.target),dx=points[b].x-points[a].x,dy=points[b].y-points[a].y,d=Math.max(1,Math.hypot(dx,dy)),force=(d-68)*.025;
      moves[a].x+=dx/d*force;moves[a].y+=dy/d*force;moves[b].x-=dx/d*force;moves[b].y-=dy/d*force;
    }
    const cooling=.9-step/400;
    points.forEach((point,i)=>{point.vx=(point.vx+moves[i].x*.5)*.72;point.vy=(point.vy+moves[i].y*.5)*.72;point.x+=point.vx*cooling;point.y+=point.vy*cooling;});
  }
  for(let iteration=0;iteration<20;iteration++)for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
    const a=points[i],b=points[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.max(.001,Math.hypot(dx,dy));
    if(d<16){const push=(16-d)/2+.01;a.x-=dx/d*push;a.y-=dy/d*push;b.x+=dx/d*push;b.y+=dy/d*push;}
  }
  const extentX=Math.max(...points.map(point=>Math.abs(point.x-width/2))),extentY=Math.max(...points.map(point=>Math.abs(point.y-height/2))),scale=Math.min(1,(width/2-25)/(extentX || 1),(height/2-25)/(extentY || 1));
  return points.map(point=>({id:point.id,x:width/2+(point.x-width/2)*scale,y:height/2+(point.y-height/2)*scale}));
}
function app(data) {
  const $ = id => document.getElementById(id);
  const messages=data.messages || [], articles=data.articles || [], relations=data.relationships || [], functions=data.codebook?.functions || [], themes=data.codebook?.themes || [];
  const articlesById=new Map(articles.map(a=>[a.id,a]));
  const byId=new Map(messages.map(m=>[m.id,m])), sections=new Map(articles.flatMap(a=>a.sections.map(s=>[s.id,{...s,article:a}])));
  const state={filters:{thread:'all',speaker:'all',phase:'all',theme:'all'}, selected:new Set(), metric:'lexical',k:3,mode:'union',includeDocumented:true,themeMeasure:'count',relationType:'all',relationSourceThread:'all',relationTargetThread:'all',allPatterns:false};
  let visible=messages, visibleIds=new Set(messages.map(m=>m.id));
  const name=(items,id)=>items.find(x=>x.id===id)?.label || pretty(id);
  const buttons=(ids,label='Read source')=>`<div class="source-buttons">${[...new Set(ids || [])].map(id=>`<button class="source-button" data-source="${E(id)}" title="${E(label)} ${E(id)}">${E(id)} ↗</button>`).join('')}</div>`;
  const empty=(id,text)=>{$(id).innerHTML=`<div class="empty-state">${E(text)}</div>`;};
  const rootSvg=(width,height,label,css='')=>`<svg viewBox="0 0 ${width} ${height}" class="${css}" role="group" aria-label="${E(label)}"><title>${E(label)}</title>`;
  const mark=(id,label)=>`data-message="${E(id)}" role="button" tabindex="0" aria-label="${E(label)}"`;
  function updateSelection() {
    document.querySelectorAll('[data-message]').forEach(el=>el.classList.toggle('is-selected',state.selected.has(el.dataset.message)));
    document.querySelectorAll('.article-section').forEach(el=>el.classList.toggle('is-selected',state.selected.has(el.dataset.section)));
  }
  function inspector(title,meta,content,ids=[],sourceId=null) {
    state.selected=new Set(ids); $('inspector').classList.add('has-selection');
    $('inspector-content').setAttribute('aria-live','polite');
    $('inspector-content').innerHTML=`<div class="inspector-meta">${E(meta)}</div><h2>${E(title)}</h2>${content}`;
    $('inspector').scrollTop=0;updateSelection();
    if(sourceId)document.dispatchEvent(new CustomEvent('confession:inspection',{
      detail:{id:sourceId,content:$('inspector-content')}
    }));
    $('inspector-content').classList.remove('selection-focus');requestAnimationFrame(()=>$('inspector-content').classList.add('selection-focus'));
  }
  function showMessage(id) {
    const m=byId.get(id);if(!m)return;
    const links=relations.filter(r=>r.source===id||r.target===id);
    const aligned=[...sections.values()].filter(s=>(s.source_ids||[]).includes(id));
    inspector(m.title,`${m.id} · ${roleLabel(m.speaker)} · ${pretty(m.phase)}`,`<div class="source-buttons">${m.themes.map(t=>`<span class="chip">${E(name(themes,t))}</span>`).join('')}</div><div class="inspector-quote">${E(m.text)}</div><p class="representation-label">${E(pretty(m.representation))} · ${m.eligible?'Included in analysis':'Editorial record · excluded from analysis'}</p><hr class="inspector-rule"><h3>Why this is coded</h3><p>${E(m.rationale)}</p><div class="source-buttons">${m.functions.map(f=>`<span class="chip">${E(name(functions,f))}</span>`).join('')}</div>${m.context_note?`<p class="context-note">${E(m.context_note)}</p>`:''}${m.coding_audit?`<h3>Coding review</h3><p class="context-note">${E(typeof m.coding_audit==='string'?m.coding_audit:JSON.stringify(m.coding_audit))}</p>`:''}${links.length?`<hr class="inspector-rule"><h3>Interpretive relationships</h3><ul class="evidence-list">${links.map(r=>`<li class="evidence-item"><button data-relation="${E(r.id)}">${E(r.source)} → ${E(r.target)}<small>${E(pretty(r.type))} · provisional</small></button></li>`).join('')}</ul>`:''}${aligned.length?`<h3>Article alignment</h3>${buttons(aligned.map(s=>s.id),'Read article section')}`:''}`, [id],id);
  }
  function showArticle(id) {
    const article=articlesById.get(id);if(!article)return;
    inspector(article.title,`${id} · ${article.sections.length} selected sections`,`<p>${E(article.source_note)}</p><ul class="evidence-list">${article.sections.map(section=>`<li class="evidence-item"><button data-source="${E(section.id)}">${E(section.title)}<small>${E(section.id)} · ${(section.source_ids || []).length} source alignments</small></button></li>`).join('')}</ul>`,article.sections.map(section=>section.id));
  }
  function showSection(id) {
    const s=sections.get(id);if(!s)return;
    inspector(s.title,`${s.id} · ${s.article.language || 'Language not recorded'} · Article excerpt`,`<div class="inspector-quote">${E(s.excerpt)}</div><p class="representation-label">${E(pretty(s.representation || 'selected_excerpt'))}</p><hr class="inspector-rule"><h3>Interpretive alignment</h3><p>${E(s.alignment_rationale || 'No alignment rationale is recorded.')}</p>${buttons(s.source_ids)}<p class="context-note">${E(s.article.source_note || 'Selected article excerpt; alignment remains provisional.')}</p>`,[id,...(s.source_ids || [])],id);
  }
  function showRelation(id) {
    const r=relations.find(r=>r.id===id);if(!r)return;
    inspector(`${r.source} → ${r.target}`,`${pretty(r.type)} · Provisional relation`,`<p>${E(r.rationale)}</p><p class="context-note">The arrow points from an earlier contribution to a later contribution. The label describes what the later contribution does to the earlier one. A cross-thread edge establishes this dependency only.</p>${buttons([r.source,r.target,...(r.evidence_ids||[])])}`,[r.source,r.target]);
  }
  function evidenceList(title,note,ids,meta='Source selection') {
    const unique=[...new Set(ids)];
    inspector(title,meta,`<p>${E(note)}</p><ul class="evidence-list">${unique.map(id=>{const m=byId.get(id);return m?`<li class="evidence-item"><button data-source="${E(id)}">${E(m.title)}<small>${E(id)} · ${roleLabel(m.speaker)} · ${E(pretty(m.phase))}</small></button></li>`:sections.has(id)?`<li class="evidence-item"><button data-source="${E(id)}">${E(sections.get(id).title)}<small>${E(id)} · article section</small></button></li>`:articlesById.has(id)?`<li class="evidence-item"><button data-source="${E(id)}">${E(articlesById.get(id).title)}<small>${E(id)} · article</small></button></li>`:'';}).join('')}</ul>${!unique.length?'<p>No messages match this selection.</p>':''}`,unique);
  }
  function showPair(source,target,score,kind='Textual similarity',extras='') {
    inspector(`${source} ↔ ${target}`,`${kind} · cosine ${formatScore(score)}`,`<p>This score describes ${state.metric==='semantic'?'embedding proximity':'weighted vocabulary overlap'}. It does not establish agreement, influence or intellectual dependence.</p>${extras}${buttons([source,target])}${[source,target].map(id=>{const m=byId.get(id);return m?`<hr class="inspector-rule"><p class="inspector-meta">${E(id)} · ${roleLabel(m.speaker)}</p><h3>${E(m.title)}</h3><div class="inspector-quote">${E(m.text)}</div>`:'';}).join('')}`,[source,target]);
  }
  function overview() {
    const stats=data.stats || {};
    const rows=[['Messages',stats.total_messages ?? messages.length],['Local exchanges',stats.total_pairs],['Eligible turns',stats.eligible_messages ?? messages.filter(m=>m.eligible).length],['Threads',data.threads?.length],['Article sections',stats.article_sections ?? sections.size],['Interpretive links',stats.relationship_count ?? relations.length]];
    $('overview').innerHTML=rows.map(([label,n])=>`<div><span class="stat-number">${formatNumber(n)}</span><span class="stat-label">${label}</span></div>`).join('');
    const threadSelect=$('filters').elements.thread,themeSelect=$('filters').elements.theme;
    (data.threads||[...new Set(messages.map(m=>m.thread))].map(id=>({id,label:id}))).forEach(t=>threadSelect.add(new Option(t.label || t.id,t.id)));
    themes.forEach(t=>themeSelect.add(new Option(t.label,t.id)));
    [...new Set(relations.map(r=>r.type))].sort().forEach(type=>$('relation-type').add(new Option(pretty(type),type)));
    for(const id of [...new Set(messages.map(m=>m.thread))])for(const select of ['relation-source-thread','relation-target-thread'])$(select).add(new Option(id,id));
    if(!data.semantic?.available) $('similarity-mode').querySelector('[value="semantic"]').textContent='Semantic cosine · unavailable';
  }
  function messageMap() {
    const ordered=['F3','F1','F2',...new Set(messages.map(m=>m.thread))].filter((id,i,a)=>a.indexOf(id)===i&&messages.some(m=>m.thread===id));
    $('filter-summary').textContent=`${visible.length} of ${messages.length} turns match · ${visible.filter(m=>m.eligible).length} eligible for analysis`;
    $('message-map').innerHTML=ordered.map(thread=>{
      const rows=messages.filter(m=>m.thread===thread).sort((a,b)=>a.position-b.position),count=rows.filter(m=>visibleIds.has(m.id)).length,label=data.threads?.find(t=>t.id===thread)?.label || thread;
      return `<div class="thread-track"><div class="thread-heading"><strong>${E(thread)} / ${E(label.replace(new RegExp(`^${thread}\\s*[/·:—-]?\\s*`),''))}</strong><span>${count}/${rows.length} match</span></div><div class="thread-grid">${rows.map(m=>`<button class="message-dot ${m.speaker} ${m.eligible?'':'excluded'} ${visibleIds.has(m.id)?'':'filtered-out'}" data-message="${E(m.id)}" aria-label="${E(`${m.id}: ${roleLabel(m.speaker)}. ${m.title}. ${pretty(m.phase)}. ${m.eligible?'Eligible':'Editorial, excluded'}`)}" title="${E(`${m.id} · ${m.title}`)}">${String(m.position).padStart(2,'0')}</button>`).join('')}</div><p class="thread-caption">Local positions 01–${String(rows.length).padStart(2,'0')} · ${rows.filter(m=>m.eligible).length} eligible · Hollow marks retain editorial context</p></div>`;
    }).join('');
    $('episodes').innerHTML=(data.featured || []).map((ep,i)=>`<button class="episode" data-episode="${E(ep.id)}"><span>${String(i+1).padStart(2,'0')}</span><div><h3>${E(ep.title)}</h3><p>${E(ep.description)}</p></div></button>`).join('');
  }
  function relationshipMap() {
    const links=relations.filter(r=>visibleIds.has(r.source)&&visibleIds.has(r.target)&&(state.relationType==='all'||r.type===state.relationType)&&(state.relationSourceThread==='all'||byId.get(r.source)?.thread===state.relationSourceThread)&&(state.relationTargetThread==='all'||byId.get(r.target)?.thread===state.relationTargetThread));
    $('relation-summary').textContent=`${links.length} of ${relations.length} documented relationships · Both endpoints must match the source filters. Select an arrow to inspect its rationale.`;
    $('relationship-index-label').textContent=`Browse ${links.length} documented links`;
    $('relationship-list').innerHTML=links.map(r=>`<button class="relationship-row" data-relation="${E(r.id)}"><span>${E(r.source)} → ${E(r.target)}</span><span>${E(pretty(r.type))} ↗</span></button>`).join('');
    if(!links.length){empty('relationship-map','No documented relationships match these endpoint and type filters.');return;}
    const ids=[...new Set(links.flatMap(r=>[r.source,r.target]))],points=forceLayout(ids,links,760,470),pos=new Map(points.map(point=>[point.id,point]));
    const colors={challenges:'#a3543d',qualifies:'#9a7343',formalises:'#577477',develops:'#254f56',revises:'#84677b',applies:'#658266',returns_to:'#657c95',source_transfer:'#8a8871'};
    let html=rootSvg(760,470,'Documented interpretive responses with directed arrows','network-svg');
    html+=`<defs>${[...new Set(links.map(r=>r.type))].map(type=>`<marker id="relation-arrow-${type}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L8 4L0 8Z" fill="${colors[type] || '#254f56'}"/></marker>`).join('')}</defs>`;
    links.forEach(r=>{const a=pos.get(r.source),b=pos.get(r.target),dx=b.x-a.x,dy=b.y-a.y,d=Math.max(1,Math.hypot(dx,dy)),x2=b.x-dx/d*9,y2=b.y-dy/d*9,label=`${r.source} → ${r.target}: ${pretty(r.type)}. ${r.rationale}`;html+=`<line x1="${a.x}" y1="${a.y}" x2="${x2}" y2="${y2}" stroke="${colors[r.type] || '#254f56'}" stroke-width="1.4" opacity=".8" marker-end="url(#relation-arrow-${r.type})"/><line x1="${a.x}" y1="${a.y}" x2="${x2}" y2="${y2}" stroke="transparent" stroke-width="11" role="button" tabindex="0" data-relation="${E(r.id)}" aria-label="${E(label)}"><title>${E(label)}</title></line>`;});
    points.forEach(point=>{const m=byId.get(point.id),label=`${point.id}: ${m?.title || 'Message'}`;html+=`<circle class="network-node" cx="${point.x}" cy="${point.y}" r="6" fill="${m?.speaker==='human'?'#254f56':'#b16b43'}" ${mark(point.id,label)}><title>${E(label)}</title></circle>`;});
    html+='</svg>';$('relationship-map').innerHTML=html;
  }
  let shownPatterns=[];
  function observedPatterns() {
    shownPatterns=(data.patterns || []).map(pattern=>({...pattern,visibleOccurrences:pattern.occurrences.filter(occ=>occ.message_ids.every(id=>visibleIds.has(id)))})).filter(pattern=>pattern.visibleOccurrences.length).sort((a,b)=>b.visibleOccurrences.length-a.visibleOccurrences.length||a.id.localeCompare(b.id));
    const rows=state.allPatterns?shownPatterns:shownPatterns.slice(0,6);
    $('observed-patterns').innerHTML=rows.map(pattern=>`<button class="pattern-row" data-pattern="${E(pattern.id)}"><span class="pattern-sequence">${pattern.function_sets.map((set,index)=>`<span><small>${pattern.speakers[index]==='human'?'Human':'AI'}</small>${E(set.map(pretty).join(' + '))}</span>${index<pattern.function_sets.length-1?'<i>→</i>':''}`).join('')}</span><strong>${pattern.visibleOccurrences.length}<small>window${pattern.visibleOccurrences.length===1?'':'s'}</small></strong></button>`).join('') || '<p class="figure-note">No consecutive three-turn windows match all filters.</p>';
    $('all-patterns').textContent=state.allPatterns?'Show six most frequent patterns':`Show all ${shownPatterns.length} observed patterns`;
    $('all-patterns').hidden=shownPatterns.length<=6;
  }
  function showPattern(id) {
    const pattern=shownPatterns.find(row=>row.id===id);if(!pattern)return;
    inspector('An observed three-turn sequence',`${pattern.visibleOccurrences.length} matching windows · exact codes`,`<p>${pattern.function_sets.map((set,index)=>`${roleLabel(pattern.speakers[index])}: ${set.map(pretty).join(' + ')}`).map(E).join('<br>↓<br>')}</p><p class="context-note">All three source positions are consecutive and eligible. Windows can overlap. This pattern describes supplied codes, not an inferred conversational intention.</p>${pattern.visibleOccurrences.map(occ=>`<div class="evidence-item"><p class="inspector-meta">${E(occ.thread)} · ${E(occ.message_ids.join(' → '))}</p>${buttons(occ.message_ids)}</div>`).join('')}`,pattern.visibleOccurrences.flatMap(occ=>occ.message_ids));
  }
  function heatmap(container,rows,columns,counts,denominators,kind, rates=null) {
    const left=140,top=130,cell=43,width=left+columns.length*cell+15,height=top+rows.length*cell+32;
    const max=Math.max(1,...counts.flat());
    let html=rootSvg(width,height,kind==='theme'?'Theme and function co-occurrence':'Directional function transitions','heatmap-svg');
    columns.forEach((c,j)=>html+=`<text transform="translate(${left+j*cell+18},${top-13}) rotate(-48)" class="axis-label">${E(pretty(c.id))}</text>`);
    rows.forEach((r,i)=>{
      html+=`<text x="${left-12}" y="${top+i*cell+25}" text-anchor="end" class="axis-label">${E(pretty(r.id))}</text>`;
      columns.forEach((c,j)=>{
        const n=counts[i][j],rate=rates?rates[i][j]:(denominators[i]?n/denominators[i]:null),intensity=rates?(rate || 0):n/max;
        const label=`${r.label} → ${c.label}: ${n} of ${denominators[i]} ${kind==='theme'?'theme-bearing messages':'source-function pairs'}${finite(rate)?`, ${formatPercent(rate)}`:''}`;
        html+=`<g role="button" tabindex="0" data-heatmap="${kind}" data-row="${i}" data-col="${j}" aria-label="${E(label)}"><title>${E(label)}</title><rect class="matrix-cell" x="${left+j*cell}" y="${top+i*cell}" width="${cell-3}" height="${cell-3}" fill="${n?`rgba(37,79,86,${.14+.83*intensity})`:'#eceee6'}"/><text class="cell-number ${intensity>.48&&n?'light':''}" x="${left+j*cell+20}" y="${top+i*cell+25}" text-anchor="middle">${rates?(rate===null?'—':`${Math.round(rate*100)}%`):n}</text></g>`;
      });
    });
    html+='</svg>';$(container).innerHTML=html;
  }
  let themeStats,transitionStats;
  function patterns() {
    themeStats=themeFunctionCounts(visible,themes,functions);heatmap('theme-function',themes,functions,themeStats.counts,themeStats.denominators,'theme',state.themeMeasure==='share'?themeStats.counts.map((row,i)=>row.map(n=>themeStats.denominators[i]?n/themeStats.denominators[i]:null)):null);
    const profiles=profileRows(visible,functions);
    $('profiles').innerHTML=profiles.map(f=>`<div class="profile-row"><span class="profile-label">${E(f.label)}</span><div class="profile-bars">${['human','assistant'].map(role=>`<button class="profile-measure ${role}" data-profile="${E(f.id)}" data-role="${role}" aria-label="${E(`${roleLabel(role)} ${f.label}: ${f[`${role}_count`]} of ${f[`${role}_total`]}`)}"><span>${role==='human'?'H':'AI'}</span><span class="bar-track"><span class="bar-fill" style="width:${(f[`${role}_rate`] || 0)*100}%"></span></span><span class="bar-value">${f[`${role}_count`]}/${f[`${role}_total`]} · ${formatPercent(f[`${role}_rate`])}</span></button>`).join('')}</div></div>`).join('');
    transitionStats={human_to_assistant:transitionCells(messages,functions,'human_to_assistant',visibleIds),assistant_to_human:transitionCells(messages,functions,'assistant_to_human',visibleIds)};
    for(const [id,key] of [['transition-ha','human_to_assistant'],['transition-ah','assistant_to_human']]) {const t=transitionStats[key];heatmap(id,functions,functions,t.counts,t.denominators,key,t.rates);}
  }
  function recurrence() {
    const metric=data[state.metric];
    $('similarity-method').textContent=state.metric==='lexical'?'TF–IDF cosine uses eligible analysis text only. Both axes follow thread grouping and local message order; no cross-thread chronology is implied. Stronger colour means greater weighted word overlap. Select a cell or use arrow keys inside the matrix.':metric?.available?'Semantic cosine uses eligible analysis text only. The embedding model measures text proximity, not agreement. Select a cell or use arrow keys inside the matrix.':'Semantic similarity is unavailable for this release. No lexical score is presented as a semantic score; select TF–IDF to inspect the available comparison.';
    if(!metric?.available) {empty('recurrence-matrix',state.metric==='semantic'?'No verified semantic embeddings are available.':'The lexical matrix is unavailable.');$('recurrence-pairs').innerHTML='';network();projection();return;}
    const cut=similaritySlice(metric,new Set(visible.filter(m=>m.eligible).map(m=>m.id)));
    if(cut.ids.length<2) {empty('recurrence-matrix','At least two eligible messages are needed for a comparison.');$('recurrence-pairs').innerHTML='';network();projection();return;}
    const left=80,top=65,plot=600,cell=plot/cut.ids.length,width=700,height=720;
    let html=rootSvg(width,height,`${state.metric} cosine recurrence matrix`,'recurrence-svg');
    const every=Math.max(1,Math.ceil(cut.ids.length/10));
    cut.ids.forEach((id,i)=>{
      if(i%every===0 || i===cut.ids.length-1){html+=`<text x="${left-10}" y="${top+(i+.65)*cell}" text-anchor="end">${E(id)}</text><text transform="translate(${left+(i+.5)*cell},${top-12}) rotate(-55)">${E(id)}</text>`;}
      const fill=byId.get(id)?.speaker==='human'?'#254f56':'#b16b43';
      html+=`<rect x="${left-5}" y="${top+i*cell}" width="3" height="${cell}" fill="${fill}"/>`;
      cut.ids.forEach((other,j)=>{
        const score=cut.matrix[i][j],opacity=finite(score)?Math.max(.03,Math.min(1,score)):0;
        const label=`${id} and ${other}: ${state.metric} cosine ${formatScore(score)}`;
        html+=`<rect class="matrix-cell" x="${left+j*cell}" y="${top+i*cell}" width="${Math.max(.5,cell-.3)}" height="${Math.max(.5,cell-.3)}" fill="${i===j?'#c8cfbf':finite(score)&&score<0?`rgba(177,107,67,${Math.min(1,Math.abs(score))})`:`rgba(37,79,86,${opacity})`}" role="button" tabindex="${i===0&&j===0?'0':'-1'}" data-sim-source="${E(id)}" data-sim-target="${E(other)}" data-score="${score ?? ''}" data-matrix-row="${i}" data-matrix-col="${j}" aria-label="${E(label)}"><title>${E(label)}</title></rect>`;
      });
    });
    let groupStart=0;
    for(let index=1;index<=cut.ids.length;index++) {
      if(index===cut.ids.length || byId.get(cut.ids[index])?.thread!==byId.get(cut.ids[groupStart])?.thread) {
        const label=byId.get(cut.ids[groupStart])?.thread || '',mid=left+(groupStart+index)/2*cell;
        html+=`<text x="${mid}" y="${top+plot+43}" text-anchor="middle" class="axis-label">${E(label)}</text>`;
        if(index<cut.ids.length)html+=`<line x1="${left+index*cell}" y1="${top}" x2="${left+index*cell}" y2="${top+plot}" stroke="#f6f3eb" stroke-width="2" pointer-events="none"/><line x1="${left}" y1="${top+index*cell}" x2="${left+plot}" y2="${top+index*cell}" stroke="#f6f3eb" stroke-width="2" pointer-events="none"/>`;
        groupStart=index;
      }
    }
    html+=`<text x="${left}" y="${top+plot+25}">${cut.ids.length} eligible messages · ${state.metric==='lexical'?'cosine 0–1':'cosine −1–1 · rust = negative'} · diagonal = self comparison</text></svg>`;
    $('recurrence-matrix').innerHTML=html;
    const recs=(data.recurrences || []).filter(r=>(r.metric || 'lexical')===state.metric&&r.earlier_nonadjacent&&visibleIds.has(r.id)&&visibleIds.has(r.earlier_nonadjacent.source)).sort((a,b)=>(b.earlier_nonadjacent.score || 0)-(a.earlier_nonadjacent.score || 0)).slice(0,5);
    $('recurrence-pairs').innerHTML=recs.length?`<p class="eyebrow">Strongest earlier non-adjacent returns · within thread</p>${recs.map(r=>{const p=r.earlier_nonadjacent;return `<button class="pair-button" data-sim-source="${E(p.source)}" data-sim-target="${E(p.target || r.id)}" data-score="${p.score ?? ''}" data-recurrence="${E(r.id)}"><span>${E(p.source)} → ${E(p.target || r.id)} · ${p.position_gap ?? '?'} local positions apart</span><span>${formatScore(p.score)} ↗</span></button>`;}).join('')}`:'';
    network();projection();
  }
  function network() {
    const graph=chooseGraph(data.neighbours,state.k,state.mode,state.metric);
    const nodeIds=(graph?.nodes || data[state.metric]?.ids || messages.filter(m=>m.eligible).map(m=>m.id)).map(n=>typeof n==='string'?n:n.id).filter(id=>visibleIds.has(id)&&byId.get(id)?.eligible),allowed=new Set(nodeIds);
    const edges=combineGraphEdges(graph?.edges || [],relations,allowed,state.includeDocumented);
    if(!nodeIds.length){empty('neighbour-network','No eligible messages match the filters.');$('network-note').textContent='';return;}
    if(!graph&&!state.includeDocumented){empty('neighbour-network',`No ${state.metric} ${state.mode} graph is available for k = ${state.k}.`);$('network-note').textContent='Unavailable similarity measures are not substituted with another measure.';return;}
    const points=forceLayout(nodeIds,edges,760,500),pos=new Map(points.map(p=>[p.id,p]));
    let html=rootSvg(760,500,`${state.metric} ${state.mode} neighbours k=${state.k}${state.includeDocumented?' with documented relationships':''}`,'network-svg');
    edges.forEach((edge,i)=>{
      const a=pos.get(edge.source),b=pos.get(edge.target),label=`${edge.source} and ${edge.target}: ${edge.kind==='both'?'similarity neighbour and documented relationship':edge.kind==='documented'?'documented relationship, outside the selected similarity neighbours':'similarity neighbour'}${edge.similarity?`, cosine ${formatScore(edge.weight ?? edge.score)}`:''}`;
      html+=`<line class="network-line ${edge.kind}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/><line class="network-hit" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" role="button" tabindex="0" data-network-edge="${i}" aria-label="${E(label)}"><title>${E(label)}</title></line>`;
    });
    points.forEach(p=>{const m=byId.get(p.id),label=`${p.id}: ${m?.title || 'Message'}`;html+=`<circle class="network-node" cx="${p.x}" cy="${p.y}" r="5.5" fill="${m?.speaker==='human'?'#254f56':'#b16b43'}" ${mark(p.id,label)}><title>${E(label)}</title></circle>`;});
    html+='</svg>';$('neighbour-network').innerHTML=html;
    $('neighbour-network')._edges=edges;
    const similarityOnly=edges.filter(e=>e.kind==='similarity').length,documentedOnly=edges.filter(e=>e.kind==='documented').length,both=edges.filter(e=>e.kind==='both').length;
    $('network-note').textContent=`${nodeIds.length} messages · ${edges.length} displayed pairs (${similarityOnly} similarity only, ${documentedOnly} documented only, ${both} both). ${graph?`${pretty(state.metric)} k=${state.k}: ${state.mode==='mutual'?'both messages choose each other':'either message chooses the other'}.`:'The selected similarity graph is unavailable; only documented relationships are shown.'} ${state.includeDocumented?'Documented links remain visible even outside the selected neighbourhood.':'Documented relationships are hidden.'} Filters retain both endpoints; similarity neighbours are not recomputed.`;
  }
  function projection() {
    const projection=data.projections?.[state.metric] || (data.projection?.metric===state.metric?data.projection:null);
    if(!projection?.available) {empty('projection',`No ${state.metric} PCA projection is available.`);$('projection-label').textContent=`${pretty(state.metric)} · unavailable`;$('projection-note').textContent='A projection is shown only when it has been computed from the declared text representation.';return;}
    const all=(projection.coordinates || []).filter(p=>finite(p.x)&&finite(p.y)),coords=all.filter(p=>visibleIds.has(p.id));
    if(!coords.length){empty('projection','No projected messages match the current filters.');return;}
    const xs=all.map(p=>p.x),ys=all.map(p=>p.y),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),scaleX=x=>55+(x-minX)/(maxX-minX || 1)*650,scaleY=y=>435-(y-minY)/(maxY-minY || 1)*390;
    let html=rootSvg(760,490,`${state.metric} principal component projection`,'projection-svg');
    html+=`<line class="projection-axis" x1="55" y1="435" x2="705" y2="435"/><line class="projection-axis" x1="55" y1="45" x2="55" y2="435"/><text x="680" y="463">PC 1</text><text x="15" y="35">PC 2</text>`;
    coords.forEach(p=>{const m=byId.get(p.id),label=`${p.id}: ${m?.title || 'Message'}; PC1 ${formatScore(p.x)}, PC2 ${formatScore(p.y)}`;html+=`<circle class="network-node" cx="${scaleX(p.x)}" cy="${scaleY(p.y)}" r="5.5" fill="${m?.speaker==='human'?'#254f56':'#b16b43'}" ${mark(p.id,label)}><title>${E(label)}</title></circle>`;});
    html+='</svg>';$('projection').innerHTML=html;
    const variance=projection.explained_variance || (projection.axes || []).map(axis=>axis.explained_variance_ratio),sum=variance.length>=2&&variance.slice(0,2).every(finite)?variance[0]+variance[1]:null;
    $('projection-label').textContent=`${pretty(state.metric)} PCA · ${formatPercent(sum)} variance retained`;
    $('projection-note').textContent=`PC1: ${formatPercent(variance[0])}; PC2: ${formatPercent(variance[1])}. Distances discard information outside these components. Original k=${projection.neighbour_preservation?.k ?? 3} neighbour preservation: ${formatPercent(projection.neighbour_preservation?.mean_overlap)}. Axes remain fixed when filters change. Nearby points should be checked in the full similarity matrix and in their source context.`;
  }
  function wrapText(text,max=28,lines=3) {
    const result=[];let line='';
    for(const word of String(text).split(/\s+/)){if((line+' '+word).trim().length>max&&line){result.push(line);line=word;}else line=(line+' '+word).trim();}if(line)result.push(line);
    return result.length>lines?[...result.slice(0,lines-1),`${result[lines-1].slice(0,max-1)}…`]:result;
  }
  function design() {
    const links=(data.design_links || []).filter(d=>(d.evidence_ids || []).some(id=>visibleIds.has(id)) || (d.evidence_ids || []).length===0);
    if(!links.length){empty('design-graph','No proposed connections match the current source filters.');return;}
    const columns=[...new Set(links.map(d=>d.theme)),...[]];
    const groups=[columns,[...new Set(links.map(d=>d.principle))],[...new Set(links.map(d=>d.proposal))]],height=Math.max(...groups.map(g=>g.length))*87+20,width=800,box=225,xs=[0,282,565];
    const yFor=(col,label)=>20+groups[col].indexOf(label)*(height-40)/Math.max(1,groups[col].length)+(height-40)/Math.max(1,groups[col].length)/2;
    let html=rootSvg(width,height,'Themes connected to principles and design proposals','design-svg');
    links.forEach(d=>{for(let col=0;col<2;col++){const a=[d.theme,d.principle,d.proposal][col],b=[d.theme,d.principle,d.proposal][col+1],y1=yFor(col,a),y2=yFor(col+1,b),x1=xs[col]+box,x2=xs[col+1];html+=`<path class="design-edge" d="M${x1},${y1} C${x1+25},${y1} ${x2-25},${y2} ${x2},${y2}"/><path d="M${x1},${y1} C${x1+25},${y1} ${x2-25},${y2} ${x2},${y2}" fill="none" stroke="transparent" stroke-width="13" data-design="${E(d.id)}" role="button" tabindex="0" aria-label="${E(`Inspect ${d.principle}: ${d.proposal}`)}"><title>${E(d.rationale)}</title></path>`;}});
    groups.forEach((group,col)=>group.forEach(label=>{const y=yFor(col,label),text=col===0?name(themes,label):label,lines=wrapText(text),ids=links.filter(d=>[d.theme,d.principle,d.proposal][col]===label).map(d=>d.id);html+=`<g class="design-node ${col===2?'proposal':''}" data-design-group="${E(ids.join('|'))}" role="button" tabindex="0" aria-label="${E(text)}"><title>${E(text)}</title><rect class="design-box" x="${xs[col]}" y="${y-32}" width="${box}" height="64" rx="2"/>${lines.map((line,i)=>`<text class="design-title" x="${xs[col]+12}" y="${y-(lines.length-1)*7+i*14+4}">${E(line)}</text>`).join('')}</g>`;}));
    html+='</svg>';$('design-graph').innerHTML=html;
  }
  function articleViews() {
    $('article-coverage').innerHTML=articles.map(a=>{const linked=a.sections.filter(s=>(s.source_ids || []).length).length;return `<div class="coverage-card"><p class="eyebrow">${E(a.id)} · ${E(a.language || 'Language not recorded')}</p><h3>${E(a.title)}</h3><div class="coverage-track"><span style="width:${a.sections.length?linked/a.sections.length*100:0}%"></span></div><p>${linked}/${a.sections.length} sections linked to the public record</p></div>`;}).join('');
    $('article-sections').innerHTML=articles.map(a=>`<article class="article-group"><p class="eyebrow">${E(a.id)} / Selected argument sections</p><h3>${E(a.title)}</h3><p class="article-source-note">${E(a.source_note || '')}</p>${a.sections.map(s=>`<section class="article-section ${(s.source_ids || []).some(id=>visibleIds.has(id)) || state.filters.thread==='all'&&state.filters.speaker==='all'&&state.filters.phase==='all'&&state.filters.theme==='all'?'':'filtered-out'}" data-section="${E(s.id)}"><div class="article-number">${E(s.id)}</div><div><button class="section-title" data-source="${E(s.id)}">${E(s.title)} ↗</button><p class="excerpt">${E(s.excerpt)}</p><p class="representation-label">${E(pretty(s.representation || 'selected_excerpt'))} · Provisional alignment</p>${buttons(s.source_ids)}${!(s.source_ids || []).length?'<p class="representation-label">No public source alignment recorded.</p>':''}</div></section>`).join('')}</article>`).join('');
  }
  function showDesign(ids) {
    const links=(data.design_links || []).filter(d=>ids.includes(d.id));if(!links.length)return;
    inspector(links.length===1?links[0].principle:'A proposed design connection','Theme → principle → proposal · provisional',links.map(d=>`<p class="inspector-meta">${E(name(themes,d.theme))}</p><h3>${E(d.principle)}</h3><p><strong>${E(d.proposal)}</strong></p><p>${E(d.rationale)}</p>${buttons([...(d.evidence_ids || []),...(d.article_ids || [])])}<hr class="inspector-rule">`).join(''),links.flatMap(d=>d.evidence_ids || []));
  }
  function methodDetails() {
    const flat=[];
    for(const [key,value] of Object.entries(data.method || {})) if(value!==null) flat.push([pretty(key),typeof value==='object'?JSON.stringify(value):String(value)]);
    for(const metric of ['lexical','semantic']){const m=data[metric];if(m){flat.push([`${metric} availability`,m.available?'Available':'Unavailable']);for(const key of ['method','model','model_id','revision','reason'])if(m[key])flat.push([`${metric} ${pretty(key)}`,typeof m[key]==='object'?JSON.stringify(m[key]):String(m[key])]);}}
    $('method-details').innerHTML=`<details class="method-details"><summary>Computed method metadata</summary><dl>${flat.map(([key,value])=>`<dt>${E(key)}</dt><dd>${E(value)}</dd>`).join('')}</dl></details>`;
  }
  function render() {visible=filterMessages(messages,state.filters);visibleIds=new Set(visible.map(m=>m.id));messageMap();relationshipMap();patterns();observedPatterns();recurrence();design();articleViews();updateSelection();document.dispatchEvent(new CustomEvent('confession:render',{detail:{data,inspector,visibleIds:[...visibleIds]}}));}
  document.addEventListener('click',event=>{
    const target=event.target.closest('[data-flow-thread],[data-message],[data-source],[data-relation],[data-episode],[data-heatmap],[data-profile],[data-sim-source],[data-network-edge],[data-design],[data-design-group],[data-pattern]');if(!target)return;
    if(target.dataset.flowThread){
      const thread=data.threads.find(t=>t.id===target.dataset.flowThread);
      if(thread)evidenceList(thread.label,'Select a turn to read its public excerpt or editorial note.',messages.filter(m=>m.thread===thread.id).map(m=>m.id),thread.id+' · Thread');
    }
    else if(target.dataset.message)showMessage(target.dataset.message);
    else if(target.dataset.source){if(byId.has(target.dataset.source))showMessage(target.dataset.source);else if(articlesById.has(target.dataset.source))showArticle(target.dataset.source);else showSection(target.dataset.source);}
    else if(target.dataset.relation)showRelation(target.dataset.relation);
    else if(target.dataset.pattern)showPattern(target.dataset.pattern);
    else if(target.dataset.episode){const ep=data.featured.find(e=>e.id===target.dataset.episode);evidenceList(ep.title,ep.description,[...(ep.message_ids || []),...(ep.article_ids || [])],'Featured inquiry episode');}
    else if(target.dataset.heatmap){const i=+target.dataset.row,j=+target.dataset.col;if(target.dataset.heatmap==='theme'){const ids=visible.filter(m=>m.eligible&&m.themes.includes(themes[i].id)&&m.functions.includes(functions[j].id)).map(m=>m.id);evidenceList(`${themes[i].label} × ${functions[j].label}`,`${ids.length} of ${themeStats.denominators[i]} eligible messages with this theme also carry this function.`,ids,'Theme × function');}else{const t=transitionStats[target.dataset.heatmap],pairs=t.evidence[i][j];inspector(`${pretty(functions[i].id)} → ${pretty(functions[j].id)}`,`${target.dataset.heatmap==='human_to_assistant'?'Human → AI':'AI → Human'} · ${formatPercent(t.rates[i][j])}`,`<p>${pairs.length} of ${t.denominators[i]} consecutive eligible pairs beginning with the source function also contain the target function. Both turns must match the active filters.</p>${pairs.map(p=>`<div class="evidence-item"><p class="relation-label">${E(p.source)} → ${E(p.target)}</p>${buttons([p.source,p.target])}</div>`).join('')}${!pairs.length?'<p>No matching pairs.</p>':''}`,pairs.flatMap(p=>[p.source,p.target]));}}
    else if(target.dataset.profile){const definition=functions.find(f=>f.id===target.dataset.profile),ids=visible.filter(m=>m.eligible&&m.speaker===target.dataset.role&&m.functions.includes(target.dataset.profile)).map(m=>m.id),denom=visible.filter(m=>m.eligible&&m.speaker===target.dataset.role).length;evidenceList(`${roleLabel(target.dataset.role)} · ${name(functions,target.dataset.profile)}`,`${definition?.description || ''} Calculation: ${ids.length} eligible messages bearing this code ÷ ${denom} eligible messages by this speaker = ${formatPercent(denom?ids.length/denom:null)}. Active filters apply to both counts. The same definition applies to both speakers; a question can also introduce a distinction or proposal. These frequencies do not measure intellectual value or authorship share.`,ids,'Coded function · supporting excerpts');}
    else if(target.dataset.simSource){let extras='';if(target.dataset.recurrence){const r=data.recurrences.find(r=>r.id===target.dataset.recurrence&&(r.metric || 'lexical')===state.metric),p=r?.earlier_nonadjacent;if(p)extras=`<p class="context-note">Candidate pool: ${p.candidate_count ?? r.earlier_candidate_count ?? 'not recorded'} earlier non-adjacent eligible messages. Local position gap: ${p.position_gap ?? 'not recorded'}. ${p.excluded_between?.length?`${p.excluded_between.length} excluded turns lie between these sources.`:'No excluded turns lie between these sources.'} ${p.tied_ids?.length>1?`${p.tied_ids.length} sources tie for this maximum.`:''}</p>`;}showPair(target.dataset.simSource,target.dataset.simTarget,target.dataset.score===''?null:+target.dataset.score,`${pretty(state.metric)} comparison`,extras);}
    else if(target.dataset.networkEdge!==undefined){
      const edge=$('neighbour-network')._edges[+target.dataset.networkEdge],metric=data[state.metric],i=metric?.ids?.indexOf(edge.source),j=metric?.ids?.indexOf(edge.target),score=metric?.available&&i>=0&&j>=0?metric.matrix[i][j]:null;
      const extras=`<p class="context-note">${edge.similarity?`This pair is selected by the ${state.metric} k=${state.k} ${state.mode} neighbourhood.`:`This pair is retained because of its documented relationship. It is not selected by the current similarity neighbourhood.`} The numeric similarity is unchanged. Interpretation and retrieval are separate evidence channels.</p>${edge.relationships.length?`<h3>Documented relationships</h3>${edge.relationships.map(r=>`<div class="evidence-item"><button data-relation="${E(r.id)}">${E(r.source)} → ${E(r.target)}<small>${E(pretty(r.type))} · provisional</small></button><p>${E(r.rationale)}</p></div>`).join('')}`:''}`;
      showPair(edge.source,edge.target,score,edge.kind==='documented'?'Documented relationship':edge.kind==='both'?'Similarity + documented relationship':`${pretty(state.metric)} neighbour`,extras);
    }
    else if(target.dataset.design)showDesign([target.dataset.design]);
    else if(target.dataset.designGroup)showDesign(target.dataset.designGroup.split('|'));
  });
  document.addEventListener('keydown',event=>{
    const target=event.target;
    if(target.matches('[data-matrix-row]')&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key)){
      event.preventDefault();const row=+target.dataset.matrixRow+(event.key==='ArrowDown'?1:event.key==='ArrowUp'?-1:0),col=+target.dataset.matrixCol+(event.key==='ArrowRight'?1:event.key==='ArrowLeft'?-1:0),next=$('recurrence-matrix').querySelector(`[data-matrix-row="${row}"][data-matrix-col="${col}"]`);if(next){target.setAttribute('tabindex','-1');next.setAttribute('tabindex','0');next.focus();}
    }else if(target.matches('svg [role="button"]')&&['Enter',' '].includes(event.key)){event.preventDefault();target.dispatchEvent(new MouseEvent('click',{bubbles:true}));}
    else if(event.key==='Escape'&&$('inspector').classList.contains('has-selection'))$('close-inspector').click();
  });
  $('filters').addEventListener('change',event=>{state.filters[event.target.name]=event.target.value;render();});
  $('filters').addEventListener('reset',()=>{state.filters={thread:'all',speaker:'all',phase:'all',theme:'all'};requestAnimationFrame(render);});
  $('similarity-mode').addEventListener('change',event=>{state.metric=event.target.value;recurrence();updateSelection();});
  $('theme-measure').addEventListener('change',event=>{state.themeMeasure=event.target.value;patterns();updateSelection();});
  for(const [id,key] of [['relation-type','relationType'],['relation-source-thread','relationSourceThread'],['relation-target-thread','relationTargetThread']])$(id).addEventListener('change',event=>{state[key]=event.target.value;relationshipMap();updateSelection();});
  $('all-patterns').addEventListener('click',()=>{state.allPatterns=!state.allPatterns;observedPatterns();});
  $('graph-k').addEventListener('change',event=>{state.k=+event.target.value;network();updateSelection();});
  $('graph-mode').addEventListener('change',event=>{state.mode=event.target.value;network();updateSelection();});
  $('graph-relationships').addEventListener('change',event=>{state.includeDocumented=event.target.checked;network();updateSelection();});
  $('close-inspector').addEventListener('click',()=>{$('inspector').classList.remove('has-selection');state.selected.clear();$('inspector-content').innerHTML='<h2>Follow a<br><em>connection.</em></h2><p>Select a message, cell, edge or section to inspect its public text and analytical basis.</p>';updateSelection();});
  overview();render();methodDetails();$('load-status').textContent='';
}
if(typeof document!=='undefined') {
  const version=document.querySelector('meta[name="confession-data-version"]')?.content;
  fetch('data/confession-analysis.json'+(version?'?v='+encodeURIComponent(version):'')).then(response=>{if(!response.ok)throw new Error(`HTTP ${response.status}`);return response.json();}).then(app).catch(error=>{document.getElementById('load-status').innerHTML=`The interactive record could not be loaded. <a href="data/confession-analysis.json">Open the public data</a> or reload this page. <span class="tiny-note">${escapeHTML(error.message)}</span>`;});
}
