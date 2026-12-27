# Status Ledger

A standalone CoolCode browser application that retains official GitHub and DigitalOcean incident and maintenance statements, and compares dated collections. [Open Status Ledger](https://coolcode.ca/statusledger/).

<!-- coolcode:guide -->
Replay Toronto’s two maintenance notices. Step past the first completion, switch between local time and UTC, and open the continuation to see what the engineers said. Try the cancellation next. Open either provider’s latest incident, select a component bar to read the reports behind its count, or compare the two newest captures with one click. Each incident counts once per named component. A saved report link identifies the capture and expires when it leaves the archive. The two provider cards show the different feed windows; their incident counts are not a reliability ranking. Choose two retained captures to find newly observed records, changed text and records no longer present. The first capture establishes a baseline: earlier dates in an incident timeline are provider-supplied history, not earlier CoolCode captures. Download a filtered CSV or the complete selected capture JSON. Daily collection keeps the latest 90 successful captures; disappearance from a feed never implies resolution.
<!-- /coolcode:guide -->

The weekly chart uses incident start dates (creation dates when absent) in the selected capture. It shows ten consecutive seven-day periods through the previous UTC day. Select a bar to replace the filters and read the underlying reports. A zero only means that this feed has no matching record.

## Replay Toronto notices

The digital clock shows the time of selected provider updates. Compare the original [November 13 maintenance](https://status.digitalocean.com/incidents/xbc94j0kdrng) with the [continuation](https://status.digitalocean.com/incidents/rc8fz6zchslb), which explicitly links to it. The first completion post at 19:00:07.805 UTC and the continuation notice at 20:16:43.220 UTC were 1 hour, 16 minutes and 35 seconds apart to the nearest second. These timestamps alone cannot measure downtime. The August example uses the cancellation message despite its completed label. The notice lists [DigitalOcean region codes](https://docs.digitalocean.com/platform/regional-availability/). The July example is an incident about Reserved IP routing.

The examples cite the [retained December 26 capture](https://github.com/jsdyer/statusledger/blob/51a8e9d9fae08d3a0a7546f083447af5cc1a75b4/web/data/20261226T180830Z.json). The separate extract `web/notices.json` pins only the report identifiers, names, types, URLs, update IDs, creation times and status fields for the worked examples. It stays available after the main ledger rotates. The replay references `created_at` in UTC, ordered as listed in `web/replay.mjs`. Its numbered stops are selected posts. The full ledger uses the display time when supplied, then creation time. Each time selector changes how dates are displayed without changing the data or exports. The TOR1 search button checks the currently selected ledger capture, which may differ from the examples.

### Add a worked example

Keep the cited file pinned to its source commit. To reproduce the extract from that file, run the following in the project directory. The extractor is offline.

```sh
python3 scripts/replay.py web/data/20261226T180830Z.json xbc94j0kdrng rc8fz6zchslb tdz57gsr1j90 mw0kv1pvk6hm nfhvp4yhyrfl > /tmp/notices.json
```

For another Toronto report from this edition, append its ID, compare old records byte for byte and copy the reviewed JSON over `web/notices.json`. In `web/replay.mjs`, add a unique story key, heading, button label and chronological steps with each report ID and update ID. Read every message for context. Do not infer completion from a badge or associate reports based on a similar name alone. Test direct links and time zones, then build and publish as below. The daily collector does not edit the extract.

## Sources and interpretation

Public, unauthenticated APIs documented by [GitHub Status](https://www.githubstatus.com/api) and [DigitalOcean Status](https://status.digitalocean.com/api):

- `/api/v2/summary.json`: aggregate status, current components, unresolved incidents and upcoming/in-progress maintenance.
- `/api/v2/incidents.json`: the provider’s recent incident window (GitHub currently returns 50 records).
- `/api/v2/scheduled-maintenances.json`: maintenance window, including completed records when supplied.

The initial DigitalOcean capture used its first-party Statuspage host, `w4cz49tckxhp.statuspage.io`, because the build environment could not access its custom domain. The page ID and publisher are the same; each stored source URL records the actual retrieval location. Scheduled collection uses `status.digitalocean.com`.

No independent probes run. Incident counts are **not uptime measurements or a ranking**. Products, regions, component hierarchies, source windows and reporting practices differ. A quiet feed cannot prove uninterrupted service. `resolved` and `completed` are closed only when explicitly reported; an event absent from a later feed is labelled **not present later**, not resolved.

Each capture includes normalized event text, provider statuses and components; per-endpoint retrieval time, byte count and SHA-256 of the original response. The checksum identifies the original response bytes; it is not the checksum of the normalized download. Unneeded provider delivery and internal metadata are omitted. Provider-supplied narratives are rendered as text, not executable markup. Common provider HTML line breaks, paragraph tags and character entities are converted to readable display text; the original narrative string remains unchanged in retained captures and JSON exports.

### Dates and history

- **Collection time:** after all six API responses were retrieved. They are not an instantaneous measurement; endpoint retrieval times are retained separately.
- **Event date:** incident `started_at`, falling back to `created_at`; maintenance `scheduled_for`, falling back to creation.
- **Provider updated:** source `updated_at`; update timeline uses `display_at`, falling back to update creation.
- **Capture comparisons:** provider + record kind + record ID, with update IDs used to count new/edited/missing narratives. Earlier and later text can be inspected. Component state changes are also shown.
- All displayed times are UTC. The earliest retained capture begins our observation history. Old incident dates do not establish a past snapshot.
- Retention is **90 successful captures**, normally about 90 days. Manual captures count toward the limit. Download a capture if you need it longer. Source feed limits can prevent observation of short-lived reports between captures; this is not a complete provider archive.

## Privacy and operation

No key or registration is required. The browser fetches bundled JSON from this site; filters stay in memory and are not retained. It does not query the providers on each visitor search. Following an official report link visits that provider. CoolCode’s standard visit counter loads on the hosted tool. JSON/CSV exports are created locally and contain public provider statements.

The scheduled GitHub Actions workflow collects once per day at 13:17 UTC. A manual **Run workflow** can refresh immediately. Schedules may be delayed by GitHub; collection freshness is displayed and captures older than two days are flagged. There is no visitor-triggered scanning or personal alert email service.

The collector validates all six responses and both provider records before staging a new capture and index. A failed fetch or invalid response leaves the last good deployment and data unchanged. Tests, offline build and browser smoke run before a successful refresh is committed and published. Captures are committed to this repository; deployment artifacts alone are not the archive.

## Development

Python 3.12+ and Node.js 24; application has no third-party runtime dependencies.

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
```

The default build is offline. To explicitly collect real source data:

```sh
python3 scripts/collect.py
```

CI browser checks use `tests/browser-requirements.txt` and run `python3 tests/browser_smoke.py`. They exercise the app under a repository subpath, filters, report details, export and mobile layout. Keep application code in `web/`, pure transformations in `web/model.mjs`, collection/build code in `scripts/`, and do not commit `dist/`.

<!-- schedule-reliability -->
## Schedule reliability

GitHub Actions schedules refreshes through [pages.yml](.github/workflows/pages.yml). GitHub can disable public schedules after 60 days of inactivity. The weekly [schedule guard](.github/workflows/schedule-guard.yml) asks GitHub to keep the listed workflows and the guard itself enabled. It can restore workflows disabled for inactivity, respects manual disables and never collects data.

The [CoolCode VPS watchdog](https://github.com/jsdyer/jsdyer.github.io/tree/main/services/refresh-watchdog) checks the central registry every five minutes. With GitHub App access, it can request an overdue run through GitHub Actions after a grace period. A dispatch alone does not confirm publication. Compare the [run history](https://github.com/jsdyer/statusledger/actions) with the [published freshness data](https://coolcode.ca/statusledger/data/index.json).
<!-- /schedule-reliability -->
