# Tehlike: site hazard for Türkiye

Status: PRELIMINARY, not for design. Grid of 0.1 degrees: 8,731 points plus 1 extra. All parts of the run are complete.

The page is `index.html` with `lib/`. It reads `data/hazard-meta.json` and `data/hazard.bin.gz`, a packed copy of `data/hazard.json` with the same numbers. After new data, run `python3 tehlike/repro/pack.py tehlike/data/hazard.json tehlike/data` from the repository root.
The text on method and checks comes from the data file.
Open at a point with `?lat=39.75&lon=39.49`. `&im=0.2` sets the period (0 is PGA) and `&rp=475` the return period. A link outside the grid shows İstanbul and says so.

## Data
- `data/hazard.json`: the full data, offered for download. First record holds periods `T`, levels `L` (g), `step`, outline and method text. Every other record is `[lon, lat, curves]`, with 100 x log10 of the mean annual rate at each level. A fourth value of 1 marks an extra point that is not on the regular grid, so do not draw it as a map cell.
- `data/validation_pga_72_cities.csv`: comparison with the published curves.
- `data/nearby_points_check.txt`: the same comparison at grid points around the cities that differ most.

## How it was computed
- Inputs: ESHM20 v12e main region, https://gitlab.seismo.ethz.ch/efehr/eshm20 at commit fbd334de68f85d72669f73fc5a314a113db67317. CC BY 4.0. Cite Danciu and others (2021), https://doi.org/10.12686/ESHM20-OQ-INPUT. Checksums are in `repro/input-sha256.txt`.
- Engine: OpenQuake 3.25.1 on Python 3.11. Packages are in `repro/python-packages.txt`.
- Site condition: Vs30 800 m/s, with the other site parameters from the ESHM20 site model (v06d).
- Changed from the published configuration (`repro/job_p*.ini`):
  - full enumeration of the logic tree (20,199,375 realizations) in place of 10,000 samples
  - 8 measures (PGA and SA at 0.1, 0.2, 0.3, 0.5, 1, 2 and 3 s) in place of 17
  - mean only, averaged as rates (`use_rates = true`), with no percentiles
  - sites in Türkiye only, split into parts so an interruption costs one part. The 0.2 degree grid was run first (`job_p*`, 4 parts). The other 0.1 degree nodes were run in 24 regional parts (`job_g*`)
- `repro/*.py` are the scripts as run. They contain paths from the machine they ran on.

## Checks

Every regional part recomputed three nodes of the 0.2 degree grid. The largest relative difference in annual probability was 0.003%, for probabilities above 0.0004. New and reused points vary from their neighbours by the same amount, so there is no visible seam.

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
