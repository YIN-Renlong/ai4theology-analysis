import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {wording, retrievalRows, coverage, rankDetail, sectionCoverage} from '../site/confession-audit.js';

const data = JSON.parse(readFileSync(new URL('../site/data/confession-analysis.json',import.meta.url),'utf8'));
const audit = data.retrieval_audit;
test('the comparison keeps separate denominators for both directions and the matched subset',()=>{
  const html = wording(data.reuse,12);
  for (const v of ['28/37','0/37','25/32','1/32','10 of 10','3 of 42']) assert.ok(html.includes(v));
  assert.match(wording(data.reuse,30),/21\/37/);
  assert.match(wording(data.reuse,8),/1\/37/);
});
test('search, consecutive turns and the union refer to the same local links',()=>{
  const rows = retrievalRows(audit,'semantic',3);
  assert.deepEqual(rows.map(row=>row.slice(1)),[[15,1,200],[27,4,205],[32,6,204],[42,10,79],[45,10,237]]);
  assert.deepEqual(retrievalRows(audit,'lexical',3).at(-1).slice(1),[43,10,227]);
  for (const m of ['lexical','semantic']) for (const k of [2,3,5]) {
    const html = coverage(audit,m,k);
    const ids = [...html.matchAll(/data-audit-pair="([^"]+)"/g)].map(m=>m[1]);
    assert.deepEqual([...ids].sort(),audit.pairs.filter(p=>p.local_cross&&!p.adjacent)
      .map(p=>p.relation_ids[0]).sort());
  }
});
test('ranks and evidence show when a change in scope recovers an objection',()=>{
  const pair = audit.pairs.find(p=>p.source==='F1-048'&&p.target==='F1-049');
  const html = rankDetail(data,pair,'semantic',3);
  assert.deepEqual([...html.matchAll(/№ (\d+)/g)].map(m=>+m[1]),[11,5,3]);
  assert.equal((html.match(/audit-hit/g)||[]).length,1);
  assert.equal((rankDetail(data,pair,'lexical',3).match(/audit-hit/g)||[]).length,0);
  for(const p of audit.pairs) {
    const text = rankDetail(data,p,'semantic',3);
    assert.ok(!text.includes('undefined') && !text.includes('NaN'));
    assert.ok(text.includes('data-source="'+p.source+'"') && text.includes('data-source="'+p.target+'"'));
    for(const id of p.relation_ids) assert.ok(text.includes('data-relation="'+id+'"'));
  }
});
test('article alignment separates contextual roles and eligible speakers',()=>{
  assert.deepEqual(sectionCoverage(data),{total:43,both:42,eligible:40});
});
