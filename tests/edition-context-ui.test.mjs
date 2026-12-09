import test from 'node:test';
import assert from 'node:assert/strict';
import {similarityColour, lexicalPairExclusion} from '../site/edition-context.js';

test('full and detailed scales share endpoints while detailed scale reveals low similarities', () => {
  assert.equal(similarityColour(0), 'rgb(247,248,252)');
  assert.equal(similarityColour(1), 'rgb(25,58,177)');
  assert.equal(similarityColour(0, 0.3), similarityColour(0));
  assert.equal(similarityColour(0.3, 0.3), similarityColour(1));
  assert.equal(similarityColour(0.15, 0.3), similarityColour(0.5));
  assert.notEqual(similarityColour(0.2978, 0.3), similarityColour(0.2978));
});

test('values outside the colour range saturate and the self-comparison stays grey on both scales', () => {
  assert.equal(similarityColour(0.8, 0.3), similarityColour(1));
  assert.equal(similarityColour(-0.1, 0.3), similarityColour(0));
  assert.equal(similarityColour(NaN, 0.3), similarityColour(0));
  assert.equal(similarityColour(1, 1, true), '#c8cbd1');
  assert.equal(similarityColour(1, 0.3, true), '#c8cbd1');
});

test('undrawn selected pairs distinguish the similarity threshold, body separation and ranking', () => {
  const options = {minimum_cosine: 0.1, min_body_index_distance: 3};
  assert.match(lexicalPairExclusion(0.099, 8, options, 18), /below the threshold of 0\.100/);
  assert.match(lexicalPairExclusion(0.2, 2, options, 18), /body-order distance is 2, below the minimum of 3/);
  assert.equal(lexicalPairExclusion(0.1, 3, options, 18), 'This pair qualifies but is outside the strongest 18 connections currently drawn.');
  assert.match(lexicalPairExclusion(0.05, 1, options, 8), /below the threshold.*body-order distance/);
  assert.match(lexicalPairExclusion(0.2, NaN, options, 18), /outside the eligible body passages/);
});
