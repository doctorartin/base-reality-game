"""Run from repo root after a private build: python3 -B tools/replay/abrupt-test.py

Offline Chromium, emulated mobile input, real document lifecycle and game
handlers. The existing bridge supplies the Worker and disposable D1/R2. A
synthetic ZIP error is visible locally but its entire replay part is dropped.
No server, recordings, hosted identities, wall-clock or physical FPS claims.
"""
import base64
import gzip
import json
import runpy
import shutil
import subprocess
from time import monotonic

from playwright.sync_api import sync_playwright

entry = runpy.run_path('tools/replay/entry-test.py')
h = entry['h']

# Pass requests and replies unchanged. Count the actual fetch options, including
# other features sharing the keepalive budget. No request contents or IDs logged.
OBSERVER = """(() => {
  const real = window.fetch, encoder = new TextEncoder()
  const probe = window.closingTest = {life: [], bodies: [], acknowledged: []}
  for (const type of ['pagehide','pageshow','visibilitychange','freeze','resume']) {
    addEventListener(type, e => {
      probe.life.push([type, document.visibilityState, !!e.persisted, e.isTrusted])
    }, true)
  }
  window.fetch = function(input, init) {
    if (init?.body == null) return real.apply(this, arguments)
    const {body, keepalive} = init
    const bytes = typeof body === 'string' ? encoder.encode(body).length : body.byteLength ?? body.size
    const headers = new Headers(init.headers)
    const part = Number(headers.get('X-BR-Part'))
    probe.bodies.push({part, bytes, keepalive: !!keepalive, raw: headers.has('X-BR-Flush')})
    const promise = real.apply(this, arguments)
    if (part) promise.then(async r => {
      if (!r.ok) return
      const reply = await r.clone().json()
      if (reply.ok && reply.part === part) probe.acknowledged.push(part)
    }).catch(() => {})
    return promise
  }
})()"""


def packet(request):
    if not request.headers.get('x-br-part'):
        return {}
    body = request.post_data_buffer
    raw = request.headers.get('x-br-flush')
    assert 0 < len(body) <= (20 if raw else 32) * 1024
    return json.loads(body if raw else gzip.decompress(body))


def contains(request, *event):
    return any(row[2:2 + len(event)] == list(event) for row in packet(request).get('events', []))


class Bridge(entry['Harness']):
    def __init__(self):
        super().__init__()
        self.drop = False
        self.dropped = []
        self.parts = []

    def respond(self, route, fixture=''):
        req = route.request
        if req.url == h.origin + '/api/journey' and req.headers.get('x-br-replay') and not req.headers.get('x-br-part'):
            # Only the disposable browser's proof, in memory until deletion.
            grant = json.loads(req.post_data_buffer)
            if grant.get('op') == 'allow':
                grant['op'] = 'delete'
                self.revoke = dict(url=req.url, method='POST',
                                   headers={k: v for k, v in req.headers.items() if k != 'content-length'},
                                   body=base64.b64encode(json.dumps(grant).encode()).decode())
        if req.headers.get('x-br-part'):
            index = int(req.headers['x-br-part'])
            self.parts.append((index, len(req.post_data_buffer)))
            if self.drop:
                self.dropped.append((index, packet(req)))
                return route.abort('connectionclosed')
        return super().respond(route, fixture)


def background(s):
    # A real document navigation, followed by a back-forward cache restore.
    # Wait for commit only, as pageshow replaces load on restoration.
    pause = h.origin + '/offline-pause'
    s.p.route(pause, lambda r: r.fulfill(content_type='text/html', body='<title>Paused</title>'))
    s.click('#help')
    s.click('#guide .close')
    s.p.goto(pause)
    s.p.go_back(wait_until='commit')
    s.p.wait_for_function("() => closingTest.life.some(([k,,persisted]) => k === 'pageshow' && persisted)", polling=50)
    events = s.e('closingTest.life')
    assert all(row[3] for row in events), events
    for target in [['pagehide', 'visible', True], ['visibilitychange', 'hidden', False],
                   ['visibilitychange', 'visible', False], ['pageshow', 'visible', True]]:
        assert target in [row[:3] for row in events], events
    h.log('PASS browser lifecycle', events)


