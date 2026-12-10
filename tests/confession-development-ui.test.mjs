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
