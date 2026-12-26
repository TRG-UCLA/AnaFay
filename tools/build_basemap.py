#!/usr/bin/env python3
"""Build data/basemap/region.geojson: land, lakes, country borders and cities behind the map and the home page.

Reads four Natural Earth 1:10m files (public domain): land, lakes, boundary lines on land, and populated places.
Only lines Natural Earth marks "International boundary (verify)" are drawn, and lines inside Cyprus are left out.
No country is named. City names are Natural Earth's, corrected to their Turkish spelling below.

Needs shapely. Usage, from the repository root:
    python3 tools/build_basemap.py sources/naturalearth
"""
import json, os, sys
from shapely.geometry import box, mapping, shape
from shapely.ops import unary_union

OUT = 'data/basemap/region.geojson'
FRAME = box(17, 31, 54, 47)             # wider than the region, so the map has ground around it
CITIES = {'Istanbul': 'İstanbul', 'Ankara': '', 'İzmir': '', 'Bursa': '', 'Adana': '', 'Gaziantep': '', 'Konya': '',
          'Antalya': '', 'Trabzon': '', 'Diyarbakır': '', 'Samsun': '', 'Kayseri': '', 'Eskişehir': '', 'Malatya': '',
          'Erzurum': '', 'Kahramanmaraş': '', 'Denizli': '', 'Van': '', 'Sivas': '', 'Erzincan': '', 'Antakya': '',
          'Çanakkale': '', 'Muğla': '', 'Bolu': '', 'Elâzığ': 'Elazığ'}


def load(folder, name):
    with open(os.path.join(folder, f'ne_10m_{name}.geojson'), encoding='utf-8') as f:
        return [(x['properties'], shape(x['geometry'])) for x in json.load(f)['features'] if x['geometry']]


def rounded(g):
    r = lambda c: [round(c[0], 3), round(c[1], 3)] if isinstance(c[0], float) else [r(x) for x in c]
    m = mapping(g)
    return {'type': m['type'], 'coordinates': r(m['coordinates'])}


def feature(kind, g, **more):
    return {'type': 'Feature', 'properties': {'kind': kind, **more}, 'geometry': rounded(g)}


def build(folder):
    clip = lambda gs: unary_union([g.buffer(0).intersection(FRAME) for g in gs if g.intersects(FRAME)])
    out = [feature('land', clip(g for _, g in load(folder, 'land')).simplify(0.008))]
    out.append(feature('lake', clip(g for p, g in load(folder, 'lakes') if g.area > 0.01).simplify(0.008)))
    lines = [g.intersection(FRAME) for p, g in load(folder, 'admin_0_boundary_lines_land')
             if p['FEATURECLA'].startswith('International boundary') and g.intersects(FRAME)
             and 'Cyprus' not in f"{p.get('ADM0_LEFT')} {p.get('ADM0_RIGHT')}"]
    out.append(feature('border', unary_union(lines).simplify(0.008)))
    seen = set()
    for p, g in load(folder, 'populated_places_simple'):
        if p['adm0_a3'] == 'TUR' and p['name'] in CITIES and p['name'] not in seen:
            seen.add(p['name'])
            out.append(feature('city', g, name=CITIES[p['name']] or p['name'], population=p['pop_max']))
    print('Not found among the cities:', sorted(set(CITIES) - seen) or 'none')
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump({'type': 'FeatureCollection', 'features': out}, f, ensure_ascii=False, separators=(',', ':'))
    print(f'{OUT}: {os.path.getsize(OUT):,} bytes')


if __name__ == '__main__':
    build(sys.argv[1]) if len(sys.argv) == 2 else sys.exit(__doc__)
