# Tehlike: ground-shaking hazard

A place for the site hazard tool. To add it:

1. Replace the content between `<main>` and `</main>` in `index.html`. Keep the markers around the header and footer.
   Give every text a Turkish version: `assets/lang/README.md` explains how.
2. Put scripts in `lib/` and results in `data/`. Use relative paths only.
3. Read `?lat=&lon=` from the address, so the map can open the tool for a chosen point.
4. Record in `tools/provenance_sources.json`: the ESHM20 version, the OpenQuake version, the site condition, any change made
   to the model, and the comparison with the published curves. Then run `python3 tools/build_provenance.py`.
5. Set the module's status to `available` in `data/modules.json`, run `python3 tools/build_pages.py`, and add checks to
   `tools/tests/test_site.py`.

Results should not appear here before they have been compared with the model authors' published curves.
