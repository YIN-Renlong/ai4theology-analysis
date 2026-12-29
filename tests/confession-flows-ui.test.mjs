import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {overview, exchange, comparisons, argument, mermaid, sectionCredits} from '../site/confession-flows.js';

const read=path=>readFileSync(new URL('../site/'+path,import.meta.url),'utf8');
const data=JSON.parse(read('data/confession-analysis.json'));
const messages=new Map(data.messages.map(m=>[m.id,m]));
const sources=new Set([...messages.keys(),...data.threads.map(t=>t.id),
  ...data.articles.flatMap(a=>[a.id,...a.sections.map(s=>s.id)])]);
const sections=new Map(data.articles.flatMap(a=>a.sections.map(s=>[s.id,s])));
const sectionId=(article,n)=>'A'+article+'-S'+String(n).padStart(2,'0');

test('each map connects public sources and exports those same edges in Mermaid',()=>{
  for(const g of [overview,exchange,argument]){
    const ids=new Set(g.nodes.map(n=>n.id));
    assert.equal(g.nodes.length,ids.size);
    const src=mermaid(g);
    const lines=src.split('\n').map(l=>l.trim());
    for(const n of g.nodes) {
      assert.ok(sources.has(n.source),n.source);
      const line=lines.find(l=>l.startsWith('n_'+n.id+'["'));
      assert.ok(line,n.id);
      if(['human','ai','draft'].includes(n.kind)){
        assert.ok(n.action?.trim() && line.includes(n.action),n.id+' action');
      }
      if(n.kind==='thread')assert.ok(n.label.includes(data.messages.filter(m=>m.thread===n.source).length+' messages'));
      if(['human','ai'].includes(n.kind))assert.equal(messages.get(n.source).speaker,n.kind==='human'?'human':'assistant');
    }
    for(const [a,b,type] of g.edges){
      assert.ok(ids.has(a)&&ids.has(b));
      const arrow=type==='editorial'?' -.->':' -->';
      assert.ok(lines.some(l=>l.startsWith('n_'+a+arrow)&&l.endsWith(' n_'+b)),a+arrow+' '+b);
    }
  }
});

test('both written arguments preserve the editorial links and the independent appendix',()=>{
  assert.deepEqual(overview.edges.filter(e=>e[2]==='editorial').map(e=>e[1]),['paper1','paper2']);
  for(const [s,t] of [['paper1','appendix'],['appendix','paper2']])assert.ok(overview.edges.some(([a,b])=>a===s&&b===t));
});

test('the appendix leads into F1 and the cross-thread correction precedes Article II',()=>{
  const turns=Array.from({length:22},(_,i)=>41+i).filter(n=>n<55||n>58);
  const sequence=turns.map(n=>'m'+n);
  sequence.splice(sequence.indexOf('m59'),0,'draft');
  const nodes=new Map(exchange.nodes.map(n=>[n.id,n]));
  assert.equal(nodes.size,sequence.length+5);
  for(const n of turns){
    const turn=nodes.get('m'+n);
    assert.equal(turn.source,'F1-0'+n);
    assert.ok(['human','ai'].includes(turn.kind));
  }
  assert.equal(nodes.get('paper1').source,'A1');
  assert.equal(nodes.get('origin').source,'A2-S01');
  assert.equal(nodes.get('principle').source,'A2-S02');
  assert.equal(nodes.get('correction').source,'F2-028');
  assert.equal(nodes.get('correction').kind,'ai');
  assert.equal(nodes.get('paper2').source,'A2');
  for(const id of ['correction','m61','m62']){
    assert.ok(sections.get('A2-S05').source_ids.includes(nodes.get(id).source),id);
  }
  const forward=exchange.edges.filter(e=>e[2]!=='feedback').map(([a,b])=>a+'>'+b);
  const expected=sequence.slice(1).map((id,i)=>sequence[i]+'>'+id);
  expected.push('paper1>origin','origin>m41','m44>principle','correction>m61','m62>paper2');
  assert.deepEqual(forward.sort(),expected.sort());
});

test('one editorial step preserves all four turns and the decision to restart at the appendix',()=>{
  for(const graph of [exchange,argument]){
    const draft=graph.nodes.find(n=>n.id==='draft');
    assert.equal(draft.kind,'draft');
    assert.equal(draft.source,'F1-057');
    assert.deepEqual(draft.sources,['F1-055','F1-056','F1-057','F1-058']);
    for(const id of draft.sources)assert.ok(messages.has(id),id);
    assert.ok(!graph.nodes.some(n=>/^m5[5-8]$/.test(n.id)));
  }
});

test('both identity cases belong to F1-044 and appear in its Mermaid node',()=>{
  const model=exchange.nodes.find(n=>n.id==='m44');
  const line=mermaid(exchange).split('\n').find(l=>l.trimStart().startsWith('n_m44["'));
  assert.equal(model.cases.length,2);
  assert.notEqual(model.cases[0].label,model.cases[1].label);
  for(const {label,text} of model.cases){
    assert.ok(label && line.includes(label),label);
    assert.ok(text && line.includes(text),text);
  }
});

