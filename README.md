# AnaFay

Open tools and data for seismic hazard in Türkiye, built as one website with a module for each part.

| Module | What it is | Status |
|---|---|---|
| **Katalog** | Earthquakes of magnitude 4.5 and larger since 1900 (USGS) | Available |
| **Fay** | Crustal faults with slip rates (ESHM20) | Available |
| **Tehlike** | Ground-shaking hazard for a site (preliminary) | In development |
| **Sarsıntı** | Shaking estimated for a chosen earthquake, with ten ground motion models | Available |
| **Saha**, **Tasarım**, **Risk** | Site conditions, design ground motions, risk | Planned |

For research and education, not for design or emergency decisions.

## How it is built

Plain HTML, CSS and JavaScript, with no build step, server or API key. It follows the structure of
[ShakeReady](https://github.com/TRG-UCLA/ShakeReady). Everything it needs is in this repository, except two things the map
asks for while it is open: earthquakes newer than the catalog file (USGS), and OpenStreetMap tiles if a visitor picks them.

- `index.html`, `map.html`, `modules.html`, `data.html`, `methods.html`, `code.html`, `feedback.html`: the pages
- `tehlike/`: the module for ground-shaking hazard at a site (preliminary); its README gives the method and checks
- `sarsinti/`: the module for scenario shaking, with its own data, scripts and tests; see its README
- `assets/lang/`: the language switch, and the Turkish text in `tr.js`
- `assets/logo/`: the logo for dark and light grounds, in black, and as an icon
- `assets/`: styles, the map's code, the home page artwork, Leaflet and the typeface
- `data/modules.json`: the modules, their names, order and status
- `data/`: the data files, and `provenance.json` with the source and checksum of each
- `tools/`: the scripts that build the data and the shared parts of the pages

## View it on your computer

    python3 -m http.server 8000

then open http://localhost:8000.

## Change it

- **Text of a page:** edit the HTML file, then its Turkish in `assets/lang/tr.js` (see the README beside it). The parts between markers such as `<!-- header -->` are written by a script, so leave those.
- **A module's name, text or status:** edit `data/modules.json`, then run `python3 tools/build_pages.py`.
- **The site's name or menu:** edit the top of `tools/build_pages.py` and run it. The name also stands in page titles and text.
- **The earthquake list:** run the two commands at the top of `tools/build_catalog.py`, then `build_provenance.py`.
  Update the dates in `data.html`, `index.html`, `tools/provenance_sources.json`, `assets/lang/tr.js` and `SNAPSHOT_END` in `assets/map.js`.
- **The faults or the base map:** see the top of `tools/build_faults.py` and `tools/build_basemap.py`, then run `build_hero.py` and `build_provenance.py`.
- **Afterwards:** run `python3 tools/tests/test_site.py`, and `python3 sarsinti/tests/test_page.py` for scenario shaking.

The map's background tiles come from OpenStreetMap as visitors look at them, under its [tile usage policy](https://operations.osmfoundation.org/policies/tiles/).
Keep the credit on the map. The policy gives no guarantee of service, so the plain map in `data/basemap/` takes over when tiles fail.

## Licenses

Code: BSD 3-Clause (`LICENSE`). Data: the terms of each source (`data/LICENSE.md`).

If you use the faults, please cite both:

- Danciu, L., et al. (2021). Main Datasets of the 2020 Update of the European Seismic Hazard Model (ESHM20). https://doi.org/10.12686/ESHM20-MAIN-DATASETS (CC BY 4.0)
- Emre, Ö., Duman, T. Y., Özalp, S., Şaroğlu, F., Olgun, Ş., Elmacı, H., and Çan, T. (2018). Active fault database of Turkey. Bulletin of Earthquake Engineering, 16(8), 3229-3275. https://doi.org/10.1007/s10518-016-0041-2. This is MTA's active fault database, which ESHM20 cites among its sources for Türkiye. MTA's own maps are not in this repository.
