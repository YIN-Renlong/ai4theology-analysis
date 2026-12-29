// The drawings and the downloadable Mermaid use the same public source IDs and links.
// Grouping the four topics in pairs keeps both branches legible on small screens.
const node = (id, kind, label, text, source, note) => ({id, kind, label, text, source, note});
const turn = (n, kind, text, id = 'm'+n) => {
  const source = 'F1-0'+n;
  return node(id, kind, source+' · '+(kind === 'human' ? 'Renlong' : 'AI'), text, source);
};
const human = (n, text, id) => turn(n, 'human', text, id);
const ai = (n, text, id) => turn(n, 'ai', text, id);
const article = (n, note) => node('paper'+n, 'paper', n===1?'Article I':'Article II',
  n===1?'The Confessional Affordance Without a Confessional Covenant':'Can a Penitent Trust an AI?', 'A'+n, note);

export const overview = {
  nodes: [
    node('opening','opening','The initial question','Was the disclosure of a private AI conversation morally justified?', 'F3-001'),
    node('f3','thread','F3 · 38 messages','Confession, disclosure and institutional power','F3'),
    node('f1','thread','F1 · 62 messages','Conversion, engineering and trust','F1'),
    node('analogy','topic','','The limits of the confessional analogy','A1-S03'),
    node('surveillance','topic','','De-escalation and surveillance','A1-S11'),
    node('agency','topic','','Human agency and the protection of others','A1-S17'),
    node('identity','topic','','Identity, moral address and confidentiality','A2-S02'),
    node('f2','thread','F2 · 28 messages','Translation, interpretation and source corrections','F2'),
    article(1,'F2 · Protection and legitimacy'),
    node('appendix','bridge','','An appendix becomes an independent inquiry','F1-053'),
    article(2,'F2 · The sacramental seal'),
    node('trust','insight','The new question','Under what conditions could confidentiality become a verifiable property of an AI system?', 'A2-S15')
  ],
  edges: [
    ['opening','f3'],['opening','f1'],
    ['f3','analogy'],['f3','surveillance'],['f1','agency'],['f1','identity'],
    ['analogy','paper1'],['surveillance','paper1'],['agency','paper1'],['identity','paper2'],
    ['f2','paper1','editorial','Protection and legitimacy'],['f2','paper2','editorial','The sacramental seal'],
    ['paper1','appendix'],['appendix','paper2'],['paper2','trust']
  ]
};

// The article’s later formulation branches off the comparison in F1-044.
// It is a reading of the exchange, not an extra turn in the transcript.
const steps = [
  article(1),
  node('origin','insight','The former appendix · Article II §1','What happens once people know that a conversation may be reported?','A2-S01'),
  human(41,'If someone changes accounts, could AI still appeal to that person’s conscience?'),
  ai(42,'Identification and moral dialogue are distinct. How often people evade identification remains uncertain.'),
  human(43,'Should we design for that possibility even if its frequency is unknown?'),
  {...ai(44,'Compare two cases. Where could each intervention work?'), cases:[
    {label:'Identifiable', text:'Targeted reporting and dialogue may both be possible.'},
    {label:'Unidentified', text:'Dialogue may remain possible when targeted reporting fails.'}
  ]},
  node('principle','insight','Article II · §2 · Identity invariance','An appeal to conscience can remain possible when identification fails.','A2-S02'),
  human(45,'Could an appeal to conscience become an occasion for conversion?'),
  ai(46,'Ezekiel 33 connects warning with the call to turn, live and make restitution.'),
  human(47,'Can AI invite someone to repent while reporting that same person?'),
  ai(48,'An AI dedicated to pastoral dialogue?'),
  human(49,'Would people actually use a separate pastoral AI?'),
  ai(50,'One model could serve distinct purposes under separate authorities.'),
  human(51,'Would people trust a reporting threshold?'),
  ai(52,'State the rules before anyone speaks.'),
  human(53,'Can the penitent verify who has access?'),
  ai(54,'Require evidence for the promise of confidentiality.'),
  human(55,'Develop the appendix into a separate article on trust.'),
  ai(56,'The first draft repeats ground covered in Article I.'),
  human(57,'Begin with the problem raised in the appendix.'),
  ai(58,'The new draft begins with the possibility of evading identification.'),
  human(59,'Restore the missing mathematical models and the reasoning that led to them.'),
  ai(60,'The revised draft recovers the models and the history of the objections.'),
  node('correction','ai','F2-028 · AI · Parallel thread','The exception for professional secrets does not apply to the sacramental seal.','F2-028'),
  human(61,'Should the paragraph distinguish the two more carefully?'),
  ai(62,'The revision distinguishes the sacramental seal, professional secrecy and the extra-sacramental internal forum.'),
  article(2)
];
const returns = [
  {id:'r1', from:'m44', to:'m42', label:'Reframes uncertainty',
    note:'Frequency is still unknown. The possibility of failure now informs design.'},
  {id:'r2', from:'principle', to:'m41', label:'Formalises the initial insight',
    note:'The article generalises the observation about changing accounts into the identity-invariance principle.'},
  {id:'r3', from:'m46', to:'principle', label:'Connects conscience to conversion',
    note:'What can a conversation invite someone to do when identification fails?'},
  {id:'r4', from:'m50', to:'m48', label:'Rethinks separation',
    note:'Separate purposes and powers can coexist within one model.'},
  {id:'r5', from:'m54', to:'m50', label:'Tests the promise',
    note:'What evidence would show that the provider cannot read a disclosure?'},
  {id:'r6', from:'m59', to:'m44', label:'Restores the coverage comparison',
    note:'In 044 the model compares whom each intervention could reach. In 059 Renlong asks for that distinction to be restored in the draft.'},
];
const sequence = steps.filter(n=>/^m\d+$/.test(n.id)).map(n=>n.id);
export const exchange = {
  nodes: steps,
  edges: [
    ['paper1','origin'],['origin','m41'],
    ...sequence.slice(1).map((id,i)=>[sequence[i],id]),
    ['m44','principle'],['correction','m61'],['m62','paper2'],
    ...returns.map(({from,to,label})=>[from,to,'feedback',label])
  ]
};

