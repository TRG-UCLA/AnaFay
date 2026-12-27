#!/usr/bin/env python3
"""Open the module in a browser inside a copy of the site and check it.   python3 sarsinti/tests/test_page.py  (from the repository root)
Needs playwright; set SHOTS to a folder to keep screenshots."""
import csv, http.server, io, json, math, os, sys, threading
from playwright.sync_api import sync_playwright
failed = []; SHOTS = os.environ.get("SHOTS")
def check(name, ok, detail=""):
    print(("ok    " if ok else "FAIL  ") + name + (f"  {detail}" if not ok else ""))
    if not ok: failed.append(name)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
def main():
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Quiet); threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/sarsinti/"
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CHROMIUM") or None); ctx = b.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True); page = ctx.new_page(); errors = []
        ctx.route("https://tile.openstreetmap.org/**", lambda r: r.abort())
        page.on("pageerror", lambda e: errors.append(str(e))); page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
        def shot(n, full=False):
            if SHOTS: page.wait_for_timeout(500); page.screenshot(path=f"{SHOTS}/{n}.png", full_page=full)
        def go(h="", lang="en"):
            page.goto("about:blank"); page.goto(url + "?lang=" + lang + h); page.wait_for_function("window.SARSINTI && SARSINTI.result"); page.wait_for_timeout(250)
        go(); shot("fault")
        # real clicks on the map: every layer above the faults must let them through
        go("#mode=fault&fault=TRCF03E"); box = page.locator("#map").bounding_box(); got = set(); aimed = []
        for y in range(60, 420, 18):
            for x in range(80, 1000, 60):
                page.mouse.move(box["x"] + x, box["y"] + y); want = page.evaluate("SARSINTI.pointed")
                if len(aimed) < 12 and want and want not in aimed:
                    page.mouse.click(box["x"] + x, box["y"] + y); aimed.append(want); got.add(page.evaluate("SARSINTI.state.fault"))
        check("clicking a fault line selects the fault named under the pointer", len(aimed) == 12 and got == set(aimed), (aimed, got)); shot("clicked")
        page.select_option("#city", "Konya"); near = page.evaluate("SARSINTI.state.fault"); check("choosing a city takes its nearest fault", page.input_value("#fault") == near and near not in aimed and page.locator("#fault option").count() >= 10); shot("city")
        other = page.locator("#fault option").nth(3).get_attribute("value"); page.select_option("#fault", other); check("a fault can be chosen from the list", page.evaluate("SARSINTI.state.fault") == other and other in page.inner_text("#rupture-text") and "200 km" not in page.inner_text("#place"))
        go()
        s = page.evaluate("(() => { const r = SARSINTI.result; return {n: r.cells.length, far: Math.max(...r.cells.map(c => c.rjb)), len: r.rupture.length}; })()")
        check("a scenario on a fault is computed", s["n"] > 10000 and s["far"] <= 200 and abs(s["len"] - 10 ** (-2.57 + .62 * 7)) < .5, s)
        check("the table has the seven models that give PGA", page.locator("#place tbody tr").count() == 7 and "3 models" in page.inner_text("#place"))
        before = page.inner_text("#place tr[aria-current]"); values = []
        for m in ["KAAH15", "AC10", "ASB14", "BSSA14", "BSSA14HQ", "CY14", "KWBC20"]:
            page.select_option("#model", m); values.append(page.inner_text("#place tr[aria-current]")); check(f"model {m} can be chosen", page.evaluate("SARSINTI.state.model") == m)
        check("models differ, and coming back gives the same numbers", len({v.split("\t", 1)[1] for v in values}) >= 6 and values[-1] == before, values)
        page.select_option("#im", "SA(3.0)"); page.select_option("#model", "AC10")
        check("a model without 3 s moves to a measure it has", page.evaluate("SARSINTI.state.im") == "SA(1.0)" and page.is_visible("#switched"))
        page.select_option("#model", "KWBC20"); page.select_option("#im", "PGA")
        page.select_option("#model", "ASB14")
        for im, n in (("IA", 2), ("CAV", 2), ("RSD575", 2), ("RSD595", 2)):
            page.select_option("#im", im); check(f"{im}: a Turkish model is used, {n} models are listed", page.evaluate("SARSINTI.state.model") == "WLZ25" and page.locator("#place tbody tr").count() == n and page.locator("#model optgroup").first.locator("option").count() == n)
            check(f"{im}: the change of model is explained once", page.is_visible("#switched") == (im == "IA") and page.is_visible("#im-text")); check(f"{im}: what is unconfirmed is said beside the results", page.is_visible("#place .warn") and ("unit of CAV" in page.inner_text("#place .warn")) == (im == "CAV")); shot(im)
        page.select_option("#model", "SA17"); check("a model without durations moves to a measure it has", page.evaluate("SARSINTI.state.im") == "IA" and page.is_visible("#place .warn"))
        page.select_option("#im", "PGA"); check("back to PGA, back to the model used before", page.evaluate("SARSINTI.state.model") == "ASB14"); page.select_option("#model", "KWBC20")
        t = page.evaluate("() => SARSINTI.result.cells.slice(0, 4000).map(c => SARSINTI.shaking('KWBC20', c, 800, c.region).ln).reduce((a, b) => a + b, 0)")
        with page.expect_download() as d: page.click("#download")
        text = open(d.value.path(), encoding="utf-8").read(); rows = list(csv.DictReader(io.StringIO("\n".join(x for x in text.splitlines() if not x.startswith("#")))))
        check("the download has every cell, low < median < high", len(rows) == s["n"] and all(float(r["low"]) < float(r["median"]) < float(r["high"]) for r in rows))
        page.fill("#depth", "99"); check("a depth out of range is refused", page.is_visible("#input-error")); page.fill("#depth", "9"); check("and accepted again", not page.is_visible("#input-error"))
        page.check("[name=mode][value=event]"); page.wait_for_timeout(400); shot("event")
        check("records are drawn", page.locator("#chart circle").count() > 100, page.locator("#chart circle").count())
        ev = json.load(open("sarsinti/data/events.json", encoding="utf-8"))["events"][0]
        r = page.evaluate("""s => { const p = SARSINTI.result.prepared; return s.map(x => { const d = RUPTURE.distances(p, x.lon, x.lat); return Math.log(x.obs.PGA) - SARSINTI.shaking('KWBC20', d, x.vs30, 0).ln; }); }""", [x for x in ev["stations"] if "PGA" in x["obs"]])
        check("average misfit to the Pazarcik records is small", abs(sum(r) / len(r)) < .3, sum(r) / len(r))
        check("a warning shows beyond the model's magnitudes", page.is_visible("#model-warn"))
        old = page.inner_text("#place-title"); q = page.locator("#map").bounding_box()
        for i in range(400):
            page.mouse.click(q["x"] + 330 + i % 20 * 20, q["y"] + 60 + i // 20 * 15)
            if page.evaluate("!!(SARSINTI.state.place && SARSINTI.state.place.station)"): break
        check("clicking a circle selects the station", page.evaluate("!!SARSINTI.state.place.station") and page.inner_text("#place-title") != old)
        page.select_option("#im", "CAV"); check("no records are claimed for CAV", page.locator("#chart circle").count() == 0 and "Recorded" not in page.inner_text("#legend") and "do not include" in page.inner_text("#mode-help")); shot("event_cav")
        go("#mode=fault&im=RSD595"); check("a link with only a measure gets a model for it", page.evaluate("SARSINTI.state.model") == "WLZ25" and page.evaluate("SARSINTI.state.im") == "RSD595")
        go("#mode=point&lat=38.4&lon=27.2&mag=6.6&style=normal&strike=280&dip=55&depth=8&model=CY14&im=SA(1.0)&level=1&ground=270"); shot("point")
        st = page.evaluate("SARSINTI.state"); check("a link brings the scenario back", (st["mode"], st["mag"], st["dip"], st["model"], st["im"], st["level"], st["ground"]) == ("point", 6.6, 55, "CY14", "SA(1.0)", 1, "270"), st)
        page.mouse.click(700, 350); page.wait_for_timeout(200); check("selecting the map moves the earthquake", page.evaluate("SARSINTI.state.lon") != 27.2)
        go("#mode=nonsense&mag=99&lat=abc&model=<b>&place=1,2"); check("a broken link is ignored", page.evaluate("SARSINTI.state.mag") == 7)
        c = page.locator("#chart svg").bounding_box(); page.mouse.move(c["x"] + 200, c["y"] + 80); check("the chart shows values under the pointer", page.is_visible("#tip")); shot("hover")
        go(lang="tr"); page.select_option("#im", "PGV"); page.check("[name=mode][value=event]"); page.check("[name=mode][value=point]"); miss = page.evaluate("[...AnaFay.missing]")
        waiting = json.load(open("assets/lang/waiting.json", encoding="utf-8")); check("all in Turkish, except text that waits for review", not set(miss) - set(waiting), set(miss) - set(waiting))
        if SHOTS: json.dump(miss, open(f"{SHOTS}/missing.json", "w"), ensure_ascii=False, indent=1)
        for w in (390, 900):
            page.set_viewport_size({"width": w, "height": 844}); go("#mode=event"); over = page.evaluate("document.documentElement.scrollWidth - innerWidth"); check(f"no sideways scroll at {w}", over <= 0, over); shot(f"w{w}", True)
        check("no errors", not errors, errors); b.close()
    sys.exit(1 if failed else 0)
main()
