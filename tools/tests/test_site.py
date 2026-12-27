#!/usr/bin/env python3
"""Check the site in a browser: every page loads clean, the map's counts match counts made here from the data files,
distances match a separate calculation, and the page works on a phone. Needs playwright; set CHROMIUM to use a
browser of your own, and SHOTS to a folder to keep screenshots. From the repository root:
    python3 tools/tests/test_site.py
"""
import base64, csv, http.server, json, math, os, re, subprocess, sys, threading
from playwright.sync_api import sync_playwright

PAGES = ['index.html', 'map.html', 'modules.html', 'data.html', 'methods.html', 'code.html', 'feedback.html', 'about.html', 'tehlike/index.html', 'sarsinti/index.html']
SHOTS = os.environ.get('SHOTS')
failed = []


def check(name, ok, detail=''):
    print(('ok    ' if ok else 'FAIL  ') + name + (f'  {detail}' if not ok else ''))
    if not ok:
        failed.append(name)


def km(a, b):
    p = math.radians
    v = [(math.cos(p(y)) * math.cos(p(x)), math.cos(p(y)) * math.sin(p(x)), math.sin(p(y))) for y, x in (a, b)]
    return 6371.0088 * math.acos(min(1, sum(i * j for i, j in zip(*v))))          # by vectors, not the page's haversine


def trace_km(site, line):                                                        # by walking the trace in 400 steps a segment
    return min(km(site, (a[1] + (b[1] - a[1]) * t / 400, a[0] + (b[0] - a[0]) * t / 400)) for a, b in zip(line, line[1:]) for t in range(401))


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def scenarios(page):                                                             # every way to describe an earthquake; ends as it starts
    page.wait_for_function('window.SARSINTI && SARSINTI.result')
    for x in ('event', 'point', 'fault'):
        page.check(f'[name=mode][value={x}]'); page.wait_for_timeout(200)
    for x in ('PGV', 'PGA'):
        page.select_option('#im', x)


