#!/usr/bin/env python3
"""Build data/site.json: ground stiffness (Vs30), land mask and ESHM20 attenuation regions for the scenario module.

Vs30 is read from the SVEL column of published USGS ShakeMaps, which carry the USGS Vs30 grid of their area. Several
ShakeMaps are combined to cover the region; where they overlap the first in EVENTS wins, and the overlaps are compared.
Regions are the 'region' column of ESHM20's site model (eshm20_site_model_v06d.csv, CC BY 4.0).

    python3 tools/build_site_grid.py --region-csv eshm20_site_model_v06d.csv --basemap ../data/basemap/region.geojson --cache DIR
Needs numpy and shapely.
"""
import argparse, base64, csv, json, os, re, urllib.request
import numpy as np
import shapely
from shapely.geometry import shape

EVENTS = ["us6000jllz", "us7000j56z", "us6000qznb", "us7000pufs", "us7000irp8", "us7000mcxc", "us6000sfyj", "us6000ufap", "us7000gaqu",
          "us7000c7y0", "us60007ewc", "usp000axp7", "usb000r2hc", "usp000j9rr"]
WEST, EAST, SOUTH, NORTH, STEP = 25.0, 46.0, 35.0, 43.0, 0.025
REG_STEP = 0.1
API = "https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&eventid="


def grid_xml(event, cache):
    meta = os.path.join(cache, event + ".meta.json")
    path = os.path.join(cache, event + ".grid.xml")
    if not os.path.exists(path):
        d = json.load(urllib.request.urlopen(API + event, timeout=90))
        c = d["properties"]["products"]["shakemap"][0]["contents"]["download/grid.xml"]
        open(path, "wb").write(urllib.request.urlopen(c["url"], timeout=300).read())
        json.dump({"event": event, "title": d["properties"]["title"], "url": c["url"]}, open(meta, "w"))
    text = open(path, encoding="utf-8", errors="replace").read()
    fields = {m[1]: int(m[0]) - 1 for m in re.findall(r'<grid_field index="(\d+)" name="(\w+)"', text)}
    body = text[text.index("<grid_data>") + 11:text.index("</grid_data>")]
    a = np.array(body.split(), dtype=np.float32).reshape(-1, len(fields))
    return json.load(open(meta)), a[:, fields["LON"]], a[:, fields["LAT"]], a[:, fields["SVEL"]]


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--region-csv", required=True); p.add_argument("--basemap", required=True); p.add_argument("--cache", required=True)
    p.add_argument("--out", default=os.path.join(os.path.dirname(__file__), "..", "data", "site.json"))
    o = p.parse_args(); os.makedirs(o.cache, exist_ok=True)
    nx, ny = round((EAST - WEST) / STEP), round((NORTH - SOUTH) / STEP)
    vs, used = np.full((ny, nx), np.nan), []
    for e in EVENTS:
        meta, lon, lat, v = grid_xml(e, o.cache)
        ulon, ulat = np.unique(lon), np.unique(lat)
        g = v[np.lexsort((lon, lat))].reshape(len(ulat), len(ulon))
        cx, cy = WEST + (np.arange(nx) + .5) * STEP, SOUTH + (np.arange(ny) + .5) * STEP
        ix = np.abs(ulon[None, :] - cx[:, None]).argmin(1); iy = np.abs(ulat[None, :] - cy[:, None]).argmin(1)
        s = g[np.ix_(iy, ix)].astype(float)
        s[(cy < ulat[0]) | (cy > ulat[-1]), :] = np.nan; s[:, (cx < ulon[0]) | (cx > ulon[-1])] = np.nan
        both = ~np.isnan(vs) & ~np.isnan(s)
        d = np.abs(np.log(vs[both] / s[both]))
        new = np.isnan(vs) & ~np.isnan(s)
        print(e, "new cells", new.sum(), "overlap", both.sum(), "median |ln ratio| %.3f, share within 5%%: %.2f" % (np.median(d) if d.size else 0, (d < .05).mean() if d.size else 1))
        if new.any(): vs[new] = s[new]; used.append({**meta, "cells": int(new.sum())})
    land = [shape(f["geometry"]) for f in json.load(open(o.basemap))["features"] if f["properties"]["kind"] == "land"][0]
    X, Y = np.meshgrid(WEST + (np.arange(nx) + .5) * STEP, SOUTH + (np.arange(ny) + .5) * STEP)
    shapely.prepare(land); on = shapely.contains_xy(land, X, Y)
    print("land cells", on.sum(), "land without Vs30", (on & np.isnan(vs)).sum())
    on &= ~np.isnan(vs)
    code = np.where(on, np.clip(np.round(100 * np.log(np.where(on, vs, 150) / 100.0)), 1, 255), 0).astype(np.uint8)
    rows = [(float(r["lon"]), float(r["lat"]), int(r["region"])) for r in csv.DictReader(open(o.region_csv)) if 24 < float(r["lon"]) < 47 and 34 < float(r["lat"]) < 44]
    R = np.array(rows); rx, ry = round((EAST - WEST) / REG_STEP), round((NORTH - SOUTH) / REG_STEP); digits = []
    for j in range(ry):
        la = SOUTH + (j + .5) * REG_STEP; line = ""
        for i in range(rx):
            lo = WEST + (i + .5) * REG_STEP
            d = (R[:, 1] - la) ** 2 + ((R[:, 0] - lo) * np.cos(np.radians(la))) ** 2; k = d.argmin()
            line += str(int(R[k, 2])) if d[k] < 0.04 else "0"
        digits.append(line)
    json.dump({"about": "Vs30 (USGS), land mask and ESHM20 attenuation regions. Rows run south to north, columns west to east.",
               "west": WEST, "south": SOUTH, "step": STEP, "nx": nx, "ny": ny, "vs30": "0 = no value (sea); else 100*exp(k/100) m/s",
               "vs30_base64": base64.b64encode(code.tobytes()).decode(),
               "region_step": REG_STEP, "region_nx": rx, "region_ny": ry, "region_rows": digits,
               "sources": {"vs30": used, "region": "ESHM20 eshm20_site_model_v06d.csv, https://gitlab.seismo.ethz.ch/efehr/eshm20, CC BY 4.0"}}, open(o.out, "w"))
    print(os.path.getsize(o.out))


main()