test('the conversation retains six returns, including the return to the mathematical model',()=>{
  const order=exchange.nodes.map(n=>n.id);
  const back=exchange.edges.filter(e=>e[2]==='feedback').map(([a,b])=>a+'>'+b);
  assert.deepEqual(back.sort(),[
    'm44>m42','principle>m41','m46>principle','m50>m48','m54>m50','m59>m44'
  ].sort());
  for(const [a,b,type] of exchange.edges)assert.equal(order.indexOf(a)>order.indexOf(b),type==='feedback');
});

test('section comparisons cover Article II and point to evidence from both articles',()=>{
  const nodes=new Map(argument.nodes.map(n=>[n.id,n]));
  assert.equal(nodes.get('adaptation').source,'A2-S01');
  assert.equal(nodes.get('conflict').source,'A2-S14');
  const pairs=comparisons.map(({first,second})=>first.join(',')+'>'+second.join(','));
  assert.deepEqual(pairs.sort(),[
    '16>2,3','11>4,11','18,19>5','25>7,8,9','12>6,10,13','27>12','14>15'
  ].sort());
  const covered=[nodes.get('adaptation').source,nodes.get('conflict').source];
  for(const {id,first,second} of comparisons){
    assert.equal(nodes.get(id+'I').source,sectionId(1,first[0]));
    assert.equal(nodes.get(id+'II').source,sectionId(2,second[0]));
    const earlier=first.map(n=>sectionId(1,n)),later=second.map(n=>sectionId(2,n));
    covered.push(...later);
    for(const key of [...earlier,...later]){
      const s=sections.get(key);
      assert.ok(s?.excerpt && s.source_ids.length,key);
      for(const source of s.source_ids)assert.ok(messages.has(source),source);
    }
  }
  assert.deepEqual(covered.sort(),data.articles.find(a=>a.id==='A2').sections.map(s=>s.id).sort());
});

test('Article II credits match the recorded speaker and the evidence for each section',()=>{
  const sectionIds=data.articles.find(a=>a.id==='A2').sections.map(s=>s.id);
  assert.deepEqual(Object.keys(sectionCredits).sort(),sectionIds.sort());
  for(const [id,credits] of Object.entries(sectionCredits)){
    assert.deepEqual(credits.map(c=>c.speaker).sort(),['assistant','human'],id);
    for(const credit of credits){
      assert.ok(credit.text.trim() && credit.sources.length,id);
      const contextual=id==='A2-S14'&&credit.speaker==='human';
      assert.equal(Boolean(credit.context),contextual,id+' '+credit.speaker);
      // §14 has only AI turns in its direct alignment. The return to §1
      // supplies context for the earlier observation about account changes.
      const evidence=sections.get(contextual?'A2-S01':id).source_ids;
      for(const source of credit.sources){
        assert.ok(evidence.includes(source),id+' '+source);
        assert.equal(messages.get(source)?.speaker,credit.speaker,id+' '+source);
      }
    }
  }
});

test('conceptual proposals, objections, formalisation and correction retain their source turns',()=>{
  for(const [number,speaker,source] of [
    [1,'human','F1-041'],[1,'human','F1-043'],
    [2,'human','F1-041'],[2,'assistant','F1-044'],
    [5,'human','F1-061'],[5,'assistant','F1-062'],
    [6,'human','F1-049'],[7,'human','F1-053'],[14,'human','F1-041']
  ]){
    const id=sectionId(2,number);
    assert.ok(sectionCredits[id].some(c=>c.speaker===speaker&&c.sources.includes(source)),id+' '+source);
  }
});

test('the complete graph connects the conversation, comparisons and return to the appendix',()=>{
  const nodes=new Map(argument.nodes.map(n=>[n.id,n]));
  for(const n of exchange.nodes)assert.equal(nodes.get(n.id).source,n.source);
  const edgeKey=([from,to,type])=>from+(type==='feedback'?'~>':'>')+to;
  const expected=exchange.edges.map(edgeKey);
  expected.push('paper2>adaptation','conflict~>adaptation');
  for(const {id,second} of comparisons){
    expected.push(id+'II~>'+id+'I');
    if(second.includes(15))expected.push('conflict>'+id+'II');
    else expected.push('adaptation>'+id+'II',id+'II>conflict');
  }
  assert.deepEqual(argument.edges.map(edgeKey).sort(),expected.sort());
  const reachable=new Set(['paper1','correction']);
  for(const source of reachable){
    for(const [from,to] of argument.edges)if(from===source)reachable.add(to);
  }
  assert.deepEqual(reachable,new Set(nodes.keys()));
});

test('generated dashboard keeps the figures in their source sections',()=>{
  const page=read('ai-and-confession.html');
  assert.match(page,/confession-flows\.js\?v=[a-f0-9]{12}/);
  assert.match(page,/confession-flows\.css\?v=[a-f0-9]{12}/);
  assert.doesNotMatch(page,/id="show-feedback"/);
  assert.equal(page.match(/id="exchange-flow"/g)?.length,1);
  const order=['overview','inquiry-map','thread-flow','conversation','development-evidence','argument-flow','exchange-flow','development-evidence-content'].map(id=>page.indexOf('id="'+id+'"'));
  assert.ok(order.every((n,i)=>n>=0&&(!i||n>order[i-1])));
});
