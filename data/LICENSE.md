# Terms of the data

The license in the repository's `LICENSE` file covers the code. The data files keep the terms of their sources:

| File | Source | Terms |
|---|---|---|
| `catalog/usgs_m45.csv` | U.S. Geological Survey, ANSS Comprehensive Earthquake Catalog | Public domain. Please credit USGS. |
| `faults/eshm20_faults.geojson` | Danciu et al. (2021), Main Datasets of the 2020 Update of the European Seismic Hazard Model (ESHM20), https://doi.org/10.12686/ESHM20-MAIN-DATASETS | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This is an adapted copy: faults in one region, fewer attributes, new attribute names. For Türkiye, ESHM20 cites MTA's active fault database among its sources: Emre, Ö., Duman, T. Y., Özalp, S., Şaroğlu, F., Olgun, Ş., Elmacı, H., and Çan, T. (2018). Active fault database of Turkey. Bulletin of Earthquake Engineering, 16(8), 3229-3275, https://doi.org/10.1007/s10518-016-0041-2. Please cite both. |
| `basemap/region.geojson` | Natural Earth | Public domain. |
| `../tehlike/data/hazard.json` | Computed from Danciu et al. (2021), ESHM20 input files, https://doi.org/10.12686/ESHM20-OQ-INPUT | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes are listed in `provenance.json`. |
| `../sarsinti/data/site.json` | Vs30: USGS ShakeMap. Regions of distance decay: ESHM20 site model | Vs30: public domain, please credit USGS. Regions: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), an adapted copy. |
| `../sarsinti/data/events.json` | USGS ShakeMap, from records of the networks of AFAD and Kandilli Observatory | Published by USGS. No separate terms were found for the networks' records. |

`provenance.json` records what was done to each file, with checksums. `assets/hero.svg` is drawn from the fault and base map files, so it carries the credit to ESHM20 under CC BY 4.0. Leaflet and the Archivo typeface are under their own licenses, kept beside them in `assets/`.

Do not add data here unless its terms allow it to be republished. MTA's active fault maps may not be republished or altered without MTA's written permission.
