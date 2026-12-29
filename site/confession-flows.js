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
  for(let i=0;i<2;i++){
    const caption=element('span','tagline','059 → 044 · RECOVERS THE MODEL');
    caption.setAttribute('aria-hidden','true');
    map.append(caption);
  }

  const nodes=Object.fromEntries(steps.map(n=>[n.id,sourceNode(n)]));
  const items={};
  const ref=id=>id==='principle'?'§2':nodes[id].dataset.message.slice(-3);
  let active=null;

  // Place each keyboard-accessible comparison directly after its source.
  for(const n of steps){
    const button=nodes[n.id];
    const key=n.id==='principle'?'p':n.id==='paper2'?'a':Number(n.id.slice(1));
    if(key>=55&&key<=58)button.classList.add('draft');
    items[key]=button;
    map.append(button);
    for(const {id,from,to,label,note} of returns){
      if(from!==n.id)continue;
      const tag=element('button','flow-return');
      tag.type='button';
      tag.setAttribute('aria-expanded','false');
      const detail=element('span','explain',note);
      detail.hidden=true;
      tag.append(element('span','number',ref(from)+' → '+ref(to)),element('span','words',label),detail);
      tag.addEventListener('click',()=>{
        active=active===id?null:id;
        for(const link of returns){
          const open=link.id===active;
          items[link.id].setAttribute('aria-expanded',String(open));
          items[link.id].querySelector('.explain').hidden=!open;
        }
        for(const [key,button] of Object.entries(nodes)){
          button.classList.toggle('current',active!==null&&(key===from||key===to));
        }
        draw();
      });
      items[id]=tag;
      map.append(tag);
    }
  }
  function draw() {
    const W = map.clientWidth;
    if (!W) return;
    const mob = map.closest('.flow-expand').clientWidth < 680,
      boxes = {},
      staging = document.createDocumentFragment();
    // [horizontal centre, width] as fractions of the available space.
    // Use measured text heights for the vertical layout, including open notes.
    const grid = mob
      ? {
          41: [0.407, 0.651],
          42: [0.648, 0.625],
          43: [0.697, 0.558],
          44: [0.533, 0.72],
          p: [0.382, 0.6],
          45: [0.651, 0.5],
          46: [0.554, 0.674],
          47: [0.32, 0.605],
          48: [0.383, 0.618],
          49: [0.656, 0.51],
          50: [0.462, 0.655],
          51: [0.654, 0.506],
          52: [0.658, 0.482],
          53: [0.628, 0.518],
          54: [0.459, 0.674],
          55: [0.655, 0.513],
          56: [0.291, 0.551],
          57: [0.658, 0.498],
          58: [0.293, 0.554],
          59: [0.61, 0.571],
          60: [0.351, 0.576],
          a: [0.5, 0.804],
          r1: [0.195, 0.292],
          r2: [0.32, 0.462],
          r3: [0.212, 0.31],
          r4: [0.217, 0.306],
          r5: [0.218, 0.288],
          r6: [0.337, 0.517],
        }
      : {
          41: [0.229, 0.333],
          42: [0.69, 0.366],
          43: [0.749, 0.322],
          44: [0.614, 0.555],
          p: [0.235, 0.338],
          45: [0.715, 0.338],
          46: [0.583, 0.36],
          47: [0.225, 0.365],
          48: [0.123, 0.216],
          49: [0.249, 0.241],
          50: [0.462, 0.247],
          51: [0.504, 0.217],
          52: [0.661, 0.248],
          53: [0.799, 0.212],
          54: [0.792, 0.223],
          55: [0.69, 0.325],
          56: [0.232, 0.373],
          57: [0.192, 0.302],
          58: [0.677, 0.364],
          59: [0.711, 0.342],
          60: [0.246, 0.378],
          a: [0.469, 0.508],
          r1: [0.439, 0.234],
          r2: [0.155, 0.194],
          r3: [0.242, 0.254],
          r4: [0.265, 0.209],
          r5: [0.65, 0.212],
          r6: [0.237, 0.326],
        };
    for (const [key, [fx, fw]] of Object.entries(grid)) {
      const el = items[key];
      el.style.width = W * fw + 'px';
      el.style.left = W * fx + 'px';
    }
    for (const [key, [fx]] of Object.entries(grid)) {
      const el = items[key],
        h = el.offsetHeight,
        w = el.offsetWidth,
        x = fx * W;
      boxes[key] = { h, w, x, l: x - w * 0.5, r: x + w * 0.5 };
    }
    function put(id, y) {
      const z = boxes[id];
      z.y = y;
      z.t = y - z.h / 2;
      z.b = y + z.h / 2;
      items[id].style.top = y + 'px';
      return z;
    }
    function row(top, ...ids) {
      const H = Math.max(...ids.map((i) => boxes[i].h));
      ids.forEach((id) => put(id, top + H * 0.5));
      return top + H;
    }
    function route(d, id = '') {
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('class', 'route' + (id ? ' return' : '') + (active === id && id ? ' active' : ''));
      p.setAttribute('d', d);
      p.setAttribute('marker-end', id ? 'url(#aac-back)' : 'url(#aac-next)');
      if (id) p.dataset.edge = id;
      staging.append(p);
    }
    function c(coords, id) {
      route('M' + coords.slice(0, 2).join(' ') + ' C' + coords.slice(2).join(' '), id);
    }
    function down(i, j, dx = 0, dx2 = 0) {
      const a = boxes[i],
        b = boxes[j],
        x = a.x + dx * W,
        u = b.x + dx2 * W,
        y = a.b + 5,
        v = b.t - 9;
      c([x, y, x, y + (v - y) * 0.45, u, v - (v - y) * 0.45, u, v]);
    }
    function across(i, j) {
      const a = boxes[i],
        b = boxes[j],
        sg = a.x < b.x ? 1 : -1;
      const x = (sg > 0 ? a.r : a.l) + sg * 5,
        u = (sg > 0 ? b.l : b.r) - sg * 9;
      c([x, a.y, (x + u) / 2, a.y, (x + u) / 2, b.y, u, b.y]);
    }
    let bottom;
    if (!mob) {
      // The comparison, conversation and design questions occupy interlocking arcs.
      let k = row(27, 41, 42);
      k = row(k + 43, 43, 'r1');
      k = row(k + 39, 44, 'r2');
      k = row(k + 48, 'p', 45);
      k = row(k + 43, 46, 'r3');
      k = row(k + 39, 47);
      const makeTop = k + 23;
      let v = row(makeTop, 52);
      v = row(v + 33, 51, 53);
      const leftY = makeTop + Math.max(boxes[49].h / 2 + 18, (v - makeTop) * 0.44);
      put(49, leftY);
      k = row(Math.max(v + 39, boxes[49].b + 75), 48, 50, 54);
      k = row(k + 24, 'r4', 'r5');
      const low = k + 44;
      k = row(low + 42, 55, 56);
      k = row(k + 33, 57, 58);
      k = row(k + 42, 59, 'r6');
      k = row(k + 39, 60);
      bottom = row(k + 42, 'a') + 30;
      const {
        41: a,
        42: b,
        44: d,
        p: e,
        46: g,
        47: h,
        48: i,
        49: l,
        50: m,
        51: n,
        52: o,
        53: p,
        54: r,
        55: s,
      } = boxes;
      across(41, 42);
      down(42, 43, 0.087, 0.04);
      down(43, 44, 0.057, 0.156);

      const A = boxes.r1;
      route(
        `M${d.x - W * 0.178} ${d.t - 4} Q${W * 0.262} ${d.t - 20} ${W * 0.262} ${A.b - 13} L${W * 0.262} ${A.t + 13} C${W * 0.262} ${A.t - 22} ${W * 0.57} ${b.b + 45} ${W * 0.583} ${b.b + 9}`,
        'r1',
      );
      down(44, 'p', -0.19, 0.071);
      down(44, 45, 0.123, 0.055);
      route(
        `M${e.l - 5} ${e.y} Q${0.012 * W} ${e.y} ${0.012 * W} ${e.y - 82} L${0.012 * W} ${a.y + 88} Q${0.012 * W} ${a.y} ${a.l - 9} ${a.y}`,
        'r2',
      );
      down(45, 46, 0.038, 0.11);
      const t3 = boxes.r3;
      const t3bottom = Math.max(g.b, t3.b) + 20;
      route(
        `M${g.l + W * 0.049} ${g.b + 6} C${g.l + W * 0.049} ${t3bottom - 4} ${g.l - 7} ${t3bottom} ${W * 0.25} ${t3bottom} Q${W * 0.054} ${t3bottom} ${W * 0.054} ${t3.b - 17} L${W * 0.054} ${t3.t + 19} Q${W * 0.054} ${e.b + 26} ${e.x - 0.088 * W} ${e.b + 9}`,
        'r3',
      );
      c([g.x, g.b + 5, g.x, g.b + 46, h.r + 45, h.y, h.r + 9, h.y]);
      route(`M${h.l - 4} ${h.y} C${0.001 * W} ${h.y + 34} ${0.002 * W} ${i.t - 42} ${i.x - 0.061 * W} ${i.t - 10}`);
      c([i.x + 0.021 * W, i.t - 4, i.x + 0.015 * W, i.t - 68, l.x - 0.077 * W, l.b + 56, l.x - 0.063 * W, l.b + 9]);
      c([l.x + 0.069 * W, l.b + 5, l.x + 0.136 * W, l.b + 53, m.x - 0.11 * W, m.t - 51, m.x - 0.085 * W, m.t - 10]);
      c([m.x + W * 0.046, m.t - 4, m.x + W * 0.046, m.t - 21, n.x, n.b + 22, n.x, n.b + 9]);
      c([n.x, n.t - 5, n.x, n.t - 30, o.l - 29, o.y, o.l - 9, o.y]);
      c([o.r + 5, o.y, o.r + 37, o.y, p.x, p.t - 28, p.x, p.t - 9]);
      down(53, 54, 0, 0.009);
      route(
        `M${m.x - W * 0.038} ${m.b + 5} C${m.x - W * 0.038} ${low - 18} ${W * 0.372} ${low} ${W * 0.265} ${low} S${W * 0.102} ${low - 12} ${i.x - W * 0.021} ${i.b + 9}`,
        'r4',
      );
      route(
        `M${r.x + 0.015 * W} ${r.b + 5} C${r.x + 0.015 * W} ${low - 25} ${W * 0.767} ${low} ${W * 0.65} ${low} S${W * 0.497} ${low - 12} ${m.x + 0.035 * W} ${m.b + 9}`,
        'r5',
      );
      c([r.x + 0.075 * W, r.b + 5, r.x + 0.11 * W, r.b + 88, s.x + 0.229 * W, s.t - 48, s.x + 0.07 * W, s.t - 10]);
      across(55, 56);
      down(56, 57, -0.04, -0.032);
      across(57, 58);
      down(58, 59, 0.057, 0.039);
      down(59, 60, -0.136, 0.114);
      down(60, 'a', 0.01, -0.053);
    } else {
      // On narrow screens, trade horizontal space for extra rows inside each loop.
      let k = row(20, 41);
      k = row(k + 35, 42);
      k = row(k + 35, 43, 'r1');
      k = row(k + 40, 44);
      k = row(k + 20, 'r2');
      k = row(k + 27, 'p');
      k = row(k + 37, 45, 'r3');
      k = row(k + 40, 46);
      k = row(k + 34, 47);
      k = row(k + 31, 48);
      k = row(k + 33, 49, 'r4');
      k = row(k + 34, 50);
      const first = k;
      k = row(k + 34, 51);
      k = row(k + 27, 52);
      k = row(k + 27, 53);
      const extent = Math.max(k - first, boxes.r5.h + 64);
      put('r5', first + extent * 0.5 + 10);
      k = row(first + extent + 37, 54);
      k = row(k + 37, 55);
      k = row(k + 29, 56);
      k = row(k + 29, 57);
      k = row(k + 29, 58);
      k = row(k + 35, 59);
      k = row(k + 23, 'r6');
      k = row(k + 28, 60);
      bottom = row(k + 36, 'a') + 23;
      const { 41: a, 42: b, 44: d, p: e, 45: f, 46: g, 48: i, 50: m, 54: r } = boxes;
      down(41, 42, 0.131, 0.06);
      down(42, 43, 0.111, 0.072);
      down(43, 44, 0.075, 0.15);
      route(
        `M${W * 0.402} ${d.t - 5} Q${W * 0.373} ${d.t - 21} ${W * 0.373} ${d.t - 49} L${W * 0.373} ${b.b + 49} Q${W * 0.373} ${b.b + 27} ${W * 0.457} ${b.b + 9}`,
        'r1',
      );
      down(44, 'p', 0.09, 0.176);
      c([d.x + 0.241 * W, d.b + 5, 0.858 * W, d.b + 44, 0.824 * W, f.t - 41, 0.759 * W, f.t - 9]);
      route(
        `M${e.l - 4} ${e.y} Q${0.015 * W} ${e.y} ${0.015 * W} ${e.y - 68} L${0.015 * W} ${a.y + 76} Q${0.015 * W} ${a.y} ${a.l - 9} ${a.y}`,
        'r2',
      );
      down(45, 46, 0.116, 0.124);
      route(
        `M${g.l - 5} ${g.y} Q${0.021 * W} ${g.y} ${0.021 * W} ${g.y - 70} L${0.021 * W} ${e.b + 64} Q${0.021 * W} ${e.b + 22} ${e.x - 0.225 * W} ${e.b + 9}`,
        'r3',
      );
      down(46, 47, -0.123, 0.067);
      down(47, 48, -0.123, -0.155);
      down(48, 49, 0.223, 0.055);
      down(49, 50, 0.079, 0.131);
      route(
        `M${m.x - 0.215 * W} ${m.t - 5} Q${0.022 * W} ${m.t - 16} ${0.022 * W} ${m.t - 56} L${0.022 * W} ${i.b + 52} Q${0.022 * W} ${i.b + 15} ${i.x - 0.23 * W} ${i.b + 10}`,
        'r4',
      );
      down(50, 51, 0.175, 0.063);
      down(51, 52, 0.114, 0.105);
      down(52, 53, 0.1, 0.097);
      down(53, 54, 0.054, 0.131);
      route(
        `M${r.x - 0.22 * W} ${r.t - 5} Q${0.022 * W} ${r.t - 35} ${0.022 * W} ${r.t - 98} L${0.022 * W} ${m.b + 110} Q${0.022 * W} ${m.b + 31} ${m.x - 0.222 * W} ${m.b + 9}`,
        'r5',
      );
      down(54, 55, 0.112, 0.087);
      down(55, 56, -0.099, 0.11);
      down(56, 57, 0.06, -0.075);
      down(57, 58, -0.054, 0.074);
      down(58, 59, 0.048, -0.092);
      const k59 = boxes[59],
        k60 = boxes[60];
      c([0.735 * W, k59.b + 5, 0.85 * W, k59.b + 32, 0.814 * W, k60.y, k60.r + 9, k60.y]);
      down(60, 'a', 0.02, -0.085);
    }
    // Keep the long return visible next to every intervening turn.
    const a = boxes[59],
      b = boxes[44],
      u = W * 0.991,
      mid = (a.y + b.y) / 2,
      dist = a.y - b.y,
      hub = mob ? W * 0.952 : W * 0.949;
    const bend = Math.min(W * 0.12, 92);
    route(
      `M${a.r + 5} ${a.y} Q${u} ${a.y} ${u} ${a.y - bend} C${u + W * 0.006} ${mid + dist * 0.21} ${u + W * 0.006} ${mid - dist * 0.21} ${u} ${b.y + bend} Q${u} ${b.y} ${b.r + 9} ${b.y}`,
      'r6',
    );
    const captions = map.querySelectorAll('.tagline');
    captions.forEach((el, i) => {
      el.style.left = hub + 'px';
      el.style.top = b.y + dist * (i ? 0.765 : 0.254) + 'px';
      el.style.display = dist > 860 || !i ? 'block' : 'none';
    });
    for (const part of [0.175, 0.505, 0.837]) {
      const y = b.y + part * dist,
        x = u + 0.004 * W;
      const node = document.createElementNS(ns, 'path');
      node.setAttribute(
        'd',
        'M' + (x - 5) + ' ' + (y + 6) + 'L' + x + ' ' + (y - 6) + 'L' + (x + 5) + ' ' + (y + 6) + 'Z',
      );
      node.setAttribute('fill', 'var(--loop)');
      staging.append(node);
    }
    map.style.height = bottom + 'px';
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + bottom);
    curves.replaceChildren(staging);
  }

  const observer=new ResizeObserver(draw);
  observer.observe(map);
  for(const button of Object.values(items))observer.observe(button);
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
