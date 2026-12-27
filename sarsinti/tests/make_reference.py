#!/usr/bin/env python3
"""Reference values for tests/test_gmm.js, computed with the OpenQuake engine 3.25.1. Writes tests/reference.json.

Wang et al. (2025) is taken from a later state of the engine: 3.25.1 gives a wrong standard deviation for it at most magnitudes.
CAV is stored in m/s. The engine gives Sandikkaya and Akkar (2017) in g s, and Wang et al. (2025) in m/s."""
import importlib.util, itertools, json, math, os, tempfile, urllib.request
import numpy as np
from openquake.hazardlib.contexts import simple_cmaker
from openquake.hazardlib.gsim import get_available_gsims
G = get_available_gsims()
WANG = "https://raw.githubusercontent.com/gem/oq-engine/23f493bea58f6794e896bf8a0214bacc60e577a2/openquake/hazardlib/gsim/wang_2025_turkey.py"
with tempfile.TemporaryDirectory() as d:
    path = os.path.join(d, "wang.py"); urllib.request.urlretrieve(WANG, path)
    spec = importlib.util.spec_from_file_location("wang", path); wang = importlib.util.module_from_spec(spec); spec.loader.exec_module(wang)
G = dict(G, WangEtAl2025=wang.WangEtAl2025)
M = {"KAAH15": "KaleEtAl2015Turkey", "ASB14": "AkkarEtAlRjb2014", "AC10": "AkkarCagnan2010", "KWBC20": "KothaEtAl2020ESHM20",
     "BSSA14": "BooreEtAl2014", "BSSA14HQ": "BooreEtAl2014HighQ", "CY14": "ChiouYoungs2014", "WLZ25": "WangEtAl2025", "SA17": "SandikkayaAkkar2017Rjb", "AS16": "AfshariStewart2016"}
IMS = ["PGA", "PGV", "SA(0.2)", "SA(0.3)", "SA(1.0)", "SA(3.0)"]
OWN = {"WLZ25": ["IA", "CAV", "RSD575", "RSD595"], "SA17": ["IA", "CAV"], "AS16": ["RSD575", "RSD595"], "AC10": IMS[:-1]}
rng = np.random.default_rng(7)
cases = []
for mag, (style, rake) in itertools.product([4.3, 4.8, 5.2, 5.6, 6.0, 6.4, 6.75, 7.2, 7.8, 8.1], [("strike-slip", 0.), ("normal", -90.), ("reverse", 90.)]):
    for _ in range(12):
        rjb = float(rng.choice([0., 1., 5., 15., 40., 79., 95., 130., 199., 280.])); ztor = float(rng.choice([0., 1., 3., 8.]))
        cases.append(dict(mag=mag, style=style, rake=rake, rjb=rjb, ztor=ztor, rrup=round(float(np.hypot(rjb, ztor) + rng.choice([0, 2.])), 4),
                          rx=float(rng.choice([-rjb, rjb, 4.])), dip=float(rng.choice([90., 60., 40.])), depth=float(rng.choice([5., 10., 14., 20., 25.])),
                          vs30=float(rng.choice([160., 200., 260., 300., 420., 600., 755., 800., 1050., 1150., 1400.])), region=int(rng.integers(0, 6))))
n = len(cases); A = {k: np.array([c[k] for c in cases]) for k in cases[0] if k != "style"}
v = A["vs30"]
A["z1pt0"] = np.exp(-7.15 / 4 * np.log((v ** 4 + 570.94 ** 4) / (1360 ** 4 + 570.94 ** 4))); A["vs30measured"] = np.zeros(n, bool)
A["hypo_depth"], A["width"], A["sids"] = A["depth"], np.full(n, 15.), np.arange(n)
res = {}
for m, g in M.items():
    ims = OWN.get(m, IMS)
    out = {i: [None] * n for i in ims}
    for mag in sorted(set(A["mag"])):
        k = np.where(A["mag"] == mag)[0]
        cm = simple_cmaker([G[g]()], ims, mags=["%.2f" % mag]); c = cm.new_ctx(len(k))
        for f in c.dtype.names:
            if f in A: c[f] = A[f][k]
        if m == "AS16": c["z1pt0"] = -999                # this model takes it in meters; -999 is the average for the Vs30
        mean, sig, _, _ = cm.get_mean_stds([c])
        for a, i in enumerate(ims):
            for b, j in enumerate(k): out[i][j] = [round(float(mean[0, a, b]) + (math.log(9.81) if (m, i) == ("SA17", "CAV") else 0), 7), round(float(sig[0, a, b]), 7)]
    res[m] = out
json.dump({"engine": "OpenQuake 3.25.1", "cases": cases, "results": res}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "reference.json"), "w"))
print(n, "cases")