// These are readings across the two articles. The numbers refer to the
// public sections, whose excerpts and message alignments come from the atlas.
export const comparisons = [
  {id:'conversion', first:[16], second:[2,3], verb:'Develops',
    earlier:'Could persuasion help someone turn away from harm?',
    later:'An appeal to conscience can still reach someone the provider cannot identify.',
    reading:'Article II takes the possibility of conversion seriously even where identification fails. Whether that appeal prevents harm remains an open question.'},
  {id:'dialogue', first:[11], second:[4,11], verb:'Revisits',
    earlier:'Care and surveillance can coexist in one conversation.',
    later:'Can AI continue to ask questions once reporting begins?',
    reading:'A conversation may help someone step back from violence while also producing evidence. Article II asks who directs the questions and what use may be made of the replies.'},
  {id:'seal', first:[18,19], second:[5], verb:'Clarifies',
    earlier:'What does the sacramental seal protect?',
    later:'What confidentiality can an AI forum truthfully promise?',
    reading:'The revision distinguishes the sacramental seal, professional secrecy and the extra-sacramental internal forum. A limit on the provider’s access does not confer sacramental status.',
    revision:['F2-028','F1-061','F1-062']},
  {id:'verification', first:[25], second:[7,8,9], verb:'Tests',
    earlier:'Confidentiality depends on how the system handles a disclosure.',
    later:'How could a penitent verify who has access and which signals can leave?',
    reading:'Article II asks what evidence could warrant trust. A system might send a signal that triggers intervention even if nobody outside the conversation reads the transcript.'},
  {id:'roles', first:[12], second:[6,10,13], verb:'Reconsiders',
    earlier:'A single interface can bring several institutional roles together.',
    later:'Who should control the model, pastoral guidance and decisions to disclose?',
    reading:'The proposal separates powers within a shared system. Article II asks what responsibilities belong to the provider, the Church and independent reviewers.'},
  {id:'protection', first:[27], second:[12], verb:'Extends',
    earlier:'Do more reports mean that fewer people are harmed?',
    later:'How might reporting change who speaks and what remains observable?',
    reading:'Both articles question the use of report counts as a measure of safety. Article II proposes comparing how people respond to different systems and whether those at risk receive protection.'},
  {id:'authority', first:[14], second:[15], verb:'Reframes',
    earlier:'Technical competence alone cannot establish legitimate authority.',
    later:'Who may govern a conversation that touches another person’s conscience?',
    reading:'The concluding question connects power over the system with moral authority. Who holds the keys, who can change the rules, and who can act on a disclosure?'}
];
const sectionId=(article,n)=>'A'+article+'-S'+String(n).padStart(2,'0');
const sectionLabel=(article,numbers)=>'Article '+(article===1?'I':'II')+' · '+
  (numbers.length===1?'§':'§§')+(numbers.every((n,i)=>n===numbers[0]+i)&&numbers.length>1
    ? numbers[0]+'–'+numbers.at(-1) : numbers.join(', '));
