# AnaFay

Open tools and data for seismic hazard in Türkiye, built as one website with a module for each part.

| Module | What it is | Status |
|---|---|---|
| **Katalog** | Earthquakes of magnitude 4.5 and larger since 1900 (USGS) | Available |
| **Fay** | Crustal faults with slip rates (ESHM20) | Available |
| **Tehlike** | Ground-shaking hazard for a site | In development |
| **Saha**, **Tasarım**, **Sarsıntı**, **Risk** | Site conditions, design ground motions, scenarios, risk | Planned |

For research and education, not for design or emergency decisions.

## How it is built

Plain HTML, CSS and JavaScript, with no build step, server or API key. It follows the structure of
[ShakeReady](https://github.com/TRG-UCLA/ShakeReady). Everything it needs is in this repository, except two things the map
asks for while it is open: earthquakes newer than the catalog file (USGS), and OpenStreetMap tiles if a visitor picks them.

- `index.html`, `map.html`, `modules.html`, `data.html`, `methods.html`, `code.html`, `feedback.html`: the pages
- `tehlike/`: the module for ground-shaking hazard; its README says how to add the tool
- `assets/logo/`: the logo for dark and light grounds, in black, and as an icon
- `assets/`: styles, the map's code, the home page artwork, Leaflet and the typeface
- `data/modules.json`: the modules, their names, order and status
- `data/`: the data files, and `provenance.json` with the source and checksum of each
- `tools/`: the scripts that build the data and the shared parts of the pages

## View it on your computer

    python3 -m http.server 8000

then open http://localhost:8000.

## Change it

- **Text of a page:** edit the HTML file. The parts between markers such as `<!-- header -->` are written by a script, so leave those.
- **A module's name, text or status:** edit `data/modules.json`, then run `python3 tools/build_pages.py`.
- **The site's name or menu:** edit the top of `tools/build_pages.py` and run it. The name also stands in page titles and text.
- **The earthquake list:** run the two commands at the top of `tools/build_catalog.py`, then `build_provenance.py`.
  Update the dates in `data.html`, `index.html`, `tools/provenance_sources.json` and `SNAPSHOT_END` in `assets/map.js`.
- **The faults or the base map:** see the top of `tools/build_faults.py` and `tools/build_basemap.py`, then run `build_hero.py` and `build_provenance.py`.
- **Afterwards:** run `python3 tools/tests/test_site.py`.

## Licenses

Code: BSD 3-Clause (`LICENSE`). Data: the terms of each source (`data/LICENSE.md`).
