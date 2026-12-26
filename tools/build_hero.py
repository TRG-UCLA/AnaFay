#!/usr/bin/env python3
"""Draw the home page's background, assets/hero.svg, from the site's own data: every fault of the fault layer, drawn
wider and brighter the faster it slips, over the land. It is an illustration, not a hazard map.

Needs shapely. Usage, from the repository root, after rebuilding the faults or the base map:
    python3 tools/build_hero.py
"""
import json, math
from shapely.geometry import shape

W, H = 2400, 1200                       # drawing size
LON, LAT, WIDE = 32.6, 39.35, 25        # centre of the view, and its width in degrees of longitude
K = W / WIDE
C = math.cos(math.radians(39))
SEA, LAND, FAULT = '#0B3A43', '#114B55', '#FF6A3D'


def path(points):
    return 'M' + 'L'.join(f'{(x - LON) * K + W / 2:.1f} {H / 2 - (y - LAT) * K / C:.1f}' for x, y in points)


def main():
    land = next(shape(f['geometry']) for f in json.load(open('data/basemap/region.geojson'))['features'] if f['properties']['kind'] == 'land').simplify(0.02)
    faults = json.load(open('data/faults/eshm20_faults.geojson', encoding='utf-8'))['features']
    rate = lambda f: f['properties']['slip_rate_mean_mm_yr']
    rings = [r.coords for p in getattr(land, 'geoms', [land]) for r in [p.exterior, *p.interiors]]
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}">', f'<rect width="{W}" height="{H}" fill="{SEA}"/>',
         f'<path fill="{LAND}" d="{"".join(path(r) + "Z" for r in rings)}"/>', '<g fill="none" stroke-linecap="round" stroke-linejoin="round">']
    for f in sorted(faults, key=rate):
        r, d = rate(f), path(f['geometry']['coordinates'])
        width = 1.6 + 2.3 * math.sqrt(r)
        if r >= 5:                      # a soft glow around the fastest faults
            o.append(f'<path stroke="{FAULT}" stroke-opacity=".16" stroke-width="{width * 4.5:.1f}" d="{d}"/>')
        o.append(f'<path stroke="{"#A9826F" if r < 1 else "#DB7450" if r < 5 else FAULT}" stroke-width="{width:.1f}" d="{d}"/>')
    o.append('</g></svg>')
    open('assets/hero.svg', 'w').write('\n'.join(o) + '\n')
    print(f'assets/hero.svg: {len(faults)} faults')


if __name__ == '__main__':
    main()
