import test from 'node:test';
import assert from 'node:assert/strict';
import {selectedContributions,directionSummary,uptakeSummary,orderedPath,pathSummary,validReflection,reflectionSeries} from '../site/confession-inquiry.js';

const contributions=[
  {id:'C1',speaker:'human',source_ids:['H1'],direction_kinds:['new_relation'],followup:{status:'observed',source_ids:['A1']},outcomes:[{kind:'developed',source_ids:['A1']},{kind:'developed',source_ids:['A2']}],article_links:[]},
  {id:'C2',speaker:'human',source_ids:['H2'],direction_kinds:['new_relation','reframe'],followup:{status:'none_in_record',source_ids:[]},outcomes:[],article_links:[]},
  {id:'C3',speaker:'assistant',source_ids:['A1'],direction_kinds:['reframe'],followup:{status:'uncertain',source_ids:[]},outcomes:[],article_links:[]},
  {id:'C4',speaker:'assistant',source_ids:['A2','A3'],direction_kinds:[],followup:{status:'observed',source_ids:['H3']},outcomes:[{kind:'qualified',source_ids:['H3']}],article_links:[]}
];
test('direction counts one selected contribution per kind and speaker, not source length',()=>{
  const rows=directionSummary(contributions,[{id:'new_relation'},{id:'reframe'}]);
  assert.deepEqual(rows[0].human,{count:2,total:2,rate:1,ids:['C1','C2']});
  assert.deepEqual(rows[1].assistant,{count:1,total:2,rate:.5,ids:['C3']});
  assert.equal(rows[0].assistant.count,0);
});
test('origin filters require all origin sources but preserve counterpart follow-up evidence',()=>{
  const selected=selectedContributions(contributions,new Set(['H1','A2']));
  assert.deepEqual(selected.map(x=>x.id),['C1']);
  const summary=uptakeSummary(selected,[{id:'developed'}]);
  assert.equal(summary.rows[0].human.count,1);
  assert.equal(summary.rows[0].human.rate,1);
  assert.equal(summary.rows[0].assistant.rate,null);
  assert.deepEqual(selected[0].followup.source_ids,['A1']);
});
test('uptake excludes absent and uncertain opportunities and deduplicates repeated follow-up',()=>{
  const result=uptakeSummary(contributions,[{id:'developed'},{id:'qualified'}]);
  assert.deepEqual(result.coverage.human,{selected:2,observed:1,none:1,uncertain:0});
  assert.deepEqual(result.coverage.assistant,{selected:2,observed:1,none:0,uncertain:1});
  assert.deepEqual(result.rows[0].human,{count:1,total:1,rate:1,ids:['C1']});
});

const events=[
  {id:'E3',message:'F1-005',label:'Later return',state:'Later',relationships:[{id:'r1'},{id:'r2'}],pursuit:[{kind:'return'}]},
  {id:'E1',message:'F1-001',label:'Opening',state:'First',relationships:[{id:'r1'},{id:'r1'}],pursuit:[{kind:'valuing'}]},
  {id:'E2',message:'F1-002',label:'AI elaboration',state:'Second',relationships:[{id:'r2'}],pursuit:[]}
];
const path={id:'Q1',events},messages=[{id:'F1-001',speaker:'human',position:1},{id:'F1-002',speaker:'assistant',position:2},{id:'F1-005',speaker:'human',position:5}];
test('path relations are deduplicated and newness remains relative to full local path under filters',()=>{
  const rows=orderedPath(path,messages,new Set(['F1-005']));
  assert.deepEqual(rows.map(x=>x.id),['E1','E2','E3']);
  assert.deepEqual(rows.map(x=>x.relationship_count),[1,1,2]);
  assert.deepEqual(rows[2].new_relationship_ids,[]);
  assert.equal(rows[0].visible,false);
  assert.equal(rows[2].visible,true);
  assert.equal(events[0].visible,undefined);
});
test('article and pursuit summaries count distinct units and preserve missing filtered context',()=>{
  const rows=orderedPath(path,messages,new Set(['F1-005']));
  const summary=pathSummary(rows,[{section_id:'A2-S01',event_ids:['E3']},{section_id:'A2-S01',event_ids:['E2','E3']},{section_id:'A2-S02',event_ids:['E1']}]);
  assert.deepEqual(summary,{events:1,total_events:3,human_events:1,relationships:2,renewed_pursuit:1,returns_with_new_relationship:0,article_sections:1});
});
const reflection={path_id:'Q1',event_id:'E1',message:'F1-001',recorded_at:'2026-12-10T12:00:00Z',interest:3,absorption:null,continuation:4,note:'A retrospective note.'};
test('retrospective ratings are optional and restricted to their source event and declared range',()=>{
  assert.equal(validReflection(reflection,path,events),true);
  assert.equal(validReflection({...reflection,interest:0},path,events),false);
  assert.equal(validReflection({...reflection,interest:3.5},path,events),false);
  assert.equal(validReflection({...reflection,causal_score:1},path,events),false);
  assert.equal(validReflection({...reflection,message:'F1-999'},path,events),false);
  assert.equal(validReflection({...reflection,recorded_at:'unknown'},path,events),false);
});
test('self-report series never interpolate missing ratings or substitute coding counts',()=>{
  const ordered=orderedPath(path,messages,new Set(messages.map(m=>m.id)));
  assert.deepEqual(reflectionSeries([reflection],ordered,'interest').map(p=>p.value),[3,null,null]);
  assert.deepEqual(reflectionSeries([reflection],ordered,'absorption').map(p=>p.value),[null,null,null]);
});
