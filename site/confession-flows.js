// The drawings and the downloadable Mermaid use the same public source IDs and links.
// Grouping the four topics in pairs keeps both branches legible on small screens.
const node = (id, kind, label, text, source, note) => ({id, kind, label, text, source, note});
const turn = (n, kind, action, text) => {
  const source = 'F1-0'+n;
  const label = source+' · '+(kind === 'human' ? 'Renlong' : 'AI');
  return {...node('m'+n, kind, label, text, source), action};
};
const human = (n, action, text) => turn(n, 'human', action, text);
const ai = (n, action, text) => turn(n, 'ai', action, text);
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

// Each action summarises what the speaker contributed in the recorded turn.
// Keep the insight, the comparison in prose and its formalisation distinct.
const draft={
  ...node('draft','draft','F1-055–058 · Editorial development',
    'Renlong asks AI to drop the material covered in Article I and begin with the problem raised in the appendix.',
    'F1-057','View all four turns'),
  action:'Reshapes Article II',
  sources:['F1-055','F1-056','F1-057','F1-058']
};
const steps = [
  article(1),
  node('origin','insight','The former appendix · Article II §1',
    'What happens once people know that a conversation may be reported?','A2-S01',
    'Renlong raises the problem in F1-041.'),
  human(41,'Identifies a hidden assumption',
    'Someone who changes accounts may evade identification, yet AI could still appeal to that person’s conscience.'),
  ai(42,'Names the distinction',
    'AI distinguishes identification from moral dialogue and questions how often people would evade identification.'),
  human(43,'Compares the two cases',
    'The design must allow for both cases. Targeted reporting needs a link to the person. Dialogue can continue with or without it.'),
  {...ai(44,'Revises and formalises',
    'AI accepts Renlong’s engineering objection and gives his comparison a mathematical form.'), cases:[
    {label:'Identifiable', text:'Targeted reporting and dialogue may both be possible.'},
    {label:'Unidentified', text:'Dialogue may remain possible when targeted reporting fails.'}
  ]},
  node('principle','insight','Article II · §2 · Identity invariance',
    'An appeal to conscience can remain possible when identification fails.','A2-S02',
    'Renlong · Insight and comparison (041, 043)\nAI · Mathematical formalisation (044)'),
  human(45,'Introduces a theological possibility',
    'Even when identification fails, a conversation could become an occasion for conversion and prevent harm at its source.'),
  ai(46,'Interprets Ezekiel 33',
    'The duty to warn accompanies a call to turn, live and make restitution.'),
  human(47,'Identifies a conflict',
    'An AI that secretly reports someone may undermine its invitation to that same person to repent.'),
  ai(48,'Proposes a separate system',
    'A dedicated pastoral AI could keep confidential dialogue separate from reporting.'),
  human(49,'Rejects the separate system',
    'People may never choose a pastoral AI. Renlong proposes integrating pastoral dialogue into systems they already use.'),
  ai(50,'Revises the design',
    'AI revises its proposal. A shared model could serve distinct purposes under separate authorities.'),
  human(51,'Challenges the threshold',
    'A penitent may distrust even a narrow reporting rule. Renlong relates this problem to his research on data deletion.'),
  ai(52,'Defines a prior condition',
    'The forum must state its terms before disclosure. A later risk assessment cannot decide what was promised.'),
  human(53,'Sets a test for trust',
    'A promise of confidentiality is insufficient. The provider should be technically unable to read the conversation.'),
  ai(54,'Examines implementation',
    'AI compares possible architectures and asks what evidence could verify the limits on access.'),
  draft,
  human(59,'Calls for the missing models',
    'Renlong insists on preserving the reasoning behind the models. Wider reach does not guarantee greater effectiveness.'),
  ai(60,'Revises the draft',
    'The draft restores the coverage models and the objections that shaped them.'),
  {...node('correction','ai','F2-028 · AI · Parallel thread',
    'The exception for professional secrets does not apply to the sacramental seal.','F2-028'),
    action:'Clarifies the exception'},
  human(61,'Compares the Catechism passages',
    'Renlong asks for a revision to clarify whether the exceptions for professional secrets extend to the sacramental seal.'),
  ai(62,'Revises the paragraph',
    'In response to Renlong’s review, AI distinguishes the sacramental seal, professional secrecy and the extra-sacramental internal forum.'),
  article(2)
];
// Endpoints show where the argument returns. The intervening contribution
// that prompted a revision can belong to a different speaker.
const returns = [
  {id:'r1', contributions:['m43'], from:'m44', to:'m42', label:'Reframes uncertainty',
    note:'Renlong argues that the possibility of failure matters for design even before its frequency is known. AI revises its earlier assessment.'},
  {id:'r2', contributions:['m41','m43'], from:'principle', to:'m41', label:'Formalises the initial insight',
    note:'Renlong identifies the possibility in 041 and compares the two cases in 043. AI gives the comparison a formal model in 044.'},
  {id:'r3', contributions:['m45'], from:'m46', to:'principle', label:'Connects conscience to conversion',
    note:'Renlong proposes that dialogue could become an occasion for conversion. AI relates this possibility to warning, repentance and restitution in Ezekiel 33.'},
  {id:'r4', contributions:['m49'], from:'m50', to:'m48', label:'Rethinks separation',
    note:'Renlong challenges the assumption that people would choose a specialist system. AI revises its recommendation so that one model can serve distinct purposes.'},
  {id:'r5', contributions:['m51','m53'], from:'m54', to:'m50', label:'Tests the promise',
    note:'Renlong asks how a penitent could know whether the provider can read a disclosure. AI examines what evidence each design could offer.'},
  {id:'r6', contributions:['m59'], from:'m59', to:'m44', label:'Restores the coverage comparison',
    note:'Renlong asks for the missing models to be restored with the argument that led to them, preserving the distinction between reach and effectiveness.'},
];
const sequence=steps.filter(n=>/^m\d+$/.test(n.id)||n===draft).map(n=>n.id);
export const exchange = {
  nodes: steps,
  edges: [
    ['paper1','origin'],['origin','m41'],
    ...sequence.slice(1).map((id,i)=>[sequence[i],id]),
    ['m44','principle'],['correction','m61'],['m62','paper2'],
    ...returns.map(({from,to,label})=>[from,to,'feedback',label])
  ]
};

