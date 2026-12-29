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
const sequence = steps.filter(n=>n.kind==='human'||n.kind==='ai').map(n=>n.id);
export const exchange = {
  nodes: steps,
  edges: [
    ...sequence.slice(1).map((id,i)=>[sequence[i],id]),
    ['m44','principle'],['m60','paper2'],
    ...returns.map(({from,to,label})=>[from,to,'feedback',label])
  ]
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
  download(exchange,'exchange');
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
      }else if(!stacked&&to==='principle'){
        const fork=a.l+a.w*.16,mid=(a.b+b.t)/2;
        trace(null,[fork,a.b+5],[fork,mid],[b.x,mid],[b.x,b.t-8]);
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

if(typeof document!=='undefined'){
  mountOverview(document.getElementById('thread-flow'));
  mountExchange(document.getElementById('exchange-flow'));
  const reveal=()=>{
    if(location.hash==='#argument-flow')document.getElementById('argument-flow').open=true;
  };
  window.addEventListener('hashchange',reveal);
  reveal();
}
