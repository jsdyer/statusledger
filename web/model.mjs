export const closed = e => ['resolved', 'completed'].includes(e.status);
export const titleCase = s => String(s || 'unknown').replaceAll('_', ' ');
export const eventDate = e => e.kind === 'maintenance' ? (e.scheduled_for || e.created_at) : (e.started_at || e.created_at);
export const keyOf = e => `${e.provider}:${e.kind}:${e.id}`;
// Display formatting only: source bodies remain unchanged in captures and exports.
// Callers still render the returned string with textContent, never as HTML.
export function readableText(value) {
  const entities = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',mdash:'—',ndash:'–',hellip:'…',lsquo:'‘',rsquo:'’',ldquo:'“',rdquo:'”',bull:'•'};
  return String(value ?? '')
    .replace(/<br\b[^>]*\/?\s*>/gi, '\n')
    .replace(/<\/?(?:p|div|blockquote|h[1-6]|ul|ol)\b[^>]*>/gi, '\n\n')
    .replace(/<li\b[^>]*>/gi, '\n• ').replace(/<\/li\s*>/gi, '\n')
    .replace(/<\/?(?:a|strong|em|b|i|u|span|code|pre)\b[^>]*>/gi, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity) => {
      if (entity.startsWith('#')) {
        const code = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2),16) : Number(entity.slice(1));
        return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : match;
      }
      return entities[entity.toLowerCase()] ?? match;
    })
    .replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
export function events(snapshot) {
  return snapshot.providers.flatMap(p => p.events.map(e => ({...e, provider:p.id, providerName:p.name})));
}
export function filterEvents(rows, filters = {}) {
  const query = (filters.query || '').toLowerCase().trim();
  return rows.filter(e => (!filters.provider || e.provider === filters.provider)
    && (!filters.kind || e.kind === filters.kind)
    && (!filters.state || (filters.state === 'closed' ? closed(e) : !closed(e)))
    && (!filters.component || e.components.some(c => `${e.provider}:${c.id}` === filters.component))
    && (!filters.from || (eventDate(e) || '').slice(0,10) >= filters.from)
    && (!filters.until || (eventDate(e) || '').slice(0,10) <= filters.until)
    && (!query || [e.name,e.providerName,...e.components.map(c=>c.name),...e.updates.map(u=>u.body)].join(' ').toLowerCase().includes(query)))
    .sort((a,b)=>(eventDate(b)||'').localeCompare(eventDate(a)||''));
}
export function compare(before, after) {
  const old = new Map(events(before).map(e=>[keyOf(e),e]));
  const current = new Map(events(after).map(e=>[keyOf(e),e]));
  const result=[];
  for (const [key,e] of current) {
    const previous=old.get(key);
    if(!previous) result.push({type:'appeared', event:e, previous:null, details:'First seen in this comparison; may predate our capture.'});
    else if(JSON.stringify(e)!==JSON.stringify(previous)) {
      const oldUpdates=new Map(previous.updates.map(u=>[u.id,u]));
      const added=e.updates.filter(u=>!oldUpdates.has(u.id)).length;
      const edited=e.updates.filter(u=>oldUpdates.has(u.id)&&JSON.stringify(u)!==JSON.stringify(oldUpdates.get(u.id))).length;
      const removed=previous.updates.filter(u=>!e.updates.some(n=>n.id===u.id)).length;
      result.push({type:'changed',event:e,previous,details:`${previous.status} → ${e.status}; ${added} new, ${edited} edited, ${removed} missing updates.`});
    }
  }
  for (const [key,e] of old) if(!current.has(key)) result.push({type:'not-present',event:e,previous:e,details:'Not present in the later response. It may have aged out of the provider feed; this does not mean resolved.'});
  return result;
}
function cell(value) {
  let s=String(value??'');
  if (/^[=+@\-\t\r]/.test(s)) s="'"+s;
  return '"'+s.replaceAll('"','""')+'"';
}
export function csv(rows, captured) {
  return [['provider','kind','title','status','impact','event_date','provider_updated_at','captured_at','source_url'], ...rows.map(e=>[e.providerName,e.kind,e.name,e.status,e.impact,eventDate(e),e.updated_at,captured,e.url])].map(row=>row.map(cell).join(',')).join('\r\n');
}

// Rank only the reports in this provider's selected capture. One report can
// name several components. Deduplicate repeated component IDs within it.
export function incidentComponents(provider) {
  const counts = new Map();
  for (const event of provider.events.filter(e => e.kind === 'incident')) {
    for (const id of new Set(event.components.map(c => c.id))) {
      const component = event.components.find(c => c.id === id);
      counts.set(id, {component, count: (counts.get(id)?.count || 0) + 1});
    }
  }
  return [...counts.values()].sort((a,b) => b.count-a.count || a.component.name.localeCompare(b.component.name));
}

// Ten adjacent UTC weeks, leaving out the partial day of collection.
// Use the ledger's own date and kind rules so a click always finds the same rows.
export function incidentWeeks(snapshot) {
  const all = events(snapshot);
  const end = Date.parse(snapshot.captured_at.slice(0,10) + 'T00:00:00Z');
  const offset = days => new Date(end + days * 86400000).toISOString().slice(0,10);
  return Array.from({length:10}, (_,i) => {
    const start = (i - 10) * 7;
    const filters = {from:offset(start), until:offset(start+6), kind:'incident'};
    const matches = filterEvents(all,filters);
    const counts = snapshot.providers.map(p => matches.filter(e => e.provider===p.id).length);
    return {filters,counts,total:matches.length};
  });
}
