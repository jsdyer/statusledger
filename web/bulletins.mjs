import {sequence,restore,clock,elapsed,stories,clocks} from './replay.mjs';

const by=id=>document.getElementById('b-'+id);
function node(tag,text) {
  const el=document.createElement(tag);
  el.textContent=text;
  return el;
}
const readable=status=>status.replaceAll('_',' ');
export function zonePicker(select,zone,onchange) {
  select.replaceChildren(...Object.keys(clocks).map(label=>new Option(label,label)));
  select.value=zone;
  select.onchange=()=>onchange(select.value);
}

export function mount(data) {
  const section=document.getElementById('bulletins');
  const available=stories.filter(s=>sequence(s,data.records).length);
  if(!available.length)return;
  const params=new URLSearchParams(location.search);
  let [story,pos,zone]=restore(params.get('desk'),available);
  let steps;
  function show(update) {
    const row=steps[pos];
    [...by('steps').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===pos)));
    by('current').textContent='Posted in '+zone+' time';
    by('time').dateTime=row.stamp;
    by('time').textContent=clock(row.time,zone);
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:clocks[zone],hourCycle:'h23',hour:'numeric',minute:'numeric',second:'numeric'}).formatToParts(row.time);
    const {hour,minute,second}=Object.fromEntries(parts.map(p=>[p.type,Number(p.value)]));
    const hand=minute+second/60;
    by('short').setAttribute('transform','rotate('+((hour%12+hand/60)*30)+')');
    by('long').setAttribute('transform','rotate('+(hand*6)+')');
    by('heading').textContent=row.title;
    by('copy').textContent=row.text;
    by('gap').textContent=pos?elapsed(row.delta)+' since the previous stop':'First selected post';
    by('prev').disabled=pos===0;
    by('next').textContent=pos===steps.length-1?'Start again ↺':'Next update →';
    by('source').href=row.record.url;
    by('link').href='?desk='+story.key+'.'+(pos+1)+'.'+encodeURIComponent(clocks[zone])+'#bulletins';
    if(update)history.replaceState(null,'',by('link').href);
  }
  function draw(update=true) {
    document.getElementById('bulletin-title').textContent=story.title;
    [...by('menu').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(available[i]===story)));
    steps=sequence(story,data.records);
    by('steps').replaceChildren();
    by('proof').replaceChildren();
    const notices=[...new Set(steps.map(row=>row.key))];
    steps.forEach((row,i)=>{
      const when=clock(row.time,zone);
      const b=node('button','');
      const label=readable(row.status);
      b.append(node('span',when.split(',')[0]),node('b',when.match(/\d\d:\d\d:\d\d/)[0]),
        node('em',label),node('small','№ '+(notices.indexOf(row.key)+1)));
      b.setAttribute('aria-label',when+' · '+label+' · notice '+(notices.indexOf(row.key)+1));
      b.onclick=()=>{pos=i;show(true);};
      by('steps').append(b);
      const li=node('li',''),a=node('a',row.record.name);
      a.href=row.record.url;
      li.append(a,node('div',row.stamp+' · '+label+' · update '+row.id));
      by('proof').append(li);
    });
    show(update);
  }
  by('saved').textContent='DigitalOcean statements saved '+data.captured.replace('T',' ').replace('Z',' UTC')+'. Follow each report or search the saved capture for the update ID and its created_at field. Some posts are skipped in this replay.';
  for(const s of available){
    const b=node('button',s.label);
    b.onclick=()=>{story=s;pos=0;draw();};
    by('menu').append(b);
  }
  zonePicker(by('zone'),zone,value=>{zone=value;draw();});
  by('prev').onclick=()=>{if(pos>0){pos--;show(true);}};
  by('next').onclick=()=>{pos=(pos+1)%steps.length;show(true);};
  draw(false);
  section.hidden=false;
  by('invite').hidden=false;
  if(location.hash==='#bulletins')section.scrollIntoView();
}
