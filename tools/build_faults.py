#!/usr/bin/env python3
"""Build data/faults/eshm20_faults.geojson, the fault layer of the Fay module.

Reads the fault-source shapefile of the 2020 European Seismic Hazard Model (eshm20_fs_model_v09e, from
https://gitlab.seismo.ethz.ch/efehr/eshm20, CC BY 4.0), keeps the faults that enter the region, and
keeps and renames the attributes the site shows. Geometry and values are not altered.

Needs pyshp (pip install pyshp). Usage, from the repository root:
    python3 tools/build_faults.py sources/eshm20_fs_model_v09e.shp
"""
import json, sys
import shapefile
from region import LON_MIN, LON_MAX, LAT_MIN, LAT_MAX

OUT = 'data/faults/eshm20_faults.geojson'
STYLES = {'NN': 'normal', 'RR': 'reverse', 'RL': 'right-lateral', 'LL': 'left-lateral'}
FIELDS = {                              # name here: name in the shapefile
    'strike_min': 'STRIKEMIN', 'strike_max': 'STRIKEMAX', 'dip_min': 'DIPMIN', 'dip_max': 'DIPMAX',
    'rake_min': 'RAKEMIN', 'rake_max': 'RAKEMAX', 'depth_top_km': 'MINDEPTH', 'depth_bottom_km': 'MAXDEPTH',
    'length_km': 'TOTALLENGT', 'slip_rate_min_mm_yr': 'SRMIN', 'slip_rate_max_mm_yr': 'SRMAX',
    'slip_rate_mean_mm_yr': 'SRAMEAN',
}


def enters_region(points):
    return any(LON_MIN <= x <= LON_MAX and LAT_MIN <= y <= LAT_MAX for x, y in points)


def build(src):
    features = []
    for s in shapefile.Reader(src).iterShapeRecords():
        if not enters_region(s.shape.points):
            continue
        if len(s.shape.parts) != 1:
            sys.exit(f"{s.record['IDFS']} has more than one part.")
        p = {'id': s.record['IDFS'], 'style': STYLES[s.record['FAULTTYPE']], 'source_dataset': s.record['IDDS'],
             'source_id': s.record['IDSOURCE']}
        p.update({k: round(s.record[v], 4) for k, v in FIELDS.items()})
        features.append({'type': 'Feature', 'properties': p, 'geometry': {
            'type': 'LineString', 'coordinates': [[round(x, 5), round(y, 5)] for x, y in s.shape.points]}})
    features.sort(key=lambda f: f['properties']['id'])
    if len({f['properties']['id'] for f in features}) != len(features):
        sys.exit('Two faults share an id.')
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write('{"type":"FeatureCollection","features":[\n')
        f.write(',\n'.join(json.dumps(x, ensure_ascii=False, separators=(',', ':')) for x in features))
        f.write('\n]}\n')
    print(f'{OUT}: {len(features)} faults')


if __name__ == '__main__':
    build(sys.argv[1]) if len(sys.argv) == 2 else sys.exit(__doc__)