// Interpretive summaries of the publicly linked turns, separate from the
// translated passages. An earlier question recalled by §14 is labelled as such.
const credit=(speaker,sources,text)=>({speaker,sources,text});
export const sectionCredits={
  'A2-S01':[
    credit('human',['F1-041','F1-043'],'Renlong anticipates account changes and argues that the design must allow for them.'),
    credit('assistant',['F1-042','F1-044'],'AI distinguishes a foreseeable risk from a claim about how often it occurs.')
  ],
  'A2-S02':[
    credit('human',['F1-041'],'Renlong observes that an appeal to conscience can survive the loss of identification.'),
    credit('assistant',['F1-042','F1-044','F1-046'],'AI names the distinction, formalises Renlong’s comparison and qualifies what it establishes.')
  ],
  'A2-S03':[
    credit('human',['F1-041','F1-043','F1-045'],'Renlong compares whom each intervention could reach and connects the difference to conversion.'),
    credit('assistant',['F1-046'],'AI relates the argument to Ezekiel 33 and the call to make restitution.')
  ],
  'A2-S04':[
    credit('human',['F1-047','F1-049'],'Renlong identifies a conflict between covert reporting and repentance and raises the risk of betrayal.'),
    credit('assistant',['F1-048'],'AI examines how a conversation intended to help could also produce evidence.')
  ],
  'A2-S05':[
    credit('human',['F1-061'],'Renlong compares the Catechism passages and requests a more precise account of exceptional disclosure.'),
    credit('assistant',['F1-052','F2-028','F1-062'],'AI explains the threshold problem, clarifies which exception applies and revises the paragraph.')
  ],
  'A2-S06':[
    credit('human',['F1-049'],'Renlong argues that people may never choose a specialist system and proposes integrating pastoral dialogue into existing ones.'),
    credit('assistant',['F1-048','F1-050'],'AI revises its proposal and separates institutional powers within a shared system.')
  ],
  'A2-S07':[
    credit('human',['F1-051','F1-053'],'Renlong brings his work on deletion into the discussion and proposes technical limits on the provider’s access as a condition of trust.'),
    credit('assistant',['F1-054'],'AI examines who could read the content under different designs.')
  ],
  'A2-S08':[
    credit('human',['F1-053'],'Renlong asks how a penitent could verify that the provider cannot read the conversation.'),
    credit('assistant',['F1-052','F1-054'],'AI examines what evidence the system could provide about access in each session.')
  ],
  'A2-S09':[
    credit('human',['F1-051'],'Renlong relates private processing to his earlier research and asks who can see the conversation.'),
    credit('assistant',['F1-050','F1-052','F1-054'],'AI distinguishes a safety intervention within the conversation from a signal that triggers action outside it.')
  ],
  'A2-S10':[
    credit('human',['F1-053'],'Renlong presses for a closer examination of the proposed distribution of powers.'),
    credit('assistant',['F1-050','F1-052','F1-054'],'AI proposes separating powers and considers who controls access to the conversation.')
  ],
  'A2-S11':[
    credit('human',['F1-049','F1-051'],'Renlong challenges a design in which a conversation that invites disclosure may lead to reporting.'),
    credit('assistant',['F1-050','F1-052'],'AI explains how a change of purpose during a conversation could undermine the terms agreed before disclosure.')
  ],
  'A2-S12':[
    credit('human',['F1-041'],'Renlong suggests that public knowledge of reporting could change how people use the system.'),
    credit('assistant',['F1-042','F1-050','F1-052'],'AI examines how those changes could affect what is observed and how protection is evaluated.')
  ],
  'A2-S13':[
    credit('human',['F1-047'],'Renlong identifies a tension between guiding someone towards repentance and reporting that person.'),
    credit('assistant',['F1-046','F1-050','F1-054'],'AI distinguishes the person’s free response from the role of AI and examines how to divide responsibility for the system.')
  ],
  'A2-S14':[
    {...credit('human',['F1-041'],'Renlong asks whether reporting could drive danger out of sight while leaving it unresolved.'),context:true},
    credit('assistant',['F1-042','F1-048','F1-052','F1-054'],'AI compares the risks that remain under each design and qualifies the claims about protection.')
  ],
  'A2-S15':[
    credit('human',['F1-041','F1-053'],'Renlong proposes moral dialogue without identification and later asks what could justify trust in the provider.'),
    credit('assistant',['F1-050','F1-054'],'AI develops the separation of powers and the conditions under which limits on access could be verified.')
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
    reading:'Renlong’s comparison of the Catechism passages prompts a revision. AI clarifies the scope of the exception and distinguishes the extra-sacramental internal forum. A limit on the provider’s access does not confer sacramental status.',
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
  'Renlong observes that changing accounts may prevent targeted reporting while leaving an appeal to conscience possible.',
  'A2-S01','Initial insight (F1-041) · Comparison (F1-043)');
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
    const note=graph!==overview&&!n.sources?n.note?.replaceAll('\n','<br/>'):null;
    const label=[n.label,n.action,n.text,...cases,note].filter(Boolean).join('<br/>');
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
  if(!n.sources)button.dataset[key]=n.source;
  button.title=n.sources?'Inspect '+n.sources.join(', '):'Inspect '+n.source;
  if(n.label)button.append(element('span','fn-label',n.label));
  if(n.action)button.append(element('span','fn-action',n.action));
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
    button.style.gridArea=n.id;
    button.id='argument-'+n.id;
    map.append(button);
    for(const {id,from,to,label,note,contributions} of returns){
      if(from!==n.id)continue;
      const tag=element('button','flow-return');
      tag.type='button';
      tag.style.gridArea=id;
      tag.dataset.return=id;
      tag.setAttribute('aria-expanded','false');
      const detail=element('span','explain');
      const refs=contributions.map(key=>nodes[key].dataset.message).join(', ');
      detail.append(element('span','return-source','Renlong · '+refs),note);
      detail.id='return-note-'+id;
      tag.setAttribute('aria-controls',detail.id);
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
          button.classList.toggle('return-contribution',active!==null&&contributions.includes(key));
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
        let x=from==='draft'?b.x:a.x;
        if(stacked&&b.t-a.b>rowGap+1)x=a.l+a.w*(from==='draft' ? .13 : .87);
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
function mountArticleLinks({detail:{data,inspector}}){
  const root=document.getElementById('argument-pairs');
  const sections=new Map(data.articles.flatMap(a=>a.sections.map(s=>[s.id,s])));
  const messages=new Map(data.messages.map(m=>[m.id,m]));
  const turns=new Map();
  for(const n of steps){
    const el=document.getElementById('argument-'+n.id);
    for(const id of n.sources||[n.source])if(/^F/.test(id))turns.set(id,el);
  }
  const draftButton=turns.get(draft.source);
  draftButton.addEventListener('click',()=>{
    const list=element('ul','evidence-list draft-turns');
    for(const id of draft.sources){
      const m=messages.get(id);
      const link=source(id,id+' · '+(m.speaker==='human'?'Renlong':'AI'));
      link.append(element('small','',m.title));
      const item=element('li','evidence-item');
      item.append(link);
      list.append(item);
    }
    inspector('How the appendix became Article II',draft.label,list.outerHTML,draft.sources);
  });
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
  function contributionNotes(id){
    const notes=element('div','section-credits');
    for(const credit of sectionCredits[id]){
      const item=element('div','credit-'+credit.speaker);
      if(credit.context)item.append(element('span','fn-label','Earlier question · §1'));
      const copy=element('p','',credit.text);
      const links=element('div','passage-turns');
      for(const mid of credit.sources)links.append(source(mid,mid));
      item.append(copy,links);
      notes.append(item);
    }
    return notes;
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
      if(sectionCredits[id]){
        content.replaceChildren(title,contributionNotes(id),quote);
      }else{
        const refs=element('div','passage-turns');
        for(const message of s.source_ids)refs.append(source(message,message));
        content.replaceChildren(title,quote,element('span','fn-label','Related turns'),refs);
      }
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
      for(const [mid,title] of [['F1-053','The appendix'],['F1-055','A separate article'],['F1-057','A new opening']]){
        nav.append(source(mid,mid+' · '+title));
      }
    }
    if(draft.sources.includes(id)){
      jump('Inspect all four editorial turns',()=>draftButton.click());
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
    if(sectionCredits[id])nav.before(contributionNotes(id));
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
