export const clocks = {
  Toronto:'America/Toronto', Halifax:'America/Halifax', 'St. John’s':'America/St_Johns',
  Winnipeg:'America/Winnipeg', Edmonton:'America/Edmonton', Vancouver:'America/Vancouver', UTC:'UTC'
};

// The linked facts are human readings of individual updates. A status field
// alone cannot distinguish cancellation from completion of maintenance.
export const stories = [
  {key:'switches',label:'Two finishes',title:'Why did Toronto maintenance finish twice?',steps:[
    ['xbc94j0kdrng','6f1t3t0y1yl3','Work starts','DigitalOcean posts that maintenance is underway on the network switches that carry storage traffic in Toronto.'],
    ['xbc94j0kdrng','mt16ytdsvtf0','All done?','The first notice closes at the scheduled end. Would you stop checking here?'],
    ['rc8fz6zchslb','kl4hcq1psjvq','Still going','A second notice links back to the first. The work ran past the original window and the team is still upgrading the switches.'],
    ['rc8fz6zchslb','hvlj8qqgg1kc','Closed again','The second notice closes. Two reports describe one continuing job. Neither tells us how long any customer lost access.']
  ]},
  {key:'spaces',label:'A cancellation',title:'Can “completed” mean “cancelled”?',steps:[
    ['tdz57gsr1j90','0kvmp2lctqzg','One hour to go','DigitalOcean announces a one-hour countdown for storage maintenance in four regions, including Toronto.'],
    ['tdz57gsr1j90','gk01vjd4q1gn','In progress','The next update says the maintenance has begun.'],
    ['tdz57gsr1j90','18ywzxw2qzlv','Cancelled','The status says completed. The message says the maintenance was cancelled, with no new date yet.'],
    ['mw0kv1pvk6hm','xb5v16cvm7d1','A shorter list','A rescheduling notice names three regions. Toronto is still listed, along with Amsterdam and Frankfurt. The original also listed BLR1.']
  ]},
  {key:'routing',label:'A fix in stages',title:'When does a fix become a resolution?',steps:[
    ['nfhvp4yhyrfl','2ysnlytcf8fb','Trouble in Toronto','Traffic to and from certain reserved internet addresses is failing. The report concerns a particular service in Toronto.'],
    ['nfhvp4yhyrfl','mx2r629wp7mh','Cause identified','The team reports that it has found the cause. Finding a cause and restoring traffic are separate steps.'],
    ['nfhvp4yhyrfl','y903yzdmw49d','Watch the fix','The team reports a fix and starts watching the results. The incident is still open.'],
    ['nfhvp4yhyrfl','fdg9nrm0b8lc','Resolution posted','DigitalOcean now confirms normal operation. These are the times of its updates. Individual experiences may differ.']
  ]}
];

export function sequence(story, records) {
  const rows=[];
  for(const [key,id,title,text] of story.steps) {
    const record=records[key], update=record?.updates[id];
    if(!update || !Number.isFinite(Date.parse(update[0])) || !update[1])return [];
    const time=Date.parse(update[0]);
    const delta=rows.length?time-rows.at(-1).time:null;
    if(delta!==null && delta<=0)return [];
    rows.push({key,id,title,text,record,stamp:update[0],status:update[1],time,delta});
  }
  return rows;
}
export function clock(time,zone) {
  return new Intl.DateTimeFormat('en-CA',{timeZone:clocks[zone] || 'UTC',hourCycle:'h23',
    month:'short',day:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(time);
}
export function elapsed(ms) {
  if(!Number.isFinite(ms) || ms<0)return '';
  const s=Math.round(ms/1000);
  return (s>=3600?Math.floor(s/3600)+' h ':'')+(s>=60?Math.floor(s%3600/60)+' min ':'')+s%60+' s';
}
export function restore(raw,options=stories) {
  const [key,step,zone]=(raw||'').split('.');
  const story=options.find(s=>s.key===key) || options[0];
  const stage=Number(step);
  return [story,Number.isInteger(stage)&&stage>0&&stage<=story.steps.length?stage-1:0,
    Object.keys(clocks).find(k=>clocks[k]===zone) || 'Toronto'];
}
