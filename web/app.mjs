import {mount,zonePicker} from './bulletins.mjs';
import {clock,elapsed} from './replay.mjs';
let reportZone='UTC';
import {incidentWeeks, closed, titleCase, eventDate, keyOf, events, filterEvents, compare, csv, readableText, incidentComponents} from './model.mjs?v=weeks';
const $ = id => document.getElementById(id);
const el = (tag, content, cls) => {const n=document.createElement(tag);if(content!==undefined)n.textContent=content;if(cls)n.className=cls;return n;};
const date = value => value ? new Intl.DateTimeFormat('en-CA',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'}).format(new Date(value))+' UTC' : 'Not supplied';
const day = value => value ? value.slice(0,10) : 'No date';
const chip = (text, attention=false) => el('span',text,'chip'+(attention?' attention':''));
let manifest, snapshot, selected, rows=[], limit=40;
const cache=new Map();
async function read(file){if(!/^\d{8}T\d{6}Z\.json$/.test(file))throw Error('Invalid capture path');if(!cache.has(file)){const r=await fetch('./data/'+file);if(!r.ok)throw Error('Capture unavailable');const data=await r.json();if(data.schema_version!==1||!Array.isArray(data.providers))throw Error('Unsupported capture');cache.set(file,data);}return cache.get(file);}
function external(url,label){const a=el('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
function describeComponent(provider,c){const parent=provider.components.find(x=>x.id===c.group_id);return parent?`${parent.name} / ${c.name}`:c.name;}
function openExamples(filters, event) {
 for(const id of ['search','provider','kind','state','component','from','until']) $(id).value=filters[id]||'';
 componentOptions();
 $('component').value=filters.component||'';
 selected=event ? keyOf(event) : null;
 limit=40;
 renderResults();
 $('event-list').scrollTop=0;
 const target=event ? $('detail') : $('result-count');
 target.tabIndex=-1;
 target.focus();
 target.scrollIntoView({block:'start'});
}
function example(label,filters,event) {
 const b=el('button',label,'example');
 b.type='button';
 b.onclick=()=>openExamples(filters,event);
 return b;
}
function drawWeeks() {
 const fmt = new Intl.DateTimeFormat('en-GB', {month:'short',day:'numeric',timeZone:'UTC'});
 const short = value => fmt.format(new Date(value+'T00:00:00Z'));
 const weeks = incidentWeeks(snapshot);
 const peak = Math.max(1,...weeks.map(w=>w.total));
 const chart = $('weeks');
 chart.replaceChildren();
 $('plot-caption').textContent = 'Capture '+day(snapshot.captured_at);
 $('period').replaceChildren(el('span',short(weeks[0].filters.from)),el('span','7 days per bar'),el('span',short(weeks.at(-1).filters.until)));
 const legend = document.querySelector('.legend');
 legend.replaceChildren(...snapshot.providers.map(p => el('span',p.name)));
 $('reading').textContent = 'Select a week to see its incident reports ↓';
 for(const {filters,counts,total} of weeks){
   const label = short(filters.from)+' – '+short(filters.until);
   const breakdown = counts.map((n,i)=>snapshot.providers[i].name+' '+n).join(' · ');
   const bar = el('button');
   bar.type='button';
   bar.setAttribute('aria-label', 'Show '+total+' incidents, '+filters.from+' to '+filters.until+'. '+breakdown);
   bar.append(el('span',total,'bar-count'));
   const stack = el('span',undefined,'stack');
   stack.style.height = (total/peak*62)+'%';
   counts.forEach(count => {
     const part = el('span');
     part.style.flex = String(count);
     stack.append(part);
   });
   bar.append(stack);
   bar.onfocus = bar.onpointerenter = () => { $('reading').textContent = label+' · '+breakdown; };
   bar.onclick = () => openExamples(filters);
   chart.append(bar);
 }
 $('activity').hidden = false;
}
function providers(){
 $('providers').replaceChildren();
 for(const p of snapshot.providers){
  const box=el('article',undefined,'provider-card'),head=el('div',undefined,'provider-head');
  head.append(el('h2',p.name),chip(p.status.description,p.status.indicator!=='none'));box.append(head);
  box.append(el('p','Provider status saved '+date(snapshot.captured_at)));
  const reports=filterEvents(events(snapshot),{provider:p.id,kind:'incident'});
  if(reports.length){
   const e=reports[0];
   box.append(el('h3','Most recent incident by start date'),
     example(day(eventDate(e))+' · '+e.name+' →',{provider:p.id,kind:'incident'},e),
     el('p',titleCase(e.status)+' · '+e.updates.length+' provider updates'));
  }
  const counts=el('div',undefined,'provider-counts');
  for(const [number,label] of [[p.events.filter(e=>e.kind==='incident').length,'incidents in feed'],[p.events.filter(e=>e.kind==='maintenance').length,'maintenance records'],[p.events.filter(e=>!closed(e)).length,'not marked closed']]){
   const filter=label==='incidents in feed'?{kind:'incident'}:label==='maintenance records'?{kind:'maintenance'}:{state:'open'};
   const item=example('',{provider:p.id,...filter});item.disabled=!number;
   item.append(el('strong',number),el('span',label));counts.append(item);
  }box.append(counts);
  const dates=p.events.filter(e=>e.kind==='incident').map(eventDate).filter(Boolean).sort();
  box.append(el('p',dates.length?`Incident start/creation dates: ${day(dates[0])} – ${day(dates.at(-1))}. Feed windows differ.`:'No incidents present in this response.'));
  const groups=incidentComponents(p);
  if(groups.length){
   box.append(el('h3','Components named in incidents'),el('p','Most frequently named in this feed. One incident can name several components. Choose a bar to see the reports.'));
   const chart=el('div',undefined,'component-bars');
   for(const {component:c,count} of groups.slice(0,5)){
    const button=example('',{provider:p.id,kind:'incident',component:p.id+':'+c.id});
    button.append(el('span',describeComponent(p,p.components.find(x=>x.id===c.id)||c)),el('strong',count));
    button.style.setProperty('--share',100*count/groups[0].count+'%');
    chart.append(button);
   }
   box.append(chart);
  }
  const details=el('details'),summary=el('summary',`${p.components.length} reported components · inspect status`),list=el('ul',undefined,'component-list');
  for(const c of [...p.components].sort((a,b)=>describeComponent(p,a).localeCompare(describeComponent(p,b)))){const li=el('li');li.append(el('span',describeComponent(p,c)),el('span',titleCase(c.status)));list.append(li);}details.append(summary,list);box.append(details,external(p.url,'Open provider status ↗'));$('providers').append(box);
 }
}
function componentOptions(){
 const prev=$('component').value;$('component').replaceChildren(new Option('All components',''));
 for(const p of snapshot.providers.filter(p=>!$('provider').value||p.id===$('provider').value)){
  const group=el('optgroup');group.label=p.name;
  const known=new Map(p.components.map(c=>[c.id,describeComponent(p,c)]));for(const e of p.events)for(const c of e.components)if(!known.has(c.id))known.set(c.id,c.name);
  for(const [id,name] of [...known].sort((a,b)=>a[1].localeCompare(b[1])))group.append(new Option(name,`${p.id}:${id}`));$('component').append(group);
 }if([...$('component').options].some(o=>o.value===prev))$('component').value=prev;
}
function filters(){return Object.fromEntries(['provider','kind','state','component','from','until'].map(k=>[k,$(k).value]).concat([['query',$('search').value]]));}
function renderResults(){
 rows=filterEvents(events(snapshot),filters());$('result-count').textContent=`${rows.length} matching ${rows.length===1?'record':'records'} · captured ${day(snapshot.captured_at)}`;
 const list=$('event-list'), scroll=list.scrollTop, restoreFocus=list.contains(document.activeElement);list.replaceChildren();
 if(!rows.length){list.append(el('p','No records match these filters. Try another date range or clear the filters.','empty'));$('detail').replaceChildren(el('p','No matching record selected.','muted'));selected=null;}
 else if(!rows.some(e=>keyOf(e)===selected))selected=keyOf(rows[0]);
 for(const e of rows.slice(0,limit)){
  const b=el('button',undefined,'event-button');b.type='button';b.setAttribute('aria-pressed',String(keyOf(e)===selected));
  const meta=el('span',undefined,'meta');meta.append(el('span',e.providerName),el('span',day(eventDate(e))));
  const tags=el('span',undefined,'record-tags');tags.append(chip(titleCase(e.status),!closed(e)),el('span',e.kind,'muted'));
  b.append(meta,el('strong',e.name),tags);b.addEventListener('click',()=>{selected=keyOf(e);renderResults();if(matchMedia("(max-width: 800px)").matches){$("detail").focus();$("detail").scrollIntoView({block:"start"});}});list.append(b);
 }
 list.scrollTop=scroll;if(restoreFocus)list.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
 $('more').hidden=rows.length<=limit;if(selected)renderDetail(rows.find(e=>keyOf(e)===selected));
}
function renderDetail(e){
 const panel=$('detail');panel.replaceChildren();panel.append(el('div',`${e.providerName.toUpperCase()} / ${e.kind.toUpperCase()}`,'eyebrow'),el('h3',e.name),chip(titleCase(e.status),!closed(e)));
 const a=external(e.url,'Read the original provider report ↗');a.className='source-link';panel.append(el('br'),a);
 const back=el('a','Back to matching reports');back.href='#result-count';
 const permalink=el('a','Link to this saved report');
 permalink.href='?capture='+encodeURIComponent(snapshot.captured_at)+'&report='+encodeURIComponent(keyOf(e))+'#detail';
 panel.append(el('br'),permalink,' · ',back,el('p','Saved '+date(snapshot.captured_at)+'. Links to a capture expire when it leaves the 90-collection archive.'));
 const dl=el('dl');for(const [label,value] of [[e.kind==='maintenance'?'Scheduled start':'Reported start / creation',date(eventDate(e))],['Provider last updated',date(e.updated_at)],['Impact reported',titleCase(e.impact)],['Components',e.components.map(c=>c.name).join(', ')||'None named'],...(e.kind==='maintenance'?[['Scheduled end',date(e.scheduled_until)]]:[])]){const group=el('div');group.append(el('dt',label),el('dd',value));dl.append(group);}panel.append(dl,el('h4',`${e.updates.length} PROVIDER UPDATES · NEWEST FIRST`));
 const label=el('label','Read posts in '),zone=el('select');
 zone.id='post-time';label.id='post-times';label.append(zone);
 const list=el('ol',undefined,'timeline');
 const updates=[...e.updates].sort((a,b)=>(b.display_at||b.created_at||'').localeCompare(a.display_at||a.created_at||''));
 function paintTimes(){
   list.replaceChildren();
   updates.forEach((u,i)=>{
     const t=Date.parse(u.display_at||u.created_at);
     const older=updates[i+1];
     const gap=older?elapsed(t-Date.parse(older.display_at||older.created_at)):'';
     const timestamp=Number.isFinite(t)?clock(t,reportZone)+' '+reportZone:'No time supplied';
     const li=el('li');li.append(el('div',titleCase(u.status)+' · '+timestamp,'update-meta'));
     if(gap)li.append(el('small',gap+' after the preceding post'));
     li.append(el('p',readableText(u.body)||'No narrative supplied.'));list.append(li);
   });
 }
 zonePicker(zone,reportZone,z=>{reportZone=z;paintTimes();});
 paintTimes();
 if(updates.length)panel.append(label,el('p','Newest first. Gaps use displayed post times, falling back to creation time. The report summary stays in UTC.','muted'));
 panel.append(list);if(!e.updates.length)panel.append(el('p','No update messages in this response.','muted'));
}
function sources(){
 const holder=$('sources');holder.replaceChildren();for(const p of snapshot.providers){holder.append(el('h3',p.name));for(const s of p.sources){const div=el('div',undefined,'source-row');div.append(external(s.url,s.url),el('p',`Retrieved ${date(s.retrieved_at)} · ${s.bytes.toLocaleString()} bytes`),el('code',`SHA-256 ${s.sha256}`));holder.append(div);}}
}
let captureRequest=0;
async function selectCapture(){const request=++captureRequest;try{const next=await read($('capture').value);if(request!==captureRequest)return;snapshot=next;
 const tor=$('b-find');
 const query='TOR1';
 const matches=filterEvents(events(snapshot),{query,provider:'digitalocean'});
 tor.hidden=!matches.length;
 tor.textContent='Find TOR1 in '+day(snapshot.captured_at)+' capture ('+matches.length+')';
 tor.onclick=()=>openExamples({search:query,provider:'digitalocean'});
 limit=40;providers();drawWeeks();componentOptions();renderResults();sources();$('export-csv').disabled=false;$('export-json').disabled=false;$('load-status').textContent=`Viewing reports saved ${date(snapshot.captured_at)}.`;}catch(e){$('load-status').textContent='Could not load that capture. The previous capture remains displayed.';}}
async function runComparison(){
 const out=$('comparison');out.replaceChildren();const beforeFile=$('before').value,afterFile=$('after').value;
 if(beforeFile===afterFile){out.append(el('p','Choose two different retained captures to compare.','empty'));return;}
 try{const [before,after]=await Promise.all([read(beforeFile),read(afterFile)]);if(before.captured_at>=after.captured_at){out.append(el('p','Choose an earlier capture that precedes the later capture.','empty'));return;}const changes=compare(before,after);out.append(el('p',`${changes.length} changed, appeared or missing records between ${date(before.captured_at)} and ${date(after.captured_at)}. Counts describe reporting changes.`));
  if(!changes.length)out.append(el('p','The event records are unchanged between these captures. Component status may still differ.','empty'));
  for(const c of changes){const box=el('article',undefined,'compare-entry');box.append(chip(c.type==='not-present'?'Not present later':titleCase(c.type)),el('h3',`${c.event.providerName} · ${c.event.name}`),el('p',c.details),external(c.event.url,'Original report ↗'));if(c.type==='changed'){const d=el('details');d.append(el('summary','Inspect previous and later provider text'));for(const [label,event] of [['Earlier',c.previous],['Later',c.event]]){d.append(el('h4',label));for(const u of event.updates)d.append(el('p',`${date(u.display_at||u.created_at)} · ${titleCase(u.status)}\n${readableText(u.body)}`));}box.append(d);}out.append(box);}
  for(const p of after.providers){const old=before.providers.find(x=>x.id===p.id);if(!old)continue;const changes=p.components.filter(c=>old.components.some(x=>x.id===c.id&&x.status!==c.status));if(changes.length)out.append(el('p',`${p.name} component state changes: ${changes.map(c=>`${describeComponent(p,c)} → ${titleCase(c.status)}`).join('; ')}`));}
 }catch(e){out.append(el('p','Comparison could not load. Please retry.','error'));}
}
function download(content,name,type){const url=URL.createObjectURL(new Blob([content],{type}));const a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('provider').addEventListener('change',()=>{if(!snapshot)return;componentOptions();limit=40;renderResults();});for(const id of ['search','kind','state','component','from','until'])$(id).addEventListener(id==='search'?'input':'change',()=>{if(snapshot){limit=40;renderResults();}});
$('reset').addEventListener('click',()=>{for(const id of ['search','provider','kind','state','component','from','until'])$(id).value='';if(snapshot){componentOptions();limit=40;renderResults();}});
$('more').addEventListener('click',()=>{limit+=40;renderResults();});$('capture').addEventListener('change',selectCapture);$('compare').addEventListener('click',runComparison);
$('export-csv').addEventListener('click',()=>download(csv(rows,snapshot.captured_at),'status-ledger-'+day(snapshot.captured_at)+'.csv','text/csv;charset=utf-8'));
$('export-json').addEventListener('click',()=>download(JSON.stringify(snapshot,null,2),'status-ledger-'+snapshot.captured_at.replaceAll(':','')+'.json','application/json'));
async function init(){try{const response=await fetch('./data/index.json');if(!response.ok)throw Error('No capture index');manifest=await response.json();if(!manifest.captures?.length)throw Error('No retained captures');for(const id of ['capture','before','after'])for(const entry of manifest.captures)$(id).append(new Option(date(entry.captured_at),entry.file));$('captured').textContent=date(manifest.captures[0].captured_at);$('capture-count').textContent=`${manifest.captures.length} retained capture${manifest.captures.length===1?'':'s'} · history begins ${day(manifest.captures.at(-1).captured_at)}`;
 const age=(Date.now()-Date.parse(manifest.captures[0].captured_at))/86400000;if(age>2)$('capture-count').append(` · Collection is ${Math.floor(age)} days old; check the source for current status.`);
 if(manifest.captures.length>1){$('before').selectedIndex=1;$('compare').disabled=false;}else $('comparison').append(el('p','Baseline captured. Changes become available after the next successful daily collection. The incident timelines above already contain the providers’ earlier updates.','empty'));
 if(manifest.captures.length>1){
  const shortcut=$('latest-changes');shortcut.hidden=false;
  shortcut.onclick=()=>{$('before').selectedIndex=1;$('after').selectedIndex=0;runComparison();$('compare').focus();$('changes').scrollIntoView();};
 }
 const params=new URLSearchParams(location.search);
 const index=manifest.captures.findIndex(c=>c.captured_at===params.get('capture'));
 if(index>=0)$('capture').selectedIndex=index;
 await selectCapture();
 if(params.has('report') && snapshot){
  const event=index>=0 && events(snapshot).find(e=>keyOf(e)===params.get('report'));
  if(event){
    selected=keyOf(event);limit=Math.max(40,rows.findIndex(e=>keyOf(e)===selected)+1);
    renderResults();$('detail').focus();$('detail').scrollIntoView();
  }else{
    $('load-status').textContent='That saved report is unavailable or has expired. Showing other reports from '+date(snapshot.captured_at)+'.';
    $('load-status').scrollIntoView();
  }
 }
 }catch(e){$('load-status').className='error';$('load-status').textContent='The retained ledger could not load. Reload this page or use the official provider links below. No current status is inferred from missing data.';$('captured').textContent='Capture unavailable';}}
init();

// The permanent examples remain readable if the rotating data feed is unavailable.
fetch('./notices.json').then(r=>{if(!r.ok)throw Error('Missing examples');return r.json();})
  .then(mount).catch(()=>{ $('b-invite').hidden=true; });
