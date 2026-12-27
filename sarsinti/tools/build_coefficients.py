#!/usr/bin/env python3
"""Write lib/coefficients.js: published coefficients of the ground motion models, for the measures AnaFay shows.

The numbers are those of the published papers, read from the tables in the OpenQuake engine (3.25.1). Only numbers are taken;
the equations in lib/gmm.js are written from the papers. Run inside a Python environment with openquake.engine installed.
"""
import json, os
from openquake.hazardlib.gsim import get_available_gsims
from openquake.hazardlib.gsim import kotha_2020
from openquake.hazardlib.imt import from_string

G = get_available_gsims()
IMS = ["PGA", "PGV", "SA(0.2)", "SA(0.3)", "SA(1.0)", "SA(3.0)"]


ENERGY = ["IA", "CAV"]                                 # Arias intensity and cumulative absolute velocity
DURATION = ["RSD575", "RSD595"]                        # significant duration, 5 to 75 and 5 to 95 percent of the Arias intensity


def pick(table, keys, ims=IMS):
    out = {}
    for im in ims:
        c = table[from_string(im)]
        out[im] = {k: float(c[k]) for k in keys.split()}
    return out


K = G["KothaEtAl2020ESHM20"]
kotha = pick(K.COEFFS, "e1 b1 b2 b3 c1 c2 c3 tau_l2l d0_inf d1_inf phi_s2s_inf")
for im in IMS:
    if im != "PGV":                                    # no regions are defined for PGV
        c = kotha_2020.C3_REGIONS[from_string(im)]
        kotha[im]["c3_region"] = [kotha[im]["c3"]] + [float(c["region_%d" % i]) for i in range(1, 6)]
    p = kotha_2020.HETERO_PHI0[from_string("PGA" if im == "PGV" else im)] if im != "PGV" else kotha_2020.HETERO_PHI0[from_string("PGV")]
    kotha[im]["phi_a"], kotha[im]["phi_b"] = float(p["a"]), float(p["b"])
AC = G["AkkarCagnan2010"]
no3 = IMS[:-1]
bssa = "e0 e1 e2 e3 e4 e5 e6 Mh c1 c2 c3 h c Vc f4 f5 R1 R2 DfR DfV f1 f2 tau1 tau2"
B = pick(G["BooreEtAl2014"].COEFFS, bssa)
for im, c in pick(G["BooreEtAl2014HighQ"].COEFFS, "Dc3").items():
    B[im]["Dc3_highQ"] = c["Dc3"]
data = {
    "KAAH15": pick(G["KaleEtAl2015Turkey"].COEFFS, "b1 b2 b3 b4 b5 b6 b7 b8 b9 b10 a1 a2 sd1 sd2 sb1 sb2"),
    "ASB14": pick(G["AkkarEtAlRjb2014"].COEFFS, "a1 a2 a3 a4 a5 a6 a7 a8 a9 b1 b2 sigma tau"),
    "AC10": pick(AC.COEFFS_AC10, "a1 a2 a3 a4 a5 a6 a7 a8 a9 sigma tau", no3),
    "BA08_SITE": pick(AC.COEFFS_SOIL_RESPONSE, "blin b1 b2", no3),
    "KWBC20": kotha, "BSSA14": B,
    "CY14": pick(G["ChiouYoungs2014"].COEFFS, "c1 c1a c1b c1c c1d cn cm c3 c5 chm c6 c7 c7b c9 c9a c9b c11b cg1 cg2 cg3 phi1 phi2 phi3 phi4 tau1 tau2 sig1 sig2 sig3"),
    "WLZ25": pick(G["WangEtAl2025"].COEFFS, "c0 c1 c2 c3 c4 c5 c6 c7 c8 c9 c11 c12 b1 b2 b3 b4 b6 vref tau1 tau2 phi1 phi2", ENERGY + DURATION),
    "SA17": pick(G["SandikkayaAkkar2017Rjb"].COEFFS, "a1 a2 a3 a4 a5 a6 a7 a8 a9 phi tau", ENERGY),
    "AS16": pick(G["AfshariStewart2016"].COEFFS, "m1 m2 b0N b0R b0SS b1N b1R b1SS b2 b3 c1 c2 c3 c4 vref tau1 tau2 phi1 phi2", DURATION),
}
here = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(here, "..", "lib", "coefficients.js"), "w") as f:
    f.write("/* Published coefficients of the ground motion models. Written by tools/build_coefficients.py; do not edit by hand. */\n\"use strict\";\nconst GMM_COEFFICIENTS = {\n")
    f.write(",\n".join('"%s": {\n%s}' % (m, ",\n".join('  "%s": %s' % (im, json.dumps(c)) for im, c in t.items())) for m, t in data.items()))
    f.write("\n};\nif (typeof module !== \"undefined\") module.exports = GMM_COEFFICIENTS;\n")
