#!/usr/bin/env python3
"""Write data/provenance.json: where each data file came from, what was done to it, and a checksum of it.

The facts are in tools/provenance_sources.json. A source file's checksum is computed when the file is in sources/
(a folder that is not kept in the repository) and carried over from the last record when it is not.

Usage, from the repository root, after rebuilding any data file:
    python3 tools/build_provenance.py
"""
import csv, hashlib, json, os

OUT = 'data/provenance.json'
sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()


def records(path):
    with open(path, newline='', encoding='utf-8') as f:
        return sum(1 for _ in csv.reader(f)) - 1 if path.endswith('.csv') else len(json.load(f)['features'])


def main():
    d = json.load(open('tools/provenance_sources.json', encoding='utf-8'))
    old = {}
    if os.path.exists(OUT):
        for ds in json.load(open(OUT, encoding='utf-8'))['datasets']:
            old.update({f['name']: f for f in ds['source']['files']})
    for ds in d['datasets']:
        p = ds['file']
        ds['file'] = {'path': p, 'records': records(p), 'bytes': os.path.getsize(p), 'sha256': sha(p)}
        ds['source']['files'] = [{'name': os.path.basename(s), 'bytes': os.path.getsize(s), 'sha256': sha(s)} if os.path.exists(s)
                                 else old[os.path.basename(s)] for s in ds['source']['files']]
    d['about'] = 'Where each data file of AnaFay came from. Written by tools/build_provenance.py; do not edit by hand.'
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print(OUT, {ds['id']: ds['file']['records'] for ds in d['datasets']})


if __name__ == '__main__':
    main()
