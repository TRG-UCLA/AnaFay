#!/usr/bin/env python3
"""Build data/catalog/usgs_m45.csv, the earthquake list of the Katalog module.

Reads the CSV that the USGS catalog service (FDSN event service) returns and keeps the columns the
site uses. Values are copied as USGS gives them: no magnitude is converted and no event is removed
other than those outside the region.

Usage, from the repository root:
    python3 tools/build_catalog.py --download 2026-12-26 sources/usgs.csv   # fetch up to a date
    python3 tools/build_catalog.py sources/usgs.csv                         # build
"""
import csv, sys, urllib.parse, urllib.request
from region import LON_MIN, LON_MAX, LAT_MIN, LAT_MAX

SERVICE = 'https://earthquake.usgs.gov/fdsnws/event/1/query'
MIN_MAGNITUDE = 4.5
KEEP = ['time', 'latitude', 'longitude', 'depth', 'mag', 'magType', 'id', 'place']
OUT = 'data/catalog/usgs_m45.csv'


def query_url(end):
    return SERVICE + '?' + urllib.parse.urlencode(dict(
        format='csv', eventtype='earthquake', starttime='1900-01-01', endtime=end, minmagnitude=MIN_MAGNITUDE,
        minlatitude=LAT_MIN, maxlatitude=LAT_MAX, minlongitude=LON_MIN, maxlongitude=LON_MAX, orderby='time-asc'))


def build(src):
    with open(src, newline='', encoding='utf-8') as f:
        rows = list(csv.DictReader(f))
    if len({r['id'] for r in rows}) != len(rows):
        sys.exit('The file holds the same event twice.')
    if len(rows) >= 20000:
        sys.exit('The service returns at most 20,000 events, so this file may be cut short.')
    for r in rows:
        if r['type'] != 'earthquake' or not (LAT_MIN <= float(r['latitude']) <= LAT_MAX and LON_MIN <= float(r['longitude']) <= LON_MAX):
            sys.exit(f"{r['id']} is not an earthquake in the region.")
    with open(OUT, 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, KEEP, extrasaction='ignore', lineterminator='\n')
        w.writeheader()
        w.writerows(rows)
    print(f'{OUT}: {len(rows)} earthquakes, {rows[0]["time"][:10]} to {rows[-1]["time"][:10]}')


if __name__ == '__main__':
    if len(sys.argv) == 4 and sys.argv[1] == '--download':
        print(query_url(sys.argv[2]))
        urllib.request.urlretrieve(query_url(sys.argv[2]), sys.argv[3])
    elif len(sys.argv) == 2:
        build(sys.argv[1])
    else:
        sys.exit(__doc__)
