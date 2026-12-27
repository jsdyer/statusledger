from pathlib import Path
import json
import sys
import unittest

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from replay import extract


class Replay(unittest.TestCase):
    def test_source_keys_match_saved_edition_when_retained(self):
        saved=json.loads((ROOT/'web/notices.json').read_text())
        file=ROOT/'web/data'/(''.join(c for c in saved['captured'] if c not in '-:')+'.json')
        # Rotation of the main archive must not invalidate pinned evidence.
        if file.exists():
            source=json.loads(file.read_text())
            self.assertEqual(saved,extract(source,saved['records']))
            body={u['id']:u['body'] for p in source['providers'] for e in p['events'] for u in e['updates']}
            self.assertIn('xbc94j0kdrng',body['kl4hcq1psjvq'])
            self.assertIn('cancelled',body['18ywzxw2qzlv'])
        self.assertEqual('completed',saved['records']['tdz57gsr1j90']['updates']['18ywzxw2qzlv'][1])

    def test_require_exactly_one_dated_provider_post_per_id(self):
        event=dict(name='Test TOR1',kind='maintenance',id='abc',url='https://status.digitalocean.com/incidents/abc',updates=[])
        source=dict(captured_at='2026-12-05T00:00:00Z',providers=[dict(id='digitalocean',events=[event])])
        self.assertRaises(ValueError,extract,source,['abc'])
        self.assertRaises(ValueError,extract,source,['missing'])
        u=dict(id='x',created_at='2026-12-04T01:00:00Z',status='in_progress')
        event['updates']=[u,u]
        self.assertRaises(ValueError,extract,source,['abc'])
        event['updates']=[u]
        self.assertIn('abc',extract(source,['abc'])['records'])