const pairNode=(pair,first)=>{
  const part=first?1:2, sections=first?pair.first:pair.second;
  return node(pair.id+(first?'I':'II'),first?'topic':'insight',sectionLabel(part,sections),
    first?pair.earlier:pair.later,sectionId(part,sections[0]));
};
const adaptation=node('adaptation','insight','Article II · §1 · The appendix',
  'If people change accounts to avoid reporting, what can the conversation still achieve?', 'A2-S01');
const conflict=node('conflict','insight','Article II · §14 · The unresolved conflict',
  'Reporting may protect someone at risk. Could it also deter others from seeking help?', 'A2-S14');
const ending=comparisons.at(-1);
const strands=comparisons.slice(0,-1);
export const argument={
  nodes:[...exchange.nodes,adaptation,...strands.flatMap(p=>[pairNode(p,false),pairNode(p,true)]),
    conflict,pairNode(ending,false),pairNode(ending,true)],
  edges:[...exchange.edges,['paper2','adaptation'],
    ...strands.flatMap(p=>[['adaptation',p.id+'II'],[p.id+'II','conflict']]),
    ...comparisons.map(p=>[p.id+'II',p.id+'I','feedback',p.verb]),
    ['conflict','adaptation','feedback','Reopens the problem of adaptation'],
    ['conflict',ending.id+'II']]
};

export function mermaid(graph) {
  const rows=['flowchart TD'];
  for (const n of graph.nodes) {
    const cases=(n.cases||[]).map(c=>c.label+' — '+c.text);
    const label=[n.label,n.text,...cases].filter(Boolean).join('<br/>');
    rows.push('    n_'+n.id+'["'+label+'"]:::'+n.kind);
  }
  for (const [from,to,type,label] of graph.edges) {
    rows.push('    n_'+from+(type==='editorial'?' -.->':' -->')+(label?'|"'+label+'"|':'')+' n_'+to);
  }
  rows.push('    classDef human,thread fill:#254f56,color:#fff,stroke:#254f56',
    '    classDef ai,qualification fill:#995531,color:#fff,stroke:#995531',
    '    classDef opening,paper fill:#172b3b,color:#fff,stroke:#172b3b',
    '    classDef insight fill:#e8ebe2,color:#172b3b,stroke:#254f56,stroke-width:2px',
    '    classDef topic,case,draft,bridge fill:#f6f3eb,color:#172b3b,stroke:#91a39b');
  const feedback=graph.edges.flatMap((e,i)=>e[2]==='feedback'?[i]:[]);
  if(feedback.length)rows.push('    linkStyle '+feedback.join(',')+' stroke:#9f4822,stroke-width:3px');
  return rows.join('\n')+'\n';
}

function element(tag, cls, text) {
  const e=document.createElement(tag);
  e.className=cls;
  if(text)e.textContent=text;
  return e;
}
function sourceNode(n) {
  const button=element('button','flow-node fn-'+n.kind);
  button.type='button';
  button.dataset.step=n.id;
  const key=/^F\d$/.test(n.source)?'flowThread':/^F\d-/.test(n.source)?'message':'source';
  button.dataset[key]=n.source;
  button.title='Inspect '+n.source;
  if(n.label)button.append(element('span','fn-label',n.label));
  button.append(element('span','fn-copy',n.text));
  if(n.cases){
    const split=element('span','flow-cases');
    for(const {label,text} of n.cases){
      const item=element('span','');
      item.append(element('b','',label),text);
      split.append(item);
    }
    button.append(split);
  }
  if(n.note)button.append(element('span','fn-note',n.note));
  return button;
}

const ns='http://www.w3.org/2000/svg';
function download(graph,name) {
  const src=document.querySelector('a[data-mermaid="'+name+'"]');
  src.href='data:text/plain;charset=utf-8,'+encodeURIComponent(mermaid(graph));
}

