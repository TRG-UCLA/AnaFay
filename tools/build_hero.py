#!/usr/bin/env python3
"""Draw the home page's artwork, assets/hero.svg, from the site's own data: every fault of the fault layer, drawn
thicker and redder the faster it slips, and every earthquake of magnitude 6 or more in the catalog.

Needs shapely. Usage, from the repository root, after rebuilding the faults, the catalog or the base map:
    python3 tools/build_hero.py
"""
import csv, json, math
from shapely.geometry import box, shape

W, E, S, N = 12.0, 46.8, 33.3, 45.3
K = 60                                  # drawing units per degree of latitude
CX = math.cos(math.radians(39)) * K
FRAME = box(W, S, E, N)
xy = lambda c: f'{(c[0] - W) * CX:.1f} {(N - c[1]) * K:.1f}'
BINS = [(1, '#B98A74', 1.3), (5, '#E07A54', 2.0), (10, '#FF6A3D', 3.2), (1e9, '#FF4A1C', 5.0)]   # mean slip rate below, mm/yr


def path(g):
    if g.geom_type.startswith('Multi') or g.geom_type == 'GeometryCollection':
        return ''.join(path(x) for x in g.geoms)
    if g.geom_type == 'Polygon':
        return ''.join('M' + 'L'.join(map(xy, r.coords[:-1])) + 'Z' for r in [g.exterior, *g.interiors])
    return 'M' + 'L'.join(map(xy, g.coords)) if g.geom_type == 'LineString' else ''


def main():
    base = {f['properties']['kind']: shape(f['geometry']) for f in json.load(open('data/basemap/region.geojson')) ['features']
            if f['properties']['kind'] != 'city'}
    faults = json.load(open('data/faults/eshm20_faults.geojson', encoding='utf-8'))['features']
    quakes = [r for r in csv.DictReader(open('data/catalog/usgs_m45.csv', encoding='utf-8')) if float(r['mag']) >= 6]
    w, h = (E - W) * CX, (N - S) * K
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}">',
         f'<path fill="#14505A" stroke="#2C727B" stroke-width="1" d="{path(base["land"].intersection(FRAME).simplify(0.02))}"/>',
         f'<path fill="#0B3A43" d="{path(base["lake"].intersection(FRAME).simplify(0.02))}"/>',
         f'<path fill="none" stroke="#3B828A" stroke-width="1" stroke-dasharray="4 3" d="{path(base["border"].intersection(FRAME).simplify(0.02))}"/>']
    o.append('<g fill="#DFF3F1" fill-opacity=".16" stroke="#DFF3F1" stroke-opacity=".75" stroke-width="1">')
    for r in quakes:
        x, y = xy((float(r['longitude']), float(r['latitude']))).split()
        o.append(f'<circle cx="{x}" cy="{y}" r="{2.2 * 2.1 ** (float(r["mag"]) - 5.5):.1f}"/>')
    o.append('</g><g fill="none" stroke-linecap="round" stroke-linejoin="round">')
    low = 0
    for top, color, width in BINS:
        d = ''.join(path(shape(f['geometry']).simplify(0.01)) for f in faults if low <= f['properties']['slip_rate_mean_mm_yr'] < top)
        o.append(f'<path stroke="{color}" stroke-width="{width}" d="{d}"/>')
        low = top
    o.append('</g></svg>')
    open('assets/hero.svg', 'w').write('\n'.join(o) + '\n')
    print(f'assets/hero.svg: {len(faults)} faults, {len(quakes)} earthquakes')


if __name__ == '__main__':
    main()
