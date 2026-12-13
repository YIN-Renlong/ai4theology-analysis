import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pairGroups, comparison, heatmap, pairDetail, revisionNote} from '../site/confession-dynamics.js';

const data = JSON.parse(readFileSync(new URL('../site/data/confession-analysis.json',import.meta.url),'utf8'));
const {associations, pairs} = data.dynamics;
const byId = new Map(data.messages.map(m=>[m.id,m]));
const links = new Map(data.relationships.map(r=>[r.id,r]));
const codes = data.codebook.functions;

test('all exported cells expose their exact evidence including negatives and missing comparisons',()=>{
  assert.equal(associations.length, 2*4*codes.length**2);
  for (const row of associations) {
    const groups = pairGroups(pairs,byId,row);
    for(const k of 'abcd') assert.equal(groups[k].length,row[k]);
    assert.doesNotMatch(comparison(row),/NaN|Infinity|null/);
    if (row.delta===null) assert.match(comparison(row),/no pairs/i);
  }
  for (const pair of pairs) {
    const html = pairDetail(pair,byId,links);
    assert.ok(html.includes('data-source="'+pair.source+'"'));
    assert.ok(html.includes('data-source="'+pair.target+'"'));
    for (const id of pair.links) assert.ok(html.includes('data-relation="'+id+'"'));
  }
});

test('the default chart distinguishes coded revisions from directed revision links',()=>{
  const row = associations.find(r=>r.thread==='all' && r.direction==='human' && r.source==='objection' && r.target==='revision');
  const html = comparison(row);
  for(const value of ['52.6%', '21.7%', '10/19', '5/23', '+30.9 pp', '+0.321']) assert.ok(html.includes(value));
  const note = revisionNote(row,pairGroups(pairs,byId,row).a,links);
  assert.match(note,/7 of 10/);
  assert.match(note,/F1-049/);
  assert.match(note,/F1-061/);
  assert.equal(revisionNote({...row,direction:'assistant'},[],links),'');
});

test('each direction and thread has an accessible matrix in both units',()=>{
  for(const thread of ['all','F1','F2','F3']) for(const direction of ['human','assistant']) {
    const rows = associations.filter(r=>r.thread===thread && r.direction===direction);
    for(const metric of ['phi','delta']) {
      const html = heatmap(rows,codes,rows[7],metric);
      assert.equal((html.match(/data-dx-cell=/g)||[]).length,121);
      assert.equal((html.match(/aria-pressed="true"/g)||[]).length,1);
      assert.equal((html.match(/tabindex="0"/g)||[]).length,1);
      assert.doesNotMatch(html,/undefined|NaN|Infinity|null/);
      assert.equal((html.match(/>—<\/button>/g)||[]).length,rows.filter(r=>r[metric]===null).length);
    }
  }
});