function mountOverview(root) {
  const graph=overview, name='overview';
  download(graph,name);
  const nodes=Object.fromEntries(graph.nodes.map(n=>[n.id,sourceNode(n)]));
  const lines=document.createElementNS(ns,'svg');
  lines.setAttribute('aria-hidden','true');
  lines.innerHTML='<defs>'+['main','return'].map((key,i)=>
    '<marker id="'+name+'-'+key+'" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0 L8 4 L0 8 Z" fill="'+(i?'#a35d38':'#597674')+'"/></marker>').join('')+'</defs>';
  const paths=document.createElementNS(ns,'g');
  lines.append(paths);
  root.append(lines);
  for(const [id,button] of Object.entries(nodes)){
    button.style.gridArea=id;
    root.append(button);
  }
  for(const [key,first,second] of [['pairA','analogy','surveillance'],['pairB','agency','identity']]){
    const group=element('div','flow-pair');
    group.style.gridArea=key;
    nodes[first].before(group);
    group.append(nodes[first],nodes[second]);
    nodes[key]=group;
  }
  function draw(){
    const box=root.getBoundingClientRect();
    if(!box.width)return;
    const pos={};
    for(const [id,e] of Object.entries(nodes)){
      const b=e.getBoundingClientRect();
      const left=b.left-box.left, top=b.top-box.top;
      pos[id]={left,top,right:left+b.width,bottom:top+b.height,x:left+b.width/2,y:top+b.height/2};
    }
    const small=nodes.pairA.offsetWidth>0;
    let edges=graph.edges;
    if(small)edges=[['opening','f3'],['opening','f1'],['f3','pairA'],['f1','pairB'],
      ['pairA','paper1'],['pairB','paper1'],['pairB','paper2'],
      ...graph.edges.filter(([start])=>['f2','paper1','appendix','paper2'].includes(start))];
    const fragment=document.createDocumentFragment();
    for(const [from,to,type] of edges) {
      const a=pos[from], b=pos[to];
      let d;
      if(type==='editorial'){
        const y=a.y + (to==='paper1'?-1:1)*(a.bottom-a.top)*.2;
        d='M'+a.right+' '+y+' C'+(a.right+16)+' '+y+' '+(b.left-20)+' '+b.y+' '+(b.left-2)+' '+b.y;
      }else if(to==='paper2' && from!=='appendix'){
        const x=small?box.width-(box.width-pos.paper1.right)/2:a.x;
        d='M'+(small?a.right-9:a.x)+' '+a.bottom+' Q'+x+' '+(a.bottom+8)+' '+x+' '+(a.bottom+15)+' V'+(b.y-10)+' Q'+x+' '+b.y+' '+(x-10)+' '+b.y+' H'+(b.right+2);
      }else{
        const dx=from==='opening'||from==='f3'||from==='f1'?(b.x-a.x)*.25:0;
        const dest=to==='paper1'?b.x+Math.max(-.36,Math.min(.36,(a.x-b.x)/box.width))*(b.right-b.left):b.x;
        const mid=(a.bottom+b.top)/2;
        d='M'+(a.x+dx)+' '+a.bottom+' C'+(a.x+dx)+' '+mid+' '+dest+' '+mid+' '+dest+' '+(b.top-2);
      }
      const line=document.createElementNS(ns,'path');
      if(type)line.setAttribute('class','flow-'+type);
      line.setAttribute('d',d);
      line.setAttribute('marker-end','url(#'+name+'-'+(type?'return':'main')+')');
      fragment.append(line);
    }
    paths.replaceChildren(fragment);
  }
  const observer=new ResizeObserver(draw);
  observer.observe(root);
  for(const n of Object.values(nodes))observer.observe(n);
  draw();
}

