import test from 'node:test';
import assert from 'node:assert/strict';
import {selectArticleMoves, countArticleCodes, formatCodeSets} from '../site/edition-moves.js';

const codes = [{id:'question',label:'Question'}, {id:'qualification',label:'Qualification'}];
const rows = [
  {block_id:'p1',section:'Opening',code_ids:['question','qualification']},
  {block_id:'p2',section:'Opening',code_ids:['question']},
  {block_id:'p3',section:'Later',code_ids:[]},
];
test('section filters retain the full scoped denominator and code intersections', () => {
  const scoped=selectArticleMoves(rows, 'Opening');
  assert.equal(scoped.length,2);
  assert.deepEqual(selectArticleMoves(rows,'Opening',['question','qualification']).map(r=>r.block_id),['p1']);
  assert.deepEqual(countArticleCodes(scoped,codes).map(r=>[r.count,r.denominator]),[[2,2],[1,2]]);
  assert.deepEqual(countArticleCodes(rows,codes).map(r=>[r.count,r.denominator]),[[2,3],[1,3]]);
  assert.equal(rows[2].code_ids.length,0);
});
test('empty sections do not create percentages or phantom matches', () => {
  assert.deepEqual(selectArticleMoves(rows,'Absent'),[]);
  assert.deepEqual(countArticleCodes([],codes).map(r=>[r.count,r.denominator]),[[0,0],[0,0]]);
});
test('multi-code moves are formatted as a set rather than a fabricated within-move sequence', () => {
  assert.equal(formatCodeSets([['question','qualification'],['question']],new Map(codes.map(c=>[c.id,c.label]))),
    '{Question + Qualification} → {Question}');
});
