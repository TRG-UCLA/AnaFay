# AnaFay: notes for whoever works on this next

Read this first, then `README.md`.

## Decisions

- **One site, many modules.** AnaFay is the shared name. Module names are Turkish first. The names are working names and are
  kept in `data/modules.json` so they are easy to change.
- **Hazard first, then risk.**
- **Modeled on ShakeReady:** static pages on GitHub Pages, data and code in one public repository, a provenance record, and
  the modules always visible in the second row of the menu.
- **English and Turkish.** Every text has both. How it works, and how a module joins in: `assets/lang/README.md`.
- **Its own look.** Deep sea green with fault orange, so that the two sites are not mistaken for each other. Same typeface, Archivo.
- **This repository is public.** Do not put unpublished research, names of people who have not agreed, or restricted data in it.
- **MTA's fault maps are not used.** MTA asks for written permission. AFAD's terms are not known.

## Choices to know about

They are listed with their reasons on the Methods page (`tools/provenance_sources.json`).

- ESHM20's repository states CC BY 4.0 in its LICENSE, README and data folder, but one metadata line in the README says
  CC BY-SA. The LICENSE file was followed.
- Most faults here come through ESHM20's Türkiye set (TURFSM2020). The authors of the European fault model cite the national
  hazard model update and Emre et al. (2018), the paper on MTA's active fault database, among its sources. ESHM20 publishes
  the result under CC BY 4.0, and it is used on that basis.
- The meaning of ESHM20's several maximum-magnitude columns was not confirmed, so none is shown.

## Open

1. Photos and affiliations on the About page.
2. A merged catalog with one magnitude scale, using Turkish sources if their terms allow.
3. The site hazard tool in `tehlike/`.