def main():
    quakes = list(csv.DictReader(open('data/catalog/usgs_m45.csv', encoding='utf-8')))
    faults = json.load(open('data/faults/eshm20_faults.geojson', encoding='utf-8'))['features']
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    root = f'http://127.0.0.1:{server.server_port}/'
    check('shared parts of the pages are up to date', subprocess.run([sys.executable, 'tools/build_pages.py', '--check'], capture_output=True).returncode == 0)
    home = open('index.html', encoding='utf-8').read()
    for i, n in [('n-faults', len(faults)), ('n-quakes', len(quakes)), ('n-seven', sum(float(q['mag']) >= 7 for q in quakes))]:
        check(f'home page figure {i}', f'id="{i}">{n:,}<' in home)
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
        ctx = b.new_context(viewport={'width': 1280, 'height': 860}, accept_downloads=True)
        fresh = 'time,latitude,longitude,depth,mag,magType,nst,gap,dmin,rms,net,id,updated,place,type\n2026-12-27T01:02:03.000Z,39.0,35.0,10,6.1,mww,,,,,us,test1,,"Test, place",earthquake\n'
        ctx.route('https://earthquake.usgs.gov/**', lambda r: r.fulfill(body=fresh, headers={'access-control-allow-origin': '*'}))
        tile = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==')
        ctx.route('https://tile.openstreetmap.org/**', lambda r: r.fulfill(body=tile, content_type='image/png'))      # stands in for OpenStreetMap
        page = ctx.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status >= 400 else None)
        for width in (1280, 390):
            page.set_viewport_size({'width': width, 'height': 860})
            for name in PAGES:
                page.goto(root + name); page.wait_for_timeout(700)
                over = page.evaluate('document.documentElement.scrollWidth - innerWidth')
                check(f'{name} at {width}: no error, no sideways scroll', not errors and over <= 0, f'{errors} {over}')
                errors.clear()
                for href in page.eval_on_selector_all('a[href]', 'e => e.map(a => a.href)') if width == 1280 else []:
                    if href.startswith(root) and not os.path.exists((href[len(root):].split('#')[0].split('?')[0] or 'index.html')):
                        check(f'{name}: link {href}', False)
                if SHOTS:
                    page.screenshot(path=f'{SHOTS}/{name.replace("/", "_")}_{width}.png', full_page=width == 390 or name != 'map.html')
        page.set_viewport_size({'width': 1280, 'height': 860})

        page.goto(root + 'map.html'); page.wait_for_function('document.getElementById("q-live").textContent.startsWith("Up to date")')
        count = lambda i: int(page.inner_text(f'#{i} strong').replace(',', ''))
        check('a new USGS earthquake is added', page.evaluate('quakes.length') == len(quakes) + 1)
        base = lambda f: sum(f(q) for q in quakes)
        check('magnitude 5 and larger', count('q-count') == base(lambda q: float(q['mag']) >= 5) + 1)
        page.fill('#q-mag-min', '6'); page.fill('#q-year-min', '1950'); page.fill('#q-year-max', '1999'); page.fill('#q-depth-max', '30')
        want = [q for q in quakes if float(q['mag']) >= 6 and 1950 <= int(q['time'][:4]) <= 1999 and q['depth'] and float(q['depth']) <= 30]
        check('magnitude, year and depth together', count('q-count') == len(want), f'{count("q-count")} {len(want)}')
        with page.expect_download() as d:
            page.click('#q-download')
        got = list(csv.DictReader(open(d.value.path(), encoding='utf-8')))
        check('downloaded earthquakes are the ones shown', [g['usgs_id'] for g in got] == [q['id'] for q in want] and [g['place'] for g in got] == [q['place'] for q in want])
        page.fill('#q-year-max', '1900'); check('a reversed range is reported', page.is_visible('#q-error'))
        page.click('#q-reset'); check('reset', count('q-count') == base(lambda q: float(q['mag']) >= 5) + 1 and not page.is_visible('#q-error'))
        page.click('#tab-faults')
        check('all faults', count('f-count') == len(faults))
        page.uncheck('[value=normal]'); page.fill('#f-slip-min', '2'); page.fill('#f-len-min', '40')
        want = [f for f in faults if f['properties']['style'] != 'normal' and f['properties']['slip_rate_mean_mm_yr'] >= 2 and f['properties']['length_km'] >= 40]
        check('style, slip rate and length together', count('f-count') == len(want))
        with page.expect_download() as d:
            page.click('#f-download')
        check('downloaded faults are the ones shown', len(json.load(open(d.value.path(), encoding='utf-8'))['features']) == len(want))
        for site in [(41.0082, 28.9784), (37.58, 36.93), (39.93, 32.86), (38.42, 27.14)]:
            page.goto(root + f'map.html?lat={site[0]}&lon={site[1]}'); page.wait_for_selector('#s-out:not([hidden])')
            got = page.evaluate('(() => { const n = nearSite(site, 50); return [n.faults.map(f => [f.p.id, f.km]), n.quakes.filter(q => q.q.id !== "test1").map(q => [q.q.id, q.km])]; })()')
            f = {x['properties']['id']: trace_km(site, x['geometry']['coordinates']) for x in faults}
            f = {k: v for k, v in f.items() if v <= 50}
            q = {x['id']: km(site, (float(x['latitude']), float(x['longitude']))) for x in quakes}
            q = {k: v for k, v in q.items() if v <= 50}
            for kind, a, w in (('faults', dict(got[0]), f), ('earthquakes', dict(got[1]), q)):
                worst = max((abs(a.get(k, 1e9) - w[k]) for k in w), default=0)
                check(f'{kind} within 50 km of {site}: {len(w)}', a.keys() == w.keys() and worst < 0.1, f'{len(a)} against {len(w)}, off by {worst}')
        if SHOTS:
            page.wait_for_timeout(600); page.screenshot(path=f'{SHOTS}/near.png')
        page.fill('#s-lat', '12'); page.click('#site-form .btn'); check('a point outside the region is refused', page.is_visible('#s-error'))
        page.goto(root + 'map.html#faults'); page.wait_for_function('typeof faultsShown !== "undefined" && faultsShown.length > 0'); page.wait_for_timeout(500)
        check('#faults opens on the faults', page.is_visible('#part-faults') and not page.is_visible('#part-quakes'))
        x, y = page.evaluate('(() => { const c = faults.find(f => f.properties.id === "TRCF000").geometry.coordinates; const m = c[c.length >> 1]; const p = map.latLngToContainerPoint([m[1], m[0]]); const r = map.getContainer().getBoundingClientRect(); return [p.x + r.x, p.y + r.y]; })()')
        page.mouse.click(x, y); page.wait_for_timeout(400)
        check('selecting a fault on the map opens it', page.is_visible('.pop') and 'Slip rate' in page.inner_text('.pop'))
        if SHOTS:
            page.screenshot(path=f'{SHOTS}/faults.png')
        same = lambda s: ' '.join(s.split())
        waiting = json.load(open('assets/lang/waiting.json', encoding='utf-8'))
        for name in PAGES:                                                       # both languages: nothing left in English, and English comes back unchanged
            page.goto(root + name + '?lang=en'); page.wait_for_timeout(600)
            if name.startswith('sarsinti'):
                scenarios(page)
            english = same(page.inner_text('body'))
            page.click('[data-lang=tr]')
            if name == 'map.html':
                page.evaluate('quakes.forEach(q => place(q.place)); faults.forEach(f => faultPopup(f.properties)); quakePopup(quakes[0])')
            if name.startswith('sarsinti'):                                      # every text its script can write
                page.wait_for_function('window.SARSINTI && SARSINTI.result')
                page.evaluate('s => s.forEach(x => AnaFay.t(x))', re.findall(r'"([A-Z{][^"]*[a-z}][^"]*)"', ''.join(re.findall(r'\bt\((.*)', open('sarsinti/lib/app.js', encoding='utf-8').read()))))
                scenarios(page)
            left = page.evaluate('[...AnaFay.missing]')
            left = [s for s in left if s not in ('place', *waiting)]
            check(f'{name}: all in Turkish, except text that waits for review', page.evaluate('document.documentElement.lang') == 'tr' and not left, left)
            wide = []
            for width in (1280, 390):
                page.set_viewport_size({'width': width, 'height': 860}); page.wait_for_timeout(150)
                wide.append(page.evaluate('document.documentElement.scrollWidth - innerWidth'))
                if SHOTS:
                    page.screenshot(path=f'{SHOTS}/tr_{name.replace("/", "_")}_{width}.png', full_page=width == 390 or name != 'map.html')
            page.set_viewport_size({'width': 1280, 'height': 860}); page.wait_for_timeout(150)
            check(f'{name}: Turkish fits', max(wide) <= 0, wide)
            page.click('[data-lang=en]'); page.wait_for_timeout(100)
            check(f'{name}: back to English unchanged', same(page.inner_text('body')) == english)
        page.click('[data-lang=tr]'); page.goto(root + 'map.html'); page.wait_for_timeout(600)
        check('the choice of language is remembered', page.inner_text('#part-quakes h1') == 'Depremler')
        page.click('#tab-site'); page.fill('#s-lat', '39,5'); page.fill('#s-lon', '35,25'); page.click('#site-form .btn')
        check('a decimal comma is accepted', page.evaluate('site') == [39.5, 35.25] and page.inner_text('#tab-site-n') == '39,50; 35,25')
        page.click('[data-lang=en]')
        ctx.unroute('https://earthquake.usgs.gov/**'); ctx.route('https://earthquake.usgs.gov/**', lambda r: r.abort())
        page.goto(root + 'map.html'); page.wait_for_function('document.getElementById("q-live").textContent.includes("could not be reached")')
        check('the map works when USGS cannot be reached', page.evaluate('quakes.length') == len(quakes))
        page.goto(root + 'map.html'); page.wait_for_timeout(800)
        check('OpenStreetMap is the background, with its credit', page.evaluate('map.hasLayer(osm) && !map.hasLayer(plain)') and '© OpenStreetMap contributors' in page.inner_text('.leaflet-control-attribution'))
        ctx.unroute('https://tile.openstreetmap.org/**'); ctx.route('https://tile.openstreetmap.org/**', lambda r: r.abort())
        page.goto(root + 'map.html'); page.wait_for_timeout(1500)
        check('the plain map appears when OpenStreetMap cannot be reached', page.evaluate('map.hasLayer(plain) && !map.hasLayer(osm)') and 'Natural Earth' in page.inner_text('.leaflet-control-attribution') and 'OpenStreetMap' not in page.inner_text('.leaflet-control-attribution'))
        check('no page error in all of this', not [e for e in errors if 'usgs' not in e], errors)
        b.close()
    print(f'\n{len(failed)} failed' if failed else '\nAll passed')
    sys.exit(bool(failed))


if __name__ == '__main__':
    main()
