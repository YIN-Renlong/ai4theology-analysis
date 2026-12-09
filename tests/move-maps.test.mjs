import test from 'node:test';
import assert from 'node:assert/strict';
import {computeCodeMatrix, computeCodeOverlap, computeSectionRates, overlapColour} from '../site/edition-move-maps.js';
const codes = [{id:'a'},{id:'b'},{id:'c'}];
const rows = [
 {block_id:'p1',section:'First',code_ids:['a','b']},
 {block_id:'p2',section:'First',code_ids:['a']},
 {block_id:'p3',section:'Second',code_ids:['b']},
 {block_id:'p4',section:'Second',code_ids:[]},
];
test('binary matrix preserves every passage and the supplied code order',()=>{
 assert.deepEqual(computeCodeMatrix(rows,codes),[[1,1,0],[1,0,0],[0,1,0],[0,0,0]]);
 assert.deepEqual(computeCodeMatrix(rows,[codes[1],codes[0]]),[[1,1],[0,1],[1,0],[0,0]]);
});
test('Jaccard uses the union of matching passages, not total article length',()=>{
 const matrix=computeCodeOverlap(rows,codes);
 assert.equal(matrix[0][1].count,1); assert.equal(matrix[0][1].union_count,3);
 assert.equal(matrix[0][1].jaccard,1/3); assert.deepEqual(matrix[0][1].marginal_counts,[2,2]);
 assert.equal(matrix[1][0].jaccard,matrix[0][1].jaccard);
 assert.equal(matrix[0][0].count,2); assert.equal(matrix[0][0].jaccard,1);
 assert.equal(matrix[2][2].jaccard,null); assert.equal(matrix[0][2].jaccard,0);
 assert.equal(computeCodeOverlap([],codes)[0][1].jaccard,null);
});
test('section rates use scoped denominators and intersections while unselected coverage excludes uncoded rows',()=>{
 assert.deepEqual(computeSectionRates(rows,['a','b']).map(r=>[r.section,r.count,r.denominator,r.proportion]),[['First',1,2,.5],['Second',0,2,0]]);
 assert.deepEqual(computeSectionRates(rows).map(r=>[r.count,r.denominator]),[[2,2],[1,2]]);
 assert.deepEqual(computeSectionRates(rows,['a'])[0].block_ids,['p1','p2']);
 assert.deepEqual(computeSectionRates([],['a']),[]);
});
test('colour mapping is bounded and does not rescale the maximum overlap',()=>{
 assert.equal(overlapColour(-1),overlapColour(0)); assert.equal(overlapColour(2),overlapColour(1));
 assert.equal(overlapColour(null),overlapColour(0)); assert.notEqual(overlapColour(.5),overlapColour(1));
});
