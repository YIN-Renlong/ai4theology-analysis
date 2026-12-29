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

const steps = [
  human(41,'If a person changes accounts, could AI still appeal to that person’s conscience?'),
  ai(42,'Identifying a person and addressing that person morally are two distinct capacities.'),
  node('caution','qualification','F1-042 · AI qualification','How often people would evade identification remains uncertain.','F1-042'),
  human(43,'Even if we do not know how often identification will fail, should that possibility already inform the design?'),
  node('coverage','human','F1-043 · Renlong’s comparison','Targeted reporting depends on a link to a person. Conversation can continue with or without that link.','F1-043'),
  ai(44,'Reconsiders the engineering objection and models the two cases.'),
  node('known','case','Identification possible','Both external intervention and moral dialogue may be possible.','F1-044'),
  node('unknown','case','Identification unavailable','Targeted intervention may fail while moral dialogue remains possible.','F1-044'),
  node('principle','insight','The identity-invariance principle','Losing the ability to identify a person need not mean losing the ability to address them morally.','A2-S02'),
  human(45,'Could this capacity become an occasion for conversion?'),
  ai(46,'Ezekiel 33 connects the duty to warn with the call to turn and live, and to make restitution.'),
  human(47,'Can AI invite someone to repent while reporting that same person?'),
  ai(48,'Proposes separate settings for pastoral dialogue and reporting.'),
  human(49,'Would people actually use a separate pastoral AI?'),
  ai(50,'Revises the proposal. A shared model could serve distinct purposes under separate rules and authorities.'),
  human(51,'Would people trust a promise of confidentiality if a reporting threshold could be crossed?'),
  ai(52,'The terms of confidentiality must be clear before someone speaks.'),
  human(53,'How could a penitent verify that the provider cannot read the conversation?'),
  ai(54,'Asks what the system promises and what evidence could substantiate that promise.'),
  node('draft','draft','F1-055–058 · Drafting','The appendix becomes a second article.','F1-058'),
  human(59,'Asks to restore the missing mathematical models and the steps that led to them.'),
  ai(60,'Restores the models and the history of the argument in the revised draft.'),
  article(2)
];
const returns = [
  ['m44','caution','right','Revises the earlier assessment'],
  ['principle','m41','left','Develops the original observation'],
  ['m46','principle','left','Reopens the meaning of moral intervention'],
  ['m50','m48','left','Rethinks the original design'],
  ['m54','m50','left','Adds constraints on the design'],
  ['m59','m44','right','Recovers the earlier formalisation']
];
const sequence = steps.map(n=>n.id).filter(id=>id!=='unknown');
export const exchange = {
  nodes: steps,
  edges: [
    ...sequence.slice(1).map((id,i)=>[sequence[i],id]),
    ['m44','unknown'],['unknown','principle'],
    ...returns.map(([a,b,side,label])=>[a,b,'feedback',label,side])
  ]
};

export function mermaid(graph) {
  const rows=['flowchart TD'];
  for (const n of graph.nodes) {
    const label=[n.label,n.text].filter(Boolean).join('<br/>');
    rows.push('    n_'+n.id+'["'+label+'"]:::'+n.kind);
  }
  for (const [from,to,type,label] of graph.edges) {
    rows.push('    n_'+from+(type?' -.->':' -->')+(label?'|"'+label+'"|':'')+' n_'+to);
  }
  rows.push('    classDef human,thread fill:#254f56,color:#fff,stroke:#254f56',
    '    classDef ai,qualification fill:#995531,color:#fff,stroke:#995531',
    '    classDef opening,paper fill:#172b3b,color:#fff,stroke:#172b3b',
    '    classDef insight fill:#e8ebe2,color:#172b3b,stroke:#254f56,stroke-width:2px',
    '    classDef topic,case,draft,bridge fill:#f6f3eb,color:#172b3b,stroke:#91a39b');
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
  if(n.note)button.append(element('span','fn-note',n.note));
  return button;
}

