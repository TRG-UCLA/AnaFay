#!/usr/bin/env python3
"""Reference distances from OpenQuake's fault surfaces. Writes tests/distances.json."""
import json, os
import numpy as np
from openquake.hazardlib.geo import Point, Line, Mesh, PlanarSurface, SimpleFaultSurface
rng = np.random.default_rng(3); out = []
def add(kind, surf, rup, lat0, lon0):
    lon, lat = lon0 + rng.uniform(-2, 2, 40), lat0 + rng.uniform(-1.6, 1.6, 40); lon[:12] = lon0 + rng.uniform(-.3, .3, 12); lat[:12] = lat0 + rng.uniform(-.3, .3, 12)
    m = Mesh(lon, lat)
    rx = surf.get_rx_distance(m)
    out.append(dict(kind=kind, rupture=rup, sites=[[round(float(v), 6) for v in r] for r in zip(lon, lat, surf.get_joyner_boore_distance(m), surf.get_min_distance(m), rx)]))
for strike, dip, L, zt, zb in [(70, 90, 80, 0, 15), (120, 60, 40, 2, 14), (300, 45, 30, 0, 12), (10, 35, 60, 5, 20), (200, 80, 150, 1, 18)]:
    c = Point(37., 38.5, zt); s = np.radians(strike); W = (zb - zt) / np.sin(np.radians(dip)); hz = W * np.cos(np.radians(dip))
    tl = c.point_at(L / 2, 0, (strike + 180) % 360); tr = c.point_at(L / 2, 0, strike)
    bl, br = tl.point_at(hz, zb - zt, (strike + 90) % 360), tr.point_at(hz, zb - zt, (strike + 90) % 360)
    add("planar", PlanarSurface(strike, dip, tl, tr, br, bl), dict(traces=[[[tl.longitude, tl.latitude], [tr.longitude, tr.latitude]]], ztor=zt, zbot=zb, dip=dip), 38.5, 37.)
for tr, zt, zb, dip in [([[36.2, 38.0], [36.6, 38.2], [37.2, 38.3]], 0, 16, 90), ([[27.0, 38.2], [27.3, 38.25], [27.6, 38.2]], 1, 13, 55)]:
    s = SimpleFaultSurface.from_fault_data(Line([Point(*p) for p in tr]), zt, zb, dip, 1.0)
    # OpenQuake's fault line is at the surface; the top edge of the rupture lies down dip of it
    e = [[float(a), float(b)] for a, b in zip(s.mesh.lons[0], s.mesh.lats[0])]
    add("simple fault", s, dict(traces=[e], ztor=zt, zbot=zb, dip=dip), tr[1][1], tr[1][0])
json.dump(out, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "distances.json"), "w"))