def verify(w, probe):
    # Compare every decoded, acknowledged field with the authorized owner
    # read after browser closure, including parts that span a pagination edge.
    prefix = probe['acknowledged']
    assert prefix == list(range(1, len(w.payloads) + 1)) and len(prefix) >= 2, prefix
    assert w.dropped and all(n == len(prefix) + 1 for n, _ in w.dropped)
    tail = [row for _, chunk in w.dropped for row in chunk['events']]
    assert any(row[2:4] == ['check', 'chooser.selected'] for row in tail)
    assert any(row[2:4] == ['check', 'file.zip'] for row in tail)
    parts = [(r['part'], r['bytes']) for r in probe['bodies'] if r['part']]
    # Chromium may detach a request from routing during pagehide. A resumed
    # retry must use the same body length, part number and keepalive budget.
    assert parts[-1][0] == len(prefix) + 1 and set(parts) == set(w.parts), (parts, w.parts)
    assert len({n for n, _ in parts}) == len(set(parts))
    h.log('attempted and intercepted replay requests', parts, w.parts)
    for body in probe['bodies']:
        if body['part']:
            assert 0 < body['bytes'] <= (20 if body['raw'] else 32) * 1024, body
        if body['raw']:
            assert body['keepalive'], body
    assert any(r['raw'] for r in probe['bodies'])
    # The sum up to the close command bounds any overlap in that interval.
    keep = [r['bytes'] for r in probe['bodies'] if r['keepalive']]
    total = sum(keep)
    assert 0 < total < 65536, total
    h.log('PASS pre-close fetch bodies', len(probe['bodies']), 'keepalive', len(keep),
          'sizes', keep, 'total bytes', total,
          'replay keepalive flags', [r['keepalive'] for r in probe['bodies'] if r['part']])
    db = w.report()
    assert not db['legacy'] and not db['checks']
    assert all(status == 409 for status, _ in w.failures), w.failures
    assert len(db['sessions']) == 1 and db['sessions'][0]['part'] == len(prefix)
    session, = w.visit('/api/replay?mode=sessions')['sessions']
    assert session['platform'] == 'mobile' and session['part'] == len(prefix)
    chunks = []
    while len(chunks) < len(prefix):
        page = w.visit('/api/replay?mode=chunks&id=' + session['id'] + '&after=' + str(len(chunks)))
        assert page['chunks']
        chunks.extend(page['chunks'])
        if not page['after']:
            break
    assert chunks == [dict(chunk, part=n) for n, chunk in zip(prefix, w.payloads)]
    events = [row for chunk in chunks for row in chunk['events']]
    kinds = [row[2] for row in events]
    assert kinds.index('hidden') < kinds.index('resume') < kinds.index('upload_open')
    assert 'map' in kinds and 'leave' not in kinds
    assert [row[3] for row in events if row[2] == 'check'] == ['chooser.open']
    assert session['end'] == chunks[-1]['end'] == session['summary']['through']
    assert 'failure' not in session['summary']['features']['upload']
    evidence = json.loads(subprocess.check_output(
        ['node', 'tools/replay/report.mjs', '--examples=1'], input=json.dumps([session]), text=True))
    assert evidence['capture']['partial'] == evidence['capture']['open'] == 1, evidence['capture']
    assert evidence['sample'][0]['partial'] and evidence['sample'][0]['ending'] == 'open'
    row = next(r for r in evidence['rows'] if r['key'] == 'upload')
    assert row['attempted'] == row['noOutcome'] == 1, row
    assert row['failed'] == row['success'] == row['cancelledAfterAttempt'] == row['exit'] == 0, row
    assert not any(r['key'] == 'upload' for r in evidence['bottlenecks'])
    h.log('PASS after close', session['release'], 'ACKs', prefix, 'unacknowledged', [n for n, _ in w.dropped],
          'events', len(events), 'capture', evidence['capture'],
          'upload unknown', row['noOutcome'], 'failed', row['failed'])