function mountExchange(map) {
  download(argument,'exchange');
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('class','tracks');
  svg.setAttribute('aria-hidden','true');
  svg.innerHTML=`<defs>
<marker id="aac-next" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L9 4.5L0 9Z" fill="var(--course)"/></marker>
<marker id="aac-back" markerWidth="12" markerHeight="12" refX="11" refY="6" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L12 6L0 12Z" fill="var(--loop)"/></marker>
</defs>`;
  const curves=document.createElementNS(ns,'g');
  svg.append(curves);
  map.append(svg);
  const nodes=Object.fromEntries(steps.map(n=>[n.id,sourceNode(n)]));
  const tags={};
  const ref=id=>id==='principle'?'§2':nodes[id].dataset.message.slice(-3);
  let active=null;

  // Place each keyboard-accessible comparison directly after its source.
  for(const n of steps){
    const button=nodes[n.id];
    if(['m55','m56','m57','m58'].includes(n.id))button.classList.add('draft');
    button.style.gridArea=n.id;
    button.id='argument-'+n.id;
    map.append(button);
    for(const {id,from,to,label,note} of returns){
      if(from!==n.id)continue;
      const tag=element('button','flow-return');
      tag.type='button';
      tag.style.gridArea=id;
      tag.dataset.return=id;
      tag.setAttribute('aria-expanded','false');
      const detail=element('span','explain',note);
      detail.hidden=true;
      tag.append(element('span','number',ref(from)+' → '+ref(to)),element('span','words',label),detail);
      tag.addEventListener('click',()=>{
        active=active===id?null:id;
        for(const link of returns){
          const open=link.id===active;
          tags[link.id].setAttribute('aria-expanded',String(open));
          tags[link.id].querySelector('.explain').hidden=!open;
        }
        for(const [key,button] of Object.entries(nodes)){
          button.classList.toggle('current',active!==null&&(key===from||key===to));
        }
        draw();
      });
      tags[id]=tag;
      map.append(tag);
    }
  }
  // Grid tracks set the size of each turn. Trace the arrows between the
  // measured edges so expanded notes and wrapped text keep their own space.
  function draw(){
    const frame=map.getBoundingClientRect();
    if(!frame.width||!frame.height)return;
    const box={};
    for(const [id,item] of Object.entries(nodes)){
      const rect=item.getBoundingClientRect();
      const l=rect.left-frame.left, t=rect.top-frame.top;
      box[id]={l,t,r:l+rect.width,b:t+rect.height,x:l+rect.width/2,y:t+rect.height/2,w:rect.width};
    }
    const stacked=box.m42.t>box.m41.b;
    const paths=document.createDocumentFragment();
    const rowGap=parseFloat(getComputedStyle(map).rowGap);
    // A rounded turn between straight segments. The corner cannot extend
    // beyond the midpoint of either segment, even on the narrowest screen.
    function trace(id,...points){
      const first=points[0],last=points[points.length-1];
      let d='M'+first.join(' ');
      for(let i=1;i<points.length-1;i++){
        const [x,y]=points[i];
        const [prevX,prevY]=points[i-1], [nextX,nextY]=points[i+1];
        const before=Math.hypot(x-prevX,y-prevY), after=Math.hypot(x-nextX,y-nextY);
        const radius=Math.min(id?42:20,before/2,after/2);
        if(!radius)continue;
        const inX=x+(prevX-x)*radius/before, inY=y+(prevY-y)*radius/before;
        const outX=x+(nextX-x)*radius/after, outY=y+(nextY-y)*radius/after;
        d+=' L'+inX+' '+inY+' Q'+x+' '+y+' '+outX+' '+outY;
      }
      const path=document.createElementNS(ns,'path');
      path.setAttribute('class','route'+(id?' return':'')+(id&&id===active?' active':''));
      path.setAttribute('d',d+' L'+last.join(' '));
      path.setAttribute('marker-end',id?'url(#aac-back)':'url(#aac-next)');
      if(id)path.dataset.edge=id;
      paths.append(path);
    }
    // Nested paths have separate lanes, including where two returns
    // touch the same turn (the principle and 050 on narrow screens).
    const outer=box.m41.l*(stacked ? .20 : .31);
    const inner=box.m41.l*.51;
    function sideReturn(id,a,b,x,dy=0,endDy=0){
      const left=x<a.l;
      trace(id,[left?a.l-5:a.r+5,a.y+dy],[x,a.y+dy],
        [x,b.y+endDy],[left?b.l-8:b.r+8,b.y+endDy]);
    }
    for(const [from,to,type] of exchange.edges){
      if(type==='feedback')continue;
      const a=box[from],b=box[to];
      if(stacked&&from==='m44'&&to==='m45'){
        // Continue to 045 around the article branch.
        const x=frame.width-inner;
        trace(null,[a.r+5,a.y+20],[x,a.y+20],[x,b.y],[b.r+8,b.y]);
      }else if(stacked&&from==='m60'){
        const x=frame.width-outer;
        trace(null,[a.r+5,a.y],[x,a.y],[x,b.y],[b.r+8,b.y]);
      }else if(!stacked&&(from==='correction'||['principle','m41','paper2'].includes(to))){
        const fork=to==='principle'?a.l+a.w*.16:a.x,mid=(a.b+b.t)/2;
        const end=to==='m61'?b.l+b.w*.84:b.x;
        trace(null,[fork,a.b+5],[fork,mid],[end,mid],[end,b.t-8]);
      }else if(b.t<a.b){
        const right=a.x<b.x;
        trace(null,[right?a.r+5:a.l-5,a.y],[right?b.l-8:b.r+8,b.y]);
      }else{
        // Longer gaps in the single column contain an interactive note.
        let x=a.x;
        if(stacked&&b.t-a.b>rowGap+1)x=a.l+a.w*(from==='m58' ? .13 : .87);
        trace(null,[x,a.b+5],[x,b.t-8]);
      }
    }
    for(const {id,from,to} of returns){
      const a=box[from],b=box[to];
      if(stacked){
        const x=id==='r6' ? frame.width-outer : id==='r1' ? inner : outer;
        const start=from==='principle'||from==='m50' ? -13 : 0;
        const end=to==='principle'||to==='m50' ? 13 : 0;
        sideReturn(id,a,b,x,start,end);
      }else if(id==='r1'||id==='r4'){
        // Mirrored returns around the objections in 043 and 049.
        const left=id==='r1',middle=left?box.m43:box.m49;
        const x=a.x+(left?-1:1)*a.w*.34,side=left?box.m41.l:box.m42.r;
        const lower=(a.t+middle.b)/2,upper=(b.b+middle.t)/2;
        trace(id,[x,a.t-5],[x,lower],[side,lower],[side,upper],[x,upper],[x,b.b+8]);
      }else if(id==='r3'){
        const low=(a.b+box.m47.t)/2,turn=a.l+a.w*.16,end=b.l+b.w*.065;
        trace(id,[turn,a.b+5],[turn,low],[end,low],[end,b.b+8]);
      }else if(id==='r6'){
        const long=frame.width-outer,pass=(a.b+box.m60.t)/2,centre=frame.width/2;
        trace(id,[a.r+5,a.y],[centre,a.y],[centre,pass],[long,pass],[long,b.y],[b.r+8,b.y]);
      }else{
        sideReturn(id,a,b,outer);
      }
    }
    curves.replaceChildren(paths);
  }

  const observer=new ResizeObserver(draw);
  observer.observe(map);
  for(const button of [...Object.values(nodes),...Object.values(tags)])observer.observe(button);
  draw();
}

