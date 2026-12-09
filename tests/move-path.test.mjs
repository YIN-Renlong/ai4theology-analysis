import test from 'node:test';
import assert from 'node:assert/strict';
import {buildMovePath} from '../site/edition-move-path.js';

const moves = [
  {id:'a',episode_id:'E1',actor:'human',basis:'recorded_move'},
  {id:'b',episode_id:'E1',actor:'assistant',basis:'hypothetical_content',gap_before:true},
  {id:'c',episode_id:'E1',actor:'assistant',basis:'recorded_move'},
  {id:'d',episode_id:'E2',actor:'human',basis:'recorded_move'},
];
test('path preserves selected source order, separates actors and uses equal excerpt spacing', () => {
  const model = buildMovePath(moves);
  assert.deepEqual(model.points.map(p=>p.id), ['a','b','c','d']);
  assert.deepEqual(model.points.map(p=>p.lane), ['human','assistant','assistant','human']);
  assert.equal(model.points[0].y,model.points[3].y);
  assert.notEqual(model.points[0].y,model.points[1].y);
  assert.equal(model.points[1].x-model.points[0].x,model.points[2].x-model.points[1].x);
});
test('path marks source gaps and hypothetical content without connecting separate episodes', () => {
  const {segments,points}=buildMovePath(moves);
  assert.equal(segments.length,2);
  assert.equal(segments[0].gapped,true);
  assert.equal(segments[1].gapped,false);
  assert.deepEqual(segments.map(s=>s.hypothetical),[true,true]);
  assert.deepEqual(points.map(p=>p.hypothetical),[false,true,false,false]);
});
test('empty or singleton excerpts produce no inferred connections', () => {
  assert.deepEqual(buildMovePath([]).segments,[]);
  assert.deepEqual(buildMovePath(moves.slice(0,1)).segments,[]);
});
