import test from 'node:test';
import assert from 'node:assert/strict';
import {incidentWeeks,filterEvents,compare,events,csv,eventDate,closed,readableText} from '../web/model.mjs';
const incident={id:'i1',name:'API degraded',kind:'incident',status:'investigating',impact:'minor',created_at:'2026-11-21T09:00:00Z',started_at:'2026-11-21T08:00:00Z',updated_at:'2026-11-21T09:00:00Z',components:[{id:'api',name:'API'}],updates:[{id:'u1',body:'Investigating timeouts',status:'investigating'}],url:'https://example.com/incidents/i1'};
const snapshot=(items,provider='github')=>({providers:[{id:provider,name:provider,events:items}]});
test('filters preserve provider/component distinction and search provider update text',()=>{
 const rows=[...events(snapshot([incident])),...events(snapshot([{...incident,id:'i2',status:'resolved'}],'digitalocean'))];
 assert.equal(filterEvents(rows,{query:'timeouts',provider:'github',component:'github:api'}).length,1);
 assert.equal(filterEvents(rows,{component:'digitalocean:api',state:'open'}).length,0);
 assert.equal(filterEvents(rows,{from:'2026-11-22'}).length,0);
 assert.equal(filterEvents(rows,{until:'2026-11-21',state:'closed'}).length,1);
});
test('missing records are not inferred to be resolved and initial sightings are not new outages',()=>{
 const diffs=compare(snapshot([incident]),snapshot([{...incident,id:'i2'}]));
 assert.deepEqual(diffs.map(c=>c.type),['appeared','not-present']);
 assert.equal(diffs[1].event.status,'investigating');
 assert.match(diffs[1].details,/does not mean resolved/);
 assert.match(diffs[0].details,/may predate/);
});
test('detects same-ID update corrections as well as newly published updates',()=>{
 const after={...incident,status:'resolved',updates:[{...incident.updates[0],body:'Corrected outage details'},{id:'u2',status:'resolved',body:'Recovered'}]};
 const result=compare(snapshot([incident]),snapshot([after]));
 assert.equal(result.length,1);assert.equal(result[0].type,'changed');
 assert.match(result[0].details,/1 new, 1 edited, 0 missing/);
 assert.equal(result[0].previous.updates[0].body,'Investigating timeouts');
 assert.equal(compare(snapshot([incident]),snapshot([structuredClone(incident)])).length,0);
});
test('maintenance dates use scheduled start, and completed is a closed state',()=>{
 assert.equal(eventDate({...incident,kind:'maintenance',scheduled_for:'2026-12-01T00:00:00Z'}),'2026-12-01T00:00:00Z');
 assert.equal(closed({...incident,status:'completed'}),true);
 assert.equal(closed({...incident,status:'monitoring'}),false);
});
test('CSV preserves quoted and multiline source text while neutralizing formula cells',()=>{
 const result=csv(events(snapshot([{...incident,name:'=SUM(1,2)\n"example"'}])),'2026-11-23T00:00:00Z');
 assert.match(result,/"'=SUM\(1,2\)\n""example"""/);
 assert.match(result,/captured_at/);
});

test('provider HTML formatting becomes readable text without mutating retained evidence',()=>{
 const raw='Resolved<br /><br />Pull requests &amp; API recovered.<p><strong>Impact:</strong> &lt;1% &#8212; confirmed.</p><a href="javascript:alert(1)">Report</a>';
 assert.equal(readableText(raw),'Resolved\n\nPull requests & API recovered.\n\nImpact: <1% — confirmed.\n\nReport');
 assert.ok(raw.includes('<br />'));
 assert.equal(readableText('&#x1F426; &#x110000; &unknown;'),'🐦 &#x110000; &unknown;');
 // Unknown markup remains inert text; display code never assigns HTML.
 assert.equal(readableText('<script>alert(1)</script>'),'<script>alert(1)</script>');
});

import {incidentComponents} from '../web/model.mjs';
test('component examples count unique incidents per component and omit maintenance',()=>{
 const component={id:'new',name:'A new service'};
 assert.deepEqual(incidentComponents({events:[
   {kind:'incident',components:[component,component]},
   {kind:'maintenance',components:[component]}
 ]}),[{component,count:1}]);
});

test('weekly chart excludes maintenance and the partial day, and opens matching records',()=>{
  const on = s => ({...incident,started_at:s+'T12:00:00Z'});
  const data = snapshot([on('2025-12-31'),on('2026-01-01'),on('2026-01-07'),
    on('2026-01-08'),{...on('2026-01-07'),kind:'maintenance',scheduled_for:'2026-01-07T12:00:00Z'}]);
  data.captured_at='2026-01-08T14:00:00Z';
  data.providers.push(...snapshot([on('2026-01-04')],'digitalocean').providers);
  const weeks=incidentWeeks(data);
  assert.equal(weeks.length,10);
  assert.deepEqual(weeks.at(-1).counts,[2,1]);
  assert.equal(weeks.at(-2).total,1);
  assert.equal(weeks[0].total,0);
  for(const {filters,total} of weeks) assert.equal(filterEvents(events(data),filters).length,total);
});
