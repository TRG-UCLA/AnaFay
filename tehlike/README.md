# Tehlike: site hazard for Türkiye

Status: PRELIMINARY, not for design. 0.1 degree grid (8,731 points) plus 8,810 points at 0.05 degrees along major faults and around 15 large cities.

The page is `index.html` with `lib/`. It reads `data/hazard-meta.json` and `data/hazard.bin.gz`, a packed copy of `data/hazard.json` with the same numbers. After new data, run `python3 tehlike/repro/pack.py tehlike/data/hazard.json tehlike/data` from the repository root.
The text on method and checks comes from the data file.
Open at a point with `?lat=39.75&lon=39.49`. `&im=0.2` sets the period (0 is PGA) and `&rp=475` the return period. A link outside the grid shows İstanbul and says so.

## Data
- `data/hazard.json`: the full data, offered for download. First record holds periods `T`, levels `L` (g), `step`, outline and method text. Every other record is `[lon, lat, curves]`, with 100 x log10 of the mean annual rate at each level. A fourth value of 1 marks an extra point that is not on the regular grid, so do not draw it as a map cell. A fourth value of 2 marks a 0.05 degree point: draw it as a cell `fineStep` wide, on top of the 0.1 degree cells.
- `data/validation_pga_72_cities.csv`: comparison with the published curves.
- `data/nearby_points_check.txt`: the same comparison at grid points around the cities that differ most.
- `data/fine_points_check.txt`: the same comparison at cities where a 0.05 degree point is closer.

## How it was computed
- Inputs: ESHM20 v12e main region, https://gitlab.seismo.ethz.ch/efehr/eshm20 at commit fbd334de68f85d72669f73fc5a314a113db67317. CC BY 4.0. Cite Danciu and others (2021), https://doi.org/10.12686/ESHM20-OQ-INPUT. Checksums are in `repro/input-sha256.txt`.
- Engine: OpenQuake 3.25.1 on Python 3.11. Packages are in `repro/python-packages.txt`.
- Site condition: Vs30 800 m/s, with the other site parameters from the ESHM20 site model (v06d).
- Changed from the published configuration (`repro/job_p*.ini`):
  - full enumeration of the logic tree (20,199,375 realizations) in place of 10,000 samples
  - 8 measures (PGA and SA at 0.1, 0.2, 0.3, 0.5, 1, 2 and 3 s) in place of 17
  - mean only, averaged as rates (`use_rates = true`), with no percentiles
  - sites in Türkiye only, split into parts so an interruption costs one part. The 0.2 degree grid was run first (`job_p*`, 4 parts). The other 0.1 degree nodes were run in 24 regional parts (`job_g*`)
- 0.05 degree points (`repro/grid005`, `job_h*`, 32 parts, 8,810 points): added where PGA at 475 years changes by more than about 20% between neighbouring 0.1 degree nodes, with narrow gaps closed, and within about 0.2 degrees of 15 large cities. The ESHM20 site model does not have nodes at this spacing, so each point takes its site parameters from the nearest ESHM20 node. `split005.py` made the selection and `final005.py` joined the results
- `repro/*.py` are the scripts as run. They contain paths from the machine they ran on.

## Checks

Every regional part recomputed three nodes of the 0.2 degree grid. The largest relative difference in annual probability was 0.003%, for probabilities above 0.0004. New and reused points vary from their neighbours by the same amount, so there is no visible seam.

Every 0.05 degree part also recomputed three nodes of the 0.1 degree grid. The largest relative difference was 0.005%, for the same range of probabilities. PGA at 475 years at the 0.05 degree points has a median of 0.99 times the nearest 0.1 degree node; 32% of the points differ from it by more than 10% and 3% by more than 25%. Only 40 of 8,810 points lie more than 10% outside the range of the four surrounding nodes. The largest of these lie in narrow bands along major faults, where a higher value between coarse nodes is expected.

The table below uses the 0.1 degree nodes. At 31 cities a 0.05 degree point is closer. The published curves fit the 0.1 degree node better at 20 of the 31, and almost exactly at Düzce, Kocaeli and Körfez, where the closer 0.05 degree point is 20 to 30% off. The published curves were therefore probably computed at the 0.1 degree nodes. Using the closest point of either kind, 55 of 72 cities are within 10% at 475 years (`data/fine_points_check.txt`).

PGA at the ESHM20 grid node nearest each of 72 Turkish cities, against mean curves read from the published plots (`additional_materials/comparison_plots`).

| Annual probability | Median ratio | Within 5% | Within 10% |
|---|---|---|---|
| 0.02 (about 50 years) | 1.01 | 47 of 72 | 63 of 72 |
| 0.0021 (475 years) | 1.01 | 50 of 72 | 63 of 72 |
| 0.0004 (about 2,500 years) | 1.01 | 49 of 72 | 63 of 72 |

Outside 10% at 475 years, ours divided by published: İzmir 0.83, Istanbul 0.90, Tokat 1.10, Çorum 1.12, Çanakkale 1.13, Siirt 1.15, Tarsus 1.17, Batman 1.19, Diyarbakır 1.23. **The cause is not known.** We also computed all grid nodes within about 0.2 degrees of each of these cities (`data/nearby_points_check.txt`). For seven of the nine, another node matches the published curve within 7% at all three probabilities, so a small difference in location could explain them, but this is not proof. At İzmir and Diyarbakır no nearby node matches.
Spectral accelerations have not been checked against published values.

## Limits
The ESHM20 instrumental catalog ends in 2014, so the 2023 Kahramanmaraş earthquakes are not included. The page uses the nearest point without interpolation. There are no percentiles, disaggregation or soil sites yet.