const ns='http://www.w3.org/2000/svg';
function mount(root,graph,name) {
  const isOverview=graph===overview;
  const src=document.querySelector('a[data-mermaid="'+name+'"]');
  src.href='data:text/plain;charset=utf-8,'+encodeURIComponent(mermaid(graph));
  const nodes=Object.fromEntries(graph.nodes.map(n=>[n.id,sourceNode(n)]));
  const lines=document.createElementNS(ns,'svg');
  lines.setAttribute('aria-hidden','true');
  lines.innerHTML='<defs>'+['main','return'].map((key,i)=>
    '<marker id="'+name+'-'+key+'" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0 L8 4 L0 8 Z" fill="'+(i?'#a35d38':'#597674')+'"/></marker>').join('')+'</defs>';
  const paths=document.createElementNS(ns,'g');
  lines.append(paths);
  root.append(lines);
  for(const [id,button] of Object.entries(nodes)){
    if(isOverview)button.style.gridArea=id;
    root.append(button);
  }
  if(isOverview){
    for(const [key,first,second] of [['pairA','analogy','surveillance'],['pairB','agency','identity']]){
      const group=element('div','flow-pair');
      group.style.gridArea=key;
      nodes[first].before(group);
      group.append(nodes[first],nodes[second]);
      nodes[key]=group;
    }
  }
  const tags=[];
  for(const [from,to,type,label] of graph.edges) {
    if(type!=='feedback')continue;
    const tag=element('button','flow-return',label);
    tag.type='button';
    const target=nodes[to].querySelector('.fn-label').textContent;
    tag.title=label+' · Return to '+target;
    tag.setAttribute('aria-label',tag.title);
    tag.append(element('span','flow-ref',to==='principle'?'Principle':target.split(' · ')[0]));
    tag.addEventListener('click',()=>{
      nodes[to].focus({preventScroll:true});
      nodes[to].scrollIntoView({block:'center'});
    });
    nodes[from].after(tag);
    tags.push(tag);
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
    const small=isOverview && nodes.pairA.offsetWidth>0;
    let edges=graph.edges;
    if(small)edges=[['opening','f3'],['opening','f1'],['f3','pairA'],['f1','pairB'],
      ['pairA','paper1'],['pairB','paper1'],['pairB','paper2'],
      ...graph.edges.filter(([start])=>['f2','paper1','appendix','paper2'].includes(start))];
    const fragment=document.createDocumentFragment();
    let index=0;
    for(const [from,to,type, ,side] of edges) {
      const a=pos[from], b=pos[to];
      let d;
      if(type==='feedback'){
        const tag=tags[index++];
        const gutter=pos.m41.left/2;
        const x=side==='left'?gutter:box.width-gutter;
        // Offset adjacent returns so outgoing and incoming arrowheads stay distinct.
        const y1=a.y-6, y2=b.y+6, sign=side==='left'?1:-1;
        d='M'+a[side]+' '+y1+' H'+(x+sign*10)+' Q'+x+' '+y1+' '+x+' '+(y1-10)+
          ' V'+(y2+10)+' Q'+x+' '+y2+' '+(x+sign*10)+' '+y2+' H'+(b[side]-sign*2);
        tag.style.left=x+'px';
        tag.style.top=(y1+y2)/2+'px';
      }else if(type==='editorial'){
        const y=a.y + (to==='paper1'?-1:1)*(a.bottom-a.top)*.2;
        d='M'+a.right+' '+y+' C'+(a.right+16)+' '+y+' '+(b.left-20)+' '+b.y+' '+(b.left-2)+' '+b.y;
      }else if(isOverview && to==='paper2' && from!=='appendix'){
        const x=small?box.width-(box.width-pos.paper1.right)/2:a.x;
        d='M'+(small?a.right-9:a.x)+' '+a.bottom+' Q'+x+' '+(a.bottom+8)+' '+x+' '+(a.bottom+15)+' V'+(b.y-10)+' Q'+x+' '+b.y+' '+(x-10)+' '+b.y+' H'+(b.right+2);
      }else{
        const dx=from==='m44'||from==='opening'||from==='f3'||from==='f1'?(b.x-a.x)*.25:0;
        const dest=to==='paper1'||to==='principle'?b.x+Math.max(-.36,Math.min(.36,(a.x-b.x)/box.width))*(b.right-b.left):b.x;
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

if(typeof document!=='undefined'){
  mount(document.getElementById('thread-flow'), overview, 'overview');
  mount(document.getElementById('exchange-flow'), exchange, 'exchange');
  const toggle=document.getElementById('show-feedback');
  const feedback=()=>document.getElementById('exchange-flow').classList.toggle('without-feedback',!toggle.checked);
  toggle.addEventListener('change',feedback);
  feedback();
  const reveal=()=>{
    if(location.hash==='#argument-flow')document.getElementById('argument-flow').open=true;
  };
  window.addEventListener('hashchange',reveal);
  reveal();
}
