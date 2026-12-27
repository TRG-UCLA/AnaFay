# Sarsıntı: scenario shaking

The page estimates the shaking of an earthquake the visitor describes: on a fault of the 2020 European model
(ESHM20), anywhere else, or one of two recorded earthquakes of 6 February 2023. The visitor chooses a measure
of shaking and one of the ground motion models that give it, ten in all. Everything is computed in the browser.

Results are scenario estimates. They are not predictions, and not design values.

## Method

1. Size of the rupture: Wells and Coppersmith (1994), from magnitude and style. On a fault it follows the fault's trace
   and cannot be longer than the fault. Elsewhere it is a straight rectangle.
2. Distances from each land cell (0.025°) to the rupture: `lib/rupture.js`.
3. Ground stiffness (Vs30) of the cell, from USGS ShakeMap grids. It is inferred from slope and regional maps, not measured.
4. Median and total standard deviation from the chosen model: `lib/gmm.js`, coefficients in `lib/coefficients.js`.
   "Low" and "high" are the median minus and plus one standard deviation (16th and 84th percentiles).
5. Results stop 200 km from the rupture.

| Name in the code | Model | DOI |
|---|---|---|
| KWBC20 (first choice) | Kotha et al. (2020), as adapted for ESHM20 by Weatherill et al. (2020), central branch | 10.1007/s10518-020-00869-1, 10.1007/s10518-020-00899-9 |
| KAAH15 | Kale et al. (2015), Türkiye version | 10.1785/0120140134 |
| AC10 | Akkar and Çağnan (2010) | 10.1785/0120090367 |
| ASB14 | Akkar, Sandıkkaya and Bommer (2014), Joyner-Boore distance | 10.1007/s10518-013-9461-4 |
| BSSA14, BSSA14HQ | Boore et al. (2014), global; and with the China and Türkiye distance decay | 10.1193/070113EQS184M |
| CY14 | Chiou and Youngs (2014) | 10.1193/072813EQS219M |
| WLZ25 (first choice for the measures below) | Wang et al. (2025), Türkiye, mainshocks | 10.1016/j.soildyn.2025.109440 |
| SA17 | Sandıkkaya and Akkar (2017), Joyner-Boore distance | 10.1007/s10518-016-0066-6 |
| AS16 | Afshari and Stewart (2016), average basin depth | 10.1193/063015EQS106M |

The first seven rows give peak and spectral values. The last three give other measures: Arias intensity in m/s (WLZ25, SA17),
cumulative absolute velocity in m/s (WLZ25, SA17), and significant duration, 5 to 75 and 5 to 95 percent, in seconds
(WLZ25, AS16). SA17's authors also give durations; their coefficients are not in OpenQuake and are not included.

ESHM20 gives this model fifteen branches for its uncertainty. The page uses the central one, so its spread leaves out
the uncertainty between branches. The table beside the chart shows how far the models differ.

## Data

| File | Made by | From |
|---|---|---|
| `data/site.json` | `tools/build_site_grid.py` | Vs30: USGS ShakeMap grids. Attenuation regions: ESHM20 site model (CC BY 4.0). |
| `data/events.json` | `tools/build_events.py` | USGS ShakeMap: rupture outlines and station records. The records come from the networks of AFAD (TK) and Kandilli Observatory (KO). |
| `lib/coefficients.js` | `tools/build_coefficients.py` | Coefficients published in the papers above, read from the tables in OpenQuake 3.25.1. No OpenQuake code is included. |

Faults and the base map are the site's own files in `../data/`.

## Tests

    node tests/test_gmm.js        # all models against OpenQuake: 17,640 values, largest difference 5e-8 in ln units
    node tests/test_rupture.js    # distances against OpenQuake's fault surfaces
    python3 tests/test_page.py    # the page in a browser (needs Playwright)

`tests/make_reference.py` and `tests/make_distances.py` rebuild the reference values with OpenQuake.

Distance to the rupture is within 0.32 km or 1 percent of OpenQuake's. For a bent fault, the signed distance across the
fault (Rx) is defined differently and can differ by tens of kilometers. Only CY14 uses it, for places above a dipping fault.

Two points on Wang et al. (2025) in OpenQuake. Version 3.25.1 gives it a wrong standard deviation at most magnitudes, so
the reference values use a later, corrected file (see `tests/make_reference.py`). OpenQuake states CAV in g s, but this model's
values are in m/s: in g s they would exceed what its own Arias intensity and duration allow.

## Limits

- WLZ25: the range of magnitudes and distances its authors state could not be read, so the page gives no warning for it.
- Kotha et al. used earthquakes up to Mw 7.4. The page warns when a magnitude is outside a model's range.
- Rupture direction, deep basins, hills, landslides and liquefaction are not included.
- The models combine the two horizontal directions in different ways. The difference, a few percent, is not corrected.
- Only shallow crustal earthquakes. The page does not suit the Hellenic and Cyprus subduction zones.

BSD 3-Clause, as the rest of AnaFay. The BSSA14 code is adapted from
[SR-HazardMaker](https://github.com/TRG-UCLA/SR-HazardMaker), Copyright (c) 2026, E. Taciroglu, BSD 3-Clause.