// Reuse the public section excerpts and the dashboard's source inspector.
// A comparison has one tab per section, so a long passage can be read in place.
function mountArticleLinks({detail:{data}}){
  const root=document.getElementById('argument-pairs');
  const sections=new Map(data.articles.flatMap(a=>a.sections.map(s=>[s.id,s])));
  const messages=new Map(data.messages.map(m=>[m.id,m]));
  const turns=new Map(steps.filter(n=>/^F/.test(n.source)).map(n=>[n.source,document.getElementById('argument-'+n.id)]));
  const entries=[];
  let selected=null;
  function button(cls,text){
    const el=element('button',cls,text);
    el.type='button';
    return el;
  }
  function source(id,text){
    const link=button('compare-source',text);
    link.dataset.source=id;
    link.title=messages.get(id)?.title||sections.get(id)?.title||id;
    return link;
  }
  function column(label,ids){
    const card=element('div','passage-column');
    const choices=element('div','passage-options');
    choices.append(element('span','fn-label',label));
    const content=element('div','passage-content');
    content.setAttribute('aria-live','polite');
    function show(id){
      const s=sections.get(id);
      choices.querySelectorAll('button').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.passage===id)));
      const title=source(id,s.title+' ↗︎');
      const quote=element('blockquote','',s.excerpt);
      const refs=element('div','passage-turns');
      for(const message of s.source_ids)refs.append(source(message,message));
      content.replaceChildren(title,quote,element('span','fn-label','Related turns'),refs);
    }
    for(const id of ids){
      const tab=button('passage-tab','§'+sections.get(id).position);
      tab.dataset.passage=id;
      tab.setAttribute('aria-label',label+' §'+sections.get(id).position);
      tab.addEventListener('click',()=>show(id));
      choices.append(tab);
    }
    card.append(choices,content);
    show(ids[0]);
    return card;
  }

  function details(entry){
    const {pair,first,second,body}=entry;
    const summary=element('p','comparison-note',pair.reading);
    body.append(summary);
    if(pair.revision){
      const trail=element('div','revision-trail');
      trail.append(element('span','fn-label','Revision'));
      for(const id of pair.revision){
        trail.append(source(id,id),element('span','','→'));
      }
      trail.append(source('A2-S05','Article II §5'));
      body.append(trail);
    }
    const columns=element('div','passage-columns');
    columns.append(column(pair.loop?'Article II · Opening':'Article I',first),
      column(pair.loop?'Article II · Return':'Article II',second));
    body.append(element('p','passage-note','Selected passages in English translation'),columns);
    const close=button('comparison-close','Close comparison ↑');
    close.addEventListener('click',()=>select(null,entry));
    body.append(close);
  }

  function highlight(){
    const ids=selected?.ids||new Set();
    document.querySelectorAll('#exchange-flow .flow-node, .article-section').forEach(el=>{
      el.classList.toggle('in-comparison',ids.has(el.dataset.section||el.dataset.message||el.dataset.source));
    });
    root.classList.toggle('show-loop',Boolean(selected?.pair.loop));
  }
  function select(next,focus){
    const cursor=focus?.toggle;
    const previousTop=cursor?.getBoundingClientRect().top;
    if(selected){
      selected.body.hidden=true;
      selected.toggle.setAttribute('aria-expanded','false');
    }
    selected=next;
    if(next){
      if(!next.body.childElementCount)details(next);
      next.body.hidden=false;
      next.toggle.setAttribute('aria-expanded','true');
    }
    highlight();
    // Opening an item may have closed a long passage higher up the page.
    if(cursor){
      const top=cursor.getBoundingClientRect().top;
      cursor.focus({preventScroll:true});
      if(top<90||top>window.innerHeight-160||previousTop<90||top!==previousTop){
        cursor.scrollIntoView({block:'start',behavior:'instant'});
      }
    }
  }
  function connect(pair){
    const first=pair.first.map(n=>sectionId(pair.loop?2:1,n));
    const second=pair.second.map(n=>sectionId(2,n));
    const ids=new Set([...first,...second]);
    for(const id of [...ids])for(const turn of sections.get(id).source_ids)ids.add(turn);
    const row=element('div','argument-pair'+(pair.loop?' argument-conflict':''));
    row.id='compare-'+pair.id;
    const toggle=button('compare-toggle');
    const body=element('div','comparison-body');
    body.id='evidence-'+pair.id;
    body.hidden=true;
    toggle.setAttribute('aria-expanded','false');
    toggle.setAttribute('aria-controls',body.id);
    const entry={pair,first,second,ids,toggle,body,row};
    entries.push(entry);
    if(pair.loop){
      toggle.append(element('span','fn-label',conflict.label),element('span','compare-text',conflict.text),
        element('span','compare-verb','↶  Return to §1'));
    }else{
      for(const earlier of [true,false]){
        const n=pairNode(pair,earlier);
        const block=element('span',earlier?'compare-first':'compare-second');
        block.append(element('span','fn-label',n.label),element('span','compare-text',n.text));
        toggle.append(block);
        if(earlier){
          const relation=element('span','compare-verb',pair.verb);
          relation.append(element('i','compare-arrow'));
          toggle.append(relation);
        }
      }
    }
    const icon=element('span','compare-icon');
    icon.setAttribute('aria-hidden','true');
    toggle.append(icon);
    toggle.addEventListener('click',()=>select(selected===entry?null:entry,entry));
    row.append(toggle,body);
    root.append(row);
    return entry;
  }

  const opening=sourceNode(adaptation);
  opening.classList.add('argument-opening');
  root.append(opening);
  for(const pair of strands)connect(pair);
  const loop=connect({id:'conflict',loop:true,first:[1],second:[14],
    reading:'The opening question returns in §14. People may adapt to monitoring, while a confidential forum may limit intervention. The article leaves the relative risks open to investigation.'});
  connect(ending);
  const lines=document.createElementNS(ns,'svg');
  lines.setAttribute('class','article-tracks');
  lines.setAttribute('aria-hidden','true');
  root.prepend(lines);

  // The six branches share a rail. A single outer path returns from §14
  // to §1, including when one of the intervening comparisons is expanded.
  function draw(){
    const frame=root.getBoundingClientRect();
    if(!frame.width)return;
    const left=opening.getBoundingClientRect().left-frame.left;
    const right=frame.width-left, margin=left*.28;
    const middle=el=>{const r=el.getBoundingClientRect();return r.top-frame.top+r.height/2};
    const top=middle(opening), bottom=middle(loop.toggle);
    const bend=Math.min((left-margin-7)*.7,24);
    const rail=frame.width-margin;
    const paths=document.createDocumentFragment();
    function line(d,kind='branch',end=true){
      const el=document.createElementNS(ns,'path');
      el.setAttribute('d',d);
      el.setAttribute('class',kind);
      if(end)el.setAttribute('marker-end',kind==='reopen'?'url(#aac-back)':'url(#aac-next)');
      paths.append(el);
    }
    line(`M${left-4} ${bottom} H${margin+bend} Q${margin} ${bottom} ${margin} ${bottom-bend} V${top+bend} Q${margin} ${top} ${margin+bend} ${top} H${left-7}`,'reopen');
    line(`M${right+4} ${top} H${rail-bend} Q${rail} ${top} ${rail} ${top+bend} V${bottom-bend} Q${rail} ${bottom} ${rail-bend} ${bottom} H${right+7}`);
    for(const {toggle} of entries.slice(0,strands.length)){
      const y=middle(toggle.querySelector('.compare-second'));
      line(`M${rail} ${y} H${right+7}`);
    }
    const last=entries.at(-1).toggle.querySelector('.compare-second').getBoundingClientRect();
    const y=loop.row.getBoundingClientRect().bottom-frame.top;
    const lastY=last.top-frame.top;
    if(lastY-y>80){
      // On phones the earlier passage comes first. Go around it, so the
      // incoming arrow reaches §15 without crossing the return to Article I.
      const x=right-left*.55,midY=lastY+last.height/2;
      line(`M${x} ${y+4} v6 Q${x} ${y+18} ${x+9} ${y+18} H${rail-9} Q${rail} ${y+18} ${rail} ${y+27} V${midY-8} Q${rail} ${midY} ${rail-8} ${midY} H${right+7}`);
    }else{
      line(`M${last.left-frame.left+last.width/2} ${y+4} V${lastY-7}`);
    }
    lines.replaceChildren(paths);
  }
  const resize=new ResizeObserver(draw);
  for(const el of [root,opening,...entries.flatMap(e=>[e.row,e.toggle])])resize.observe(el);
  draw();
  document.addEventListener('confession:render',highlight);

  // Give a reader inspecting a passage or a turn a route back into the graph.
  document.addEventListener('confession:inspection',({detail:{id,content}})=>{
    const matches=entries.filter(e=>e.ids.has(id));
    if(!matches.length&&!turns.has(id))return;
    const nav=element('div','argument-nav');
    nav.append(element('span','fn-label','In Figure 02'));
    function jump(text,fn){
      const el=button('compare-source',text);
      el.addEventListener('click',()=>{
        document.getElementById('close-inspector').click();
        document.getElementById('argument-flow').open=true;
        fn();
      });
      nav.append(el);
    }
    if(id==='A2-S01'){
      for(const key of ['m53','m55','m57']){
        const step=steps.find(n=>n.id===key);
        const el=source(step.source,step.source+' · '+({m53:'The appendix',m55:'A separate article',m57:'A new opening'})[key]);
        nav.append(el);
      }
    }
    const turn=turns.get(id);
    if(turn)jump('Show '+id+' in the graph',()=>{
      turn.focus({preventScroll:true});
      turn.scrollIntoView({block:'center'});
    });
    for(const entry of matches){
      const {pair,first,second}=entry;
      const label=pair.loop?'II §1 ↔ II §14':
        sectionLabel(1,pair.first).replace('Article I · ','I ')+' ↔ '+sectionLabel(2,pair.second).replace('Article II · ','II ');
      jump(label,()=>{
        select(entry);
        const target=[...first,...second].find(key=>key===id)||
          [...first,...second].find(key=>sections.get(key).source_ids.includes(id));
        entry.body.querySelector('[data-passage="'+target+'"]')?.click();
        entry.toggle.focus({preventScroll:true});
        entry.toggle.scrollIntoView({block:'start'});
      });
    }
    content.querySelector('h2').after(nav);
  });
}

if(typeof document!=='undefined'){
  mountOverview(document.getElementById('thread-flow'));
  mountExchange(document.getElementById('exchange-flow'));
  document.addEventListener('confession:render',mountArticleLinks,{once:true});
  const reveal=()=>{
    if(['#argument-flow','#article-argument'].includes(location.hash))document.getElementById('argument-flow').open=true;
  };
  window.addEventListener('hashchange',reveal);
  reveal();
}
