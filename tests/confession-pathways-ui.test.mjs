import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {groupPaths, pathChart, pathDetail, articleMatches} from '../site/confession-pathways.js';

const data = JSON.parse(readFileSync(new URL('../site/data/confession-analysis.json',import.meta.url),'utf8'));
const {paths} = data.dynamics;
const messages = new Map(data.messages.map(m => [m.id,m]));
const links = new Map(data.relationships.map(r => [r.id,r]));
const contributions = data.inquiry_analysis.contributions;
const featured = paths.find(p => p.ids.join('/') === 'F1-048/F1-049/F1-050');

test('the path chart groups by ordered relationships and preserves each linked occurrence',()=>{
  const groups = groupPaths(paths,'all');
  assert.equal(groups.length,20);
  assert.deepEqual(groups[0][0].types,['challenges','revises']);
  assert.equal(groups[0].length,6);
  for (const [thread,count] of [['F1',19],['F2',6],['F3',11],['all',36]]) {
    const scoped = groupPaths(paths,thread);
    const html = pathChart(scoped,messages,scoped[0][0]);
    assert.equal((html.match(/aria-pressed="true"/g)||[]).length,1);
    assert.equal((html.match(/data-pathway=/g)||[]).length,count);
    for(const path of paths) {
      assert.equal(html.includes(`data-pathway="${path.links.join('/')}"`),thread==='all'||path.thread===thread);
    }
  }
  assert.match(pathChart(groups,messages,featured),/With intervening turns/);
});

test('article alignment requires a specific contribution from one of the three messages',()=>{
  assert.deepEqual(articleMatches(featured,contributions).map(c=>c.id),['C28','C29']);
  const html = pathDetail(featured,messages,links,contributions);
  assert.match(html,/A protective design must reach its intended users/);
  assert.match(html,/data-source="A2-S06"/);
  assert.doesNotMatch(html,/intervening turn/);
  const absent = paths.find(p=>p.ids[0]==='F1-018'&&p.ids[1]==='F1-019');
  assert.match(pathDetail(absent,messages,links,contributions),/No article link/);
});

test('all pathway nodes and links open their own evidence, and gaps are visible',()=>{
  for (const path of paths) {
    const html = pathDetail(path,messages,links,contributions);
    assert.doesNotMatch(html,/undefined|NaN/);
    for (const id of path.ids) assert.ok(html.includes(`data-source="${id}"`));
    for (const id of path.links) assert.ok(html.includes(`data-relation="${id}"`));
    const gap = messages.get(path.ids[2]).position - messages.get(path.ids[0]).position > 2;
    assert.equal(html.includes('intervening turn'),gap);
  }
});
