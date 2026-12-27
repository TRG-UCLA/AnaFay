#!/usr/bin/env python3
"""Build data/events.json: rupture and recorded shaking of the two 6 February 2023 mainshocks, from the USGS ShakeMaps.

Each value is the geometric mean of the two horizontal peaks at a station, in g (PGV in cm/s). Values USGS flagged are left out.
Stations farther than 200 km from the rupture are left out.   python3 tools/build_events.py
"""
import json, math, os, urllib.request
API = "https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&eventid="
EVENTS = {"us6000jllz": "Pazarcık, 6 February 2023", "us6000jlqa": "Elbistan, 6 February 2023"}
NAMES = {"pga": "PGA", "pgv": "PGV", "sa(0.3)": "SA(0.3)", "sa(1.0)": "SA(1.0)", "sa(3.0)": "SA(3.0)"}
get = lambda u: json.load(urllib.request.urlopen(u, timeout=120))
out = []
for e, name in EVENTS.items():
    d = get(API + e); sm = d["properties"]["products"]["shakemap"][0]; c = sm["contents"]
    rup, st = get(c["download/rupture.json"]["url"]), get(c["download/stationlist.json"]["url"])
    traces = []
    for ring in [r for poly in rup["features"][0]["geometry"]["coordinates"] for r in poly]:
        top = min(p[2] for p in ring); bottom = max(p[2] for p in ring); t = []
        for p in ring[:-1]:
            if p[2] == top: t.append(p[:2])
        traces.append(t)
    rows = []
    for f in st["features"]:
        p = f["properties"]
        if p["station_type"] != "seismic" or not p.get("vs30") or p.get("distances", {}).get("rjb", 999) > 200: continue
        pre = {}
        for ch in p["channels"]:
            if ch["name"][-1] in "EN123": pre.setdefault(ch["name"][:-1], []).append({a["name"]: a for a in ch["amplitudes"]})
        pair = next((v[:2] for v in pre.values() if len(v) >= 2), None); obs = {}
        for k, n in NAMES.items():
            a = [h.get(k) for h in pair or []]
            if len(a) == 2 and all(x and x["flag"] == "0" and isinstance(x["value"], (int, float)) and x["value"] > 0 for x in a):
                obs[n] = float("%.4g" % (math.sqrt(a[0]["value"] * a[1]["value"]) / (1 if n == "PGV" else 100)))
        lon, lat = f["geometry"]["coordinates"][:2]
        if obs: rows.append({"id": f["id"], "lon": round(lon, 4), "lat": round(lat, 4), "vs30": round(p["vs30"]), "obs": obs})
    out.append({"id": e, "name": name, "mag": round(d["properties"]["mag"], 1), "style": "strike-slip", "depth": 10, "epicenter": d["geometry"]["coordinates"][:2],
                "rupture": {"traces": traces, "ztor": top, "zbot": bottom, "dip": 90}, "stations": rows,
                "source": {"url": "https://earthquake.usgs.gov/earthquakes/eventpage/" + e + "/shakemap", "updated": sm["updateTime"], "reference": rup["metadata"].get("reference", "").split("Event ID")[0].strip()}})
    print(e, len(rows), [len(t) for t in traces])
json.dump({"about": "Recorded shaking from the USGS ShakeMap station lists. Records are from AFAD's (TK), Kandilli Observatory's (KO) and other networks.", "events": out},
          open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "events.json"), "w"), ensure_ascii=False, separators=(",", ":"))
