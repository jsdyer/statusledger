"""Retain just the cited update keys and timestamps for each worked example."""
import json
from pathlib import Path
from datetime import datetime

def extract(snapshot, ids):
    provider, = [p for p in snapshot['providers'] if p['id']=='digitalocean']
    result={'captured':snapshot['captured_at'],'records':{}}
    for key in ids:
        event, = [r for r in provider['events'] if r['id']==key]
        if event['url']!='https://status.digitalocean.com/incidents/'+key:
            raise ValueError('Review report link')
        if 'TOR1' not in event['name']:
            raise ValueError('Review Toronto scope')
        result['records'][key]={k:event[k] for k in ['name','url','kind']}
        updates=result['records'][key]['updates']={}
        for u in event['updates']:
            if u['id'] in updates or not u['created_at'].endswith('Z'):
                raise ValueError('Duplicate or undated update')
            datetime.fromisoformat(u['created_at'].replace('Z','+00:00'))
            updates[u['id']]=[u['created_at'],u['status']]
        if not updates:
            raise ValueError('Missing updates')
    return result

if __name__=='__main__':
    import sys
    source,*keys=sys.argv[1:]
    if not keys:raise SystemExit('Pass the capture and at least one report ID')
    print(json.dumps(extract(json.loads(Path(source).read_text()),keys),indent=2))
