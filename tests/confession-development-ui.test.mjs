import test from 'node:test';
import assert from 'node:assert/strict';
import {filterTrajectory,eventCounts,learningCells} from '../site/confession-development.js';
test('filtered trails disclose missing events and do not change contributions',()=>{
  const t={id:'T',events:[{message:'F1-001',speaker:'human'},{message:'F1-002',speaker:'assistant'},{message:'F1-003',speaker:'human'}]};
  const cut=filterTrajectory(t,new Set(['F1-001','F1-003']));
  assert.equal(cut.partial,true);assert.equal(cut.total_events,3);assert.equal(cut.events.length,2);assert.equal(t.events.length,3);
});
test('appearances and distinct messages differ when an event recurs across trails',()=>{
  assert.deepEqual(eventCounts([{message:'A',speaker:'human'},{message:'A',speaker:'human'},{message:'B',speaker:'assistant'}]),{human:2,assistant:1,unique:2});
});
test('learning matrix preserves an open correction rather than a mastery score',()=>{
  const d=learningCells([{id:'L1',evidence_type:'situated application'},{id:'L2',evidence_type:'open learning opportunity'},{id:'L3',evidence_type:'unknown'}]);
  assert.deepEqual(d.rows.map(x=>x.cells),[[true,false,false,false,false],[false,false,false,false,true],[false,false,false,false,false]]);
  assert.equal(d.categories[4].id,'open');
});

import {visibleDevelopments,contributionCounts,localThirds,featureSummary} from '../site/confession-development.js';
test('one development counts once per role and action even with multiple sources or action records',()=>{
  const rows=[{id:'D1',actions:[{kind:'criterion',speaker:'human',sources:['A']},{kind:'criterion',speaker:'human',sources:['B']},{kind:'criterion',speaker:'assistant',sources:['C']}]},{id:'D2',actions:[{kind:'criterion',speaker:'assistant',sources:['D']}]}];
  const counts=contributionCounts(rows,[{id:'criterion',label:'Specifies a criterion'}]);
  assert.deepEqual(counts[0].human,['D1']);
  assert.deepEqual(counts[0].assistant,['D1','D2']);
});
test('a filtered development retains context but only wholly supported actions enter the visible count',()=>{
  const rows=[{id:'D1',source_ids:['A','B'],actions:[{kind:'criterion',speaker:'human',sources:['A','B']},{kind:'model',speaker:'assistant',sources:['B']}]},{id:'D2',source_ids:['C'],actions:[]}];
  const visible=visibleDevelopments(rows,new Set(['B']));
  assert.equal(visible.length,1);assert.equal(visible[0].partial,true);
  assert.deepEqual(visible[0].visible_actions.map(a=>a.kind),['model']);
  assert.equal(visible[0].actions.length,2);
  assert.equal(rows[0].visible_actions,undefined);
});
test('local thirds preserve original ordered positions before filters',()=>{
  const records=[9,1,7,3,5].map(n=>({message:`F1-${String(n).padStart(3,'0')}`,features:n===1||n===9?['mechanism']:[]}));
  assert.deepEqual(localThirds(records).map(b=>b.records.map(r=>r.message)),[['F1-001','F1-003'],['F1-005','F1-007'],['F1-009']]);
  const full=featureSummary(records,[{id:'mechanism'}],new Set(records.map(r=>r.message)))[0].bins;
  assert.deepEqual(full.map(b=>[b.numerator,b.denominator]),[[1,2],[0,2],[1,1]]);
  const filtered=featureSummary(records,[{id:'mechanism'}],new Set(['F1-001','F1-009']))[0].bins;
  assert.deepEqual(filtered.map(b=>[b.numerator,b.denominator]),[[1,1],[0,0],[1,1]]);
  assert.equal(filtered[1].value,null);
  assert.deepEqual(filtered.map(b=>b.full_ids),full.map(b=>b.full_ids));
});
test('missing evidence is not converted to a negative intensity or learning score',()=>{
  const rows=featureSummary([{message:'F1-001',features:[]}],[{id:'interest'}],new Set(['F1-001']))[0];
  assert.equal(rows.bins[0].value,0);assert.equal(rows.bins[1].value,null);
  assert.equal('intensity' in rows,false);assert.equal('learning_score' in rows,false);
});
