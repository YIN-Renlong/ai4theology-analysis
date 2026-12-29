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
    for(const n of g.nodes) {
      assert.ok(sources.has(n.source),n.source);
      assert.ok(src.includes('n_'+n.id+'["'));
      if(n.kind==='thread')assert.ok(n.label.includes(data.messages.filter(m=>m.thread===n.source).length+' messages'));
      if(['human','ai'].includes(n.kind))assert.equal(messages.get(n.source).speaker,n.kind==='human'?'human':'assistant');
    }
    for(const [a,b,type] of g.edges){
      assert.ok(ids.has(a)&&ids.has(b));
      assert.ok(src.split('\n').some(l=>l.startsWith('    n_'+a+(type?' -.->':' -->'))&&l.endsWith(' n_'+b)));
    }
  }
});

test('both written arguments preserve the editorial links and the independent appendix',()=>{
  assert.deepEqual(overview.edges.filter(e=>e[2]==='editorial').map(e=>e[1]),['paper1','paper2']);
  for(const [s,t] of [['paper1','appendix'],['appendix','paper2']])assert.ok(overview.edges.some(([a,b])=>a===s&&b===t));
});

test('only feedback edges look back, including the return to the mathematical model',()=>{
  const order=exchange.nodes.map(n=>n.id);
  const back=exchange.edges.filter(e=>e[2]==='feedback');
  assert.equal(back.length,6);
  assert.ok(back.some(e=>e[0]==='m59'&&e[1]==='m44'));
  for(const [a,b,type] of exchange.edges)assert.equal(order.indexOf(a)>order.indexOf(b),type==='feedback');
  for(const id of ['known','unknown']) {
    assert.ok(exchange.edges.some(e=>e[0]==='m44'&&e[1]===id));
    assert.ok(exchange.edges.some(e=>e[0]===id&&e[1]==='principle'));
  }
});

test('generated dashboard keeps the figures in their source sections',()=>{
  const page=read('ai-and-confession.html');
  assert.match(page,/confession-flows\.js\?v=[a-f0-9]{12}/);
  assert.match(page,/confession-flows\.css\?v=[a-f0-9]{12}/);
  const order=['overview','inquiry-map','thread-flow','conversation','development-evidence','argument-flow','show-feedback','exchange-flow','development-evidence-content'].map(id=>page.indexOf('id="'+id+'"'));
  assert.ok(order.every((n,i)=>n>=0&&(!i||n>order[i-1])));
});
