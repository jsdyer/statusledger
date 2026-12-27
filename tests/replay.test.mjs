import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stories,sequence,restore,clock,elapsed} from '../web/replay.mjs';
const {records}=JSON.parse(readFileSync(new URL('../web/notices.json',import.meta.url)));
test('Every replay step resolves to its cited Toronto post and advances',()=>{
  for (const story of stories) {
    const rows=sequence(story,records);
    assert.equal(rows.length,story.steps.length);
    assert.ok(rows.every(r=>r.record.url==='https://status.digitalocean.com/incidents/'+r.key));
    assert.equal(rows[0].delta,null);
  }
  const steps=sequence(stories[0],records);
  assert.equal(steps[1].status,'completed');
  assert.equal(steps[3].status,'completed');
  assert.equal(elapsed(steps[2].delta),'1 h 16 min 35 s');
  assert.match(clock(steps[3].time,'Toronto'),/13.*20:04:46/);
  assert.match(clock(steps[3].time,'UTC'),/14.*01:04:46/);
  assert.equal(sequence(stories[1],records)[2].status,'completed');
});
test('Missing times, unknown selections and inverted posts are not measurements',()=>{
  assert.deepEqual(sequence(stories[0],{}),[]);
  assert.deepEqual(sequence({steps:[...stories[0].steps].reverse()},records),[]);
  assert.equal(elapsed(NaN),'');
  assert.equal(elapsed(-2),'');
  assert.deepEqual(restore('switches.9.toString'),[stories[0],0,'Toronto']);
  const fourth={key:'extra',steps:stories[0].steps.slice(1)};
  assert.deepEqual(restore('extra.2.America/Halifax',[...stories,fourth]),[fourth,1,'Halifax']);
});
