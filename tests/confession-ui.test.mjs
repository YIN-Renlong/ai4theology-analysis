import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {filterMessages,profileRows,themeFunctionCounts,transitionCells,chooseGraph,combineGraphEdges,similaritySlice,forceLayout,formatScore,formatPercent,escapeHTML} from '../site/confession.js';
const data=JSON.parse(readFileSync(new URL('../site/data/confession-analysis.json',import.meta.url),'utf8'));
const funcs=data.codebook.functions;
test('profiles preserve independent speaker denominators and match exported counts',()=>{
 const rows=profileRows(data.messages,funcs);
 for(const row of rows){const expected=data.stats.functions.find(f=>f.id===row.id);for(const role of ['human','assistant']){assert.equal(row[`${role}_total`],expected[`${role}_total`]);assert.equal(row[`${role}_count`],expected[`${role}_count`]);}}
});
test('theme-function intersections and theme-bearing denominators match released analysis',()=>{
 const actual=themeFunctionCounts(data.messages,data.codebook.themes,funcs);
 assert.deepEqual(actual.counts,data.stats.theme_function.counts);assert.deepEqual(actual.denominators,data.stats.theme_function.denominators);
});
test('transition evidence matches the exported directional calculation without bridging excluded turns',()=>{
 for(const key of ['human_to_assistant','assistant_to_human']){
  const actual=transitionCells(data.messages,funcs,key),expected=data.stats.transitions[key];
  assert.deepEqual(actual.counts,expected.counts);assert.deepEqual(actual.denominators,expected.denominators);
  for(const pair of actual.pairs){const a=data.messages.find(m=>m.id===pair.source),b=data.messages.find(m=>m.id===pair.target);assert.equal(a.thread,b.thread);assert.equal(b.position,a.position+1);assert.ok(a.eligible&&b.eligible);}
 }
});
test('source filters affect both endpoints and never fabricate single-speaker transitions',()=>{
 const filtered=filterMessages(data.messages,{speaker:'human',thread:'F2'});
 assert.ok(filtered.length>0&&filtered.every(m=>m.speaker==='human'&&m.thread==='F2'));
 const pairs=transitionCells(data.messages,funcs,'human_to_assistant',new Set(filtered.map(m=>m.id))).pairs;
 assert.deepEqual(pairs,[]);
});
test('similarity slices retain exact source matrix values and unavailable scores remain unavailable',()=>{
 const ids=new Set(data.lexical.ids.slice(1,4)),slice=similaritySlice(data.lexical,ids);
 assert.deepEqual(slice.ids,[...ids]);assert.equal(slice.matrix[0][2],data.lexical.matrix[1][3]);
 assert.deepEqual(similaritySlice({available:false},ids),{ids:[],matrix:[]});
 for(const value of [null,undefined,NaN]){assert.equal(formatScore(value),'N/A');assert.equal(formatPercent(value),'N/A');}
});
test('graph selector never silently substitutes lexical for unavailable semantic',()=>{
 const graph=chooseGraph(data.neighbours,3,'mutual','lexical');assert.equal(graph.metric,'lexical');assert.equal(graph.mode,'mutual');assert.equal(graph.k,3);
 assert.equal(chooseGraph({k3:[graph]},3,'mutual','semantic'),null);
});
test('layout is deterministic, includes all nodes, and avoids a boundary-pinned network',()=>{
 const graph=chooseGraph(data.neighbours,3,'union','lexical'),ids=graph.nodes.map(node=>typeof node==='string'?node:node.id),points=forceLayout(ids,graph.edges);
 assert.deepEqual(points,forceLayout(ids,graph.edges));assert.deepEqual(points.map(point=>point.id),ids);
 assert.ok(points.every(point=>Number.isFinite(point.x)&&Number.isFinite(point.y)&&point.x>=24&&point.x<=736&&point.y>=24&&point.y<=476));
 assert.ok(points.filter(point=>point.x<30||point.x>730||point.y<30||point.y>470).length<ids.length*.15);
 assert.deepEqual(forceLayout([],[]),[]);
});
test('public prose is escaped rather than interpreted as markup',()=>{
 assert.equal(escapeHTML('<script>"&\'</script>'),'&lt;script&gt;&quot;&amp;&#39;&lt;/script&gt;');
});

test('documented changes remain visible outside nearest neighbours without changing similarities',()=>{
 const graph=chooseGraph(data.neighbours,3,'union','semantic'),allowed=new Set(data.semantic.ids);
 const pair=edge=>[edge.source,edge.target].sort().join(':')==='F1-049:F1-050';
 assert.ok(!graph.edges.some(pair));
 const edges=combineGraphEdges(graph.edges,data.relationships,allowed,true),restored=edges.find(pair);
 assert.ok(restored);assert.equal(restored.kind,'documented');assert.equal(restored.similarity,false);
 assert.ok(restored.relationships.some(r=>r.source==='F1-049'&&r.target==='F1-050'&&r.type==='revises'));
 assert.equal(restored.weight,undefined); // No manufactured or boosted similarity.
 assert.ok(!combineGraphEdges(graph.edges,data.relationships,allowed,false).some(pair));
});
test('overlay deduplicates undirected display pairs while retaining every directed interpretation',()=>{
 const graphEdges=[{source:'A',target:'B',weight:.4},{source:'B',target:'A',weight:.4},{source:'A',target:'A',weight:1}];
 const relationships=[{id:'R1',source:'A',target:'B',type:'revises'},{id:'R2',source:'B',target:'A',type:'challenges'},{id:'R3',source:'B',target:'C',type:'develops'},{id:'R4',source:'C',target:'D',type:'develops'}];
 const snapshot=JSON.stringify([graphEdges,relationships]);
 const edges=combineGraphEdges(graphEdges,relationships,new Set(['A','B','C']),true);
 assert.equal(edges.length,2);assert.equal(edges[0].kind,'both');assert.equal(edges[0].weight,.4);
 assert.deepEqual(edges[0].relationships.map(r=>[r.source,r.target]),[['A','B'],['B','A']]);
 assert.deepEqual(edges[0].relation_ids,['R1','R2']);assert.equal(edges[1].kind,'documented');
 assert.equal(JSON.stringify([graphEdges,relationships]),snapshot);
 assert.deepEqual(combineGraphEdges(graphEdges,relationships,new Set(['A']),true),[]);
});
test('profile labels identify frequency and prevent reading the display as intellectual shares',()=>{
 const template=readFileSync(new URL('../site/confession-template.html',import.meta.url),'utf8');
 assert.match(template,/Coded functions by speaker/);assert.match(template,/not intellectual value or a share of authorship/);
 assert.doesNotMatch(template,/Separate denominators preserve the size/);
 assert.match(template,/id="graph-relationships" type="checkbox" checked/);
});