def inspect_partial(browser, w):
    # The owner report, picker and download must agree with the reader.
    owner = browser.new_context(viewport={'width': 1100, 'height': 850}, service_workers='block')
    owner.route('**/*', lambda route: w.respond(route, 'review'))
    page = owner.new_page()
    try:
        page.goto(h.origin + '/admin#replays')
        page.locator('#rdOpen:enabled').wait_for()
        assert 'No exit recorded' in page.locator('#rdVisit option').first.inner_text()
        assert '1 without a recorded exit' in page.locator('#rdSummary').inner_text()
        session, = w.report()['sessions']
        with page.expect_download() as saved:
            page.locator('#rdSave').click()
        findings = json.loads(saved.value.path().read_text())
        assert session['id'] not in json.dumps(findings)
        assert findings['capture']['partial'] == 1 and not findings['capture']['exit']
        assert next(r for r in findings['rows'] if r['key'] == 'upload')['noOutcome'] == 1
        page.locator('#rdOpen').click()
        slider = page.locator('.rp-seek').first
        slider.wait_for()
        assert int(slider.get_attribute('max')) == session['end']
        assert w.exchange(w.revoke)['status'] == 200
        del w.revoke
        assert not w.visit('/api/replay?mode=sessions')['sessions'] and w.report()['journeys']
        slider.wait_for(state='detached', timeout=65000)
        assert not page.locator('#rdVisit option').count()
        assert not page.locator('#rdSummary').inner_text()
        assert page.locator('#rdSave').is_disabled() and page.locator('#rdOpen').is_disabled()
        h.log('PASS partial owner read and export. Withdrawing removes playback, visit options, report and export.')
    finally:
        owner.close()


def exercise(browser, w):
    s = h.Session(browser, mobile=True, release=True)
    s.p.set_default_timeout(30000)
    s.p.add_init_script(OBSERVER)
    try:
        s.main('/?utm_source=x&utm_campaign=replay_qa')
        s.at('#traceYes').wait_for()
        assert not w.posts
        s.click('#traceYes')
        s.p.wait_for_function("() => document.querySelector('#traceNotice').textContent.includes('Sharing this tab')", polling=50)
        background(s)
        s.click('#buildMode')
        s.at('#creatorMap[open] #uploadBuild').wait_for()
        with s.p.expect_response(lambda r: contains(r.request, 'check', 'chooser.open')) as saved:
            with s.p.expect_file_chooser() as chooser:
                s.click('#uploadBuild')
        reply = saved.value.json()
        assert reply['ok']
        s.p.wait_for_function('n => closingTest.acknowledged.includes(n)', arg=reply['part'], polling=50)
        # This request never reaches the bridge. Close immediately on the
        # network failure, without triggering synthetic lifecycle events.
        w.drop = True
        start = monotonic()
        with s.p.expect_event('requestfailed', predicate=lambda r: contains(r, 'check', 'chooser.selected')):
            chooser.value.set_files({'name': 'synthetic.zip', 'mimeType': 'application/zip', 'buffer': b'PK\x03\x04'})
        probe = s.e('closingTest')
        s.p.close(run_before_unload=False)
        assert s.p.is_closed()
        h.log('Selection through actual close, ms', round(1000 * (monotonic() - start)))
    except Exception:
        if not s.p.is_closed():
            h.log('before error', s.e('closingTest'), 'intercepted', w.parts)
        raise
    finally:
        s.close()
    verify(w, probe)


if __name__ == '__main__':
    h.worker = Bridge()
    try:
        with sync_playwright() as pw:
            h.pw = pw
            browser = pw.chromium.launch(executable_path=shutil.which('chromium'),
                ignore_default_args=['--disable-back-forward-cache'],
                args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader',
                      '--disable-dev-shm-usage', '--disable-gpu-rasterization', '--enable-webgl',
                      '--disable-gpu-shader-disk-cache', '--host-resolver-rules=MAP * ~NOTFOUND'])
            try:
                exercise(browser, h.worker)
                inspect_partial(browser, h.worker)
            finally:
                browser.close()
    finally:
        h.worker.close()
