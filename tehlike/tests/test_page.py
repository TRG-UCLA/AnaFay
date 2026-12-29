#!/usr/bin/env python3
"""Open the hazard page in a browser and check it against values worked out here from the data file.
   python3 tehlike/tests/test_page.py  (from the repository root; needs playwright; set SHOTS to a folder to keep screenshots)"""
import csv, http.server, json, math, os, sys, threading
from playwright.sync_api import sync_playwright
failed = []; SHOTS = os.environ.get("SHOTS")
def check(name, ok, detail=""):
    print(("ok    " if ok else "FAIL  ") + name + (f"  {detail}" if not ok else ""))
    if not ok: failed.append(name)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
def value(levels, h, period):                              # shaking exceeded once in this many years
    want = -math.log10(period)
    for (l0, r0), (l1, r1) in zip(zip(levels, h), zip(levels[1:], h[1:])):
        if r0 / 100 >= want >= r1 / 100: return math.exp(math.log(l0) + (0 if r0 == r1 else (r0 / 100 - want) / ((r0 - r1) / 100)) * math.log(l1 / l0))
def main():
    data = json.load(open("tehlike/data/hazard.json", encoding="utf-8")); head, rows = data[0], data[1:]
    ours = list(csv.DictReader(open("tehlike/data/validation_pga_72_cities.csv", encoding="utf-8")))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Quiet); threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/tehlike/"
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CHROMIUM") or None); ctx = b.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True); page = ctx.new_page(); errors = []
        ctx.route("https://tile.openstreetmap.org/**", lambda r: r.abort())
        page.on("pageerror", lambda e: errors.append(str(e))); page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
        def go(q=""):
            page.goto(url + "?lang=en" + q); page.wait_for_function("window.TEHLIKE"); page.wait_for_timeout(300)
        go(); check("it opens on İstanbul", page.inner_text("#place-title").startswith("İstanbul: "), page.inner_text("#place-title"))
        same = page.evaluate("() => TEHLIKE.points.map(p => [p.lon, p.lat, p.h.map(q => q.map(v => Math.round(v * 100))), ...(p.kind ? [p.kind] : [])])"); key = lambda q: (q[3] if len(q) > 3 else 0, round(q[1], 2), round(q[0], 2))
        check("the packed curves are those of hazard.json", [[*key(q), q[2]] for q in sorted(same, key=key)] == [[*key(q), q[2]] for q in sorted(rows, key=key)] and page.evaluate("TEHLIKE.data.method") == head["method"])
        def off(q, got):                                   # the largest difference from the values worked out here
            pairs = [(g, value(head["L"][k], q[2][k], r)) for r, line in zip([43, 72, 475, 975, 2475], got) for k, g in enumerate(line)]
            return max(abs(g / w - 1) if g and w else 0 if g is None and w is None else 9 for g, w in pairs)
        some = rows[::23]; at = page.evaluate("s => { const m = new Map(TEHLIKE.points.map(p => [p.lon.toFixed(2) + ' ' + p.lat.toFixed(2), p])); return s.map(q => { const p = m.get(q); return [43, 72, 475, 975, 2475].map(r => TEHLIKE.data.T.map((_, k) => TEHLIKE.shakingAt(p, k, r))); }); }", [f"{q[0]:.2f} {q[1]:.2f}" for q in some])
        worst = max(off(q, got) for q, got in zip(some, at))
        for q in rows[::max(1, len(rows) // 12)]:          # and through links
            go(f"&lat={q[1]}&lon={q[0]}&im=0.2&rp=2475"); worst = max(worst, off(q, page.evaluate("[43, 72, 475, 975, 2475].map(r => TEHLIKE.data.T.map((_, k) => TEHLIKE.shakingAt(TEHLIKE.place.point, k, r)))")))
        check("values match a separate calculation", worst < 1e-6, worst)
        check("the link sets the measure and the return period", page.eval_on_selector("#im", "e => e.selectedIndex") == 2 and page.input_value("#rp") == "2475")
        near = page.evaluate("s => s.map(([lat, lon]) => { let b = null; for (const p of TEHLIKE.points) { const d = Math.hypot(p.lat - lat, (p.lon - lon) * Math.cos(lat * Math.PI / 180)); if (!b || d < b.d) b = {d, p}; } return b.d < .01 ? TEHLIKE.shakingAt(b.p, 0, 1 / -Math.log(1 - .0021)) : null; })", [[float(c["node_lat"]), float(c["node_lon"])] for c in ours])
        pairs = [(n, float(c["ours_poe0.0021"])) for n, c in zip(near, ours) if n]; check(f"PGA matches the comparison file at the {len(pairs)} points they share", pairs and all(abs(a / w - 1) < .02 for a, w in pairs), pairs)
        page.fill("#lat", "39,75"); page.fill("#lon", "39,49"); page.click("#where .btn"); check("a decimal comma is accepted", page.evaluate("TEHLIKE.place.lon") == 39.49)
        page.fill("#lat", "10"); page.click("#where .btn"); check("a place outside is refused", page.is_visible("#message") and page.evaluate("TEHLIKE.place.lat") == 39.75)
        page.select_option("#city", "İzmir"); check("a city can be chosen", page.inner_text("#place-title").startswith("İzmir") and not page.is_visible("#message"))
        page.mouse.click(1000, 330); page.wait_for_timeout(200); check("a place can be selected on the map", page.input_value("#city") == "")
        with page.expect_download() as d: page.click("#download")
        lines = [x for x in open(d.value.path(), encoding="utf-8").read().splitlines() if not x.startswith("#")]; check("the download has every level", len(lines) == 1 + sum(map(len, head["L"])))
        box = page.locator("#curve svg").bounding_box(); page.mouse.move(box["x"] + 200, box["y"] + 80); check("the chart shows values under the pointer", page.is_visible("#curve .tip"))
        go("&lat=0&lon=0"); check("a link outside Türkiye says so", page.is_visible("#message"))
        for w in (390, 900, 1440):
            page.set_viewport_size({"width": w, "height": 860}); page.goto(url + "?lang=tr"); page.wait_for_function("window.TEHLIKE"); page.wait_for_timeout(400); over = page.evaluate("document.documentElement.scrollWidth - innerWidth"); check(f"no sideways scroll at {w}", over <= 0, over)
            if SHOTS: page.screenshot(path=f"{SHOTS}/tehlike_{w}.png", full_page=True)
        page.evaluate("['That place is outside the area computed. Choose one inside Türkiye.', 'Enter a latitude and a longitude in degrees.', 'Link copied. It opens this same place.', \"Copy the address from the browser's address bar. It opens this same place.\", 'Exceeded about once in {n} years', '{lat} N, {lon} E', 'The link did not lead to a place inside Türkiye, so İstanbul is shown.'].forEach(s => AnaFay.t(s))")
        miss = page.evaluate("m => [...AnaFay.missing].filter(s => !m.includes(s))", json.load(open("assets/lang/waiting.json", encoding="utf-8"))); check("all in Turkish, except text that waits for review", not miss, miss)
        check("no errors", not errors, errors); b.close()
    sys.exit(1 if failed else 0)
main()
