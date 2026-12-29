import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {overview, exchange, mermaid} from '../site/confession-flows.js';

const read=path=>readFileSync(new URL('../site/'+path,import.meta.url),'utf8');
const data=JSON.parse(read('data/confession-analysis.json'));
const messages=new Map(data.messages.map(m=>[m.id,m]));
const sources=new Set([...messages.keys(),...data.threads.map(t=>t.id),
  ...data.articles.flatMap(a=>[a.id,...a.sections.map(s=>s.id)])]);

test('each map connects public sources and exports those same edges in Mermaid',()=>{
  for(const g of [overview,exchange]){
    const ids=new Set(g.nodes.map(n=>n.id));
    assert.equal(g.nodes.length,ids.size);
    const src=mermaid(g);
    const lines=src.split('\n').map(l=>l.trim());
    for(const n of g.nodes) {
      assert.ok(sources.has(n.source),n.source);
      assert.ok(src.includes('n_'+n.id+'["'));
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

test('the argument connects each F1 turn once and distinguishes the article formulation',()=>{
  const turns=Array.from({length:20},(_,i)=>41+i);
  const nodes=new Map(exchange.nodes.map(n=>[n.id,n]));
  assert.equal(nodes.size,turns.length+2);
  for(const n of turns){
    const turn=nodes.get('m'+n);
    assert.equal(turn.source,'F1-0'+n);
    assert.ok(['human','ai'].includes(turn.kind));
  }
  assert.equal(nodes.get('principle').source,'A2-S02');
  assert.equal(nodes.get('paper2').source,'A2');
  const forward=exchange.edges.filter(e=>e[2]!=='feedback').map(([a,b])=>a+'>'+b);
  const expected=turns.slice(1).map(n=>'m'+(n-1)+'>m'+n);
  expected.push('m44>principle','m60>paper2');
  assert.deepEqual(forward.sort(),expected.sort());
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

test('only the six documented returns look back, including the return to the mathematical model',()=>{
  const order=exchange.nodes.map(n=>n.id);
  const back=exchange.edges.filter(e=>e[2]==='feedback').map(([a,b])=>a+'>'+b);
  assert.deepEqual(back.sort(),[
    'm44>m42','principle>m41','m46>principle','m50>m48','m54>m50','m59>m44'
  ].sort());
  for(const [a,b,type] of exchange.edges)assert.equal(order.indexOf(a)>order.indexOf(b),type==='feedback');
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
