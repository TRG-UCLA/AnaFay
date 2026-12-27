/* SPDX-License-Identifier: BSD-3-Clause
   AnaFay, scenario shaking: ground motion models for shallow crustal earthquakes.

   The equations are written from the papers named in MODELS. The numbers are in coefficients.js.
   The BSSA14 part is adapted from SR-HazardMaker, Copyright (c) 2026, E. Taciroglu, BSD 3-Clause.
   tests/test_gmm.js compares every model with the OpenQuake engine.

   Each model returns {ln, sd}: the natural log of the median and the total standard deviation.
   PGA and spectral acceleration are in g, PGV in cm/s, Arias intensity (IA) and cumulative absolute velocity (CAV) in m/s,
   and significant durations (RSD575 and RSD595, 5 to 75 and 5 to 95 percent of the Arias intensity) in s.
   Input: im, mag, style ("strike-slip", "normal", "reverse"), and x = {rjb, rrup, rx, ztor, dip, depth, vs30, region}. */
"use strict";
const GMM = (() => {
  const T = typeof GMM_COEFFICIENTS !== "undefined" ? GMM_COEFFICIENTS : require("./coefficients.js");
  const LN_CM = Math.log(980.665);
  const {log, exp, sqrt, min, max, cosh, tanh} = Math;
  const clamp = (x, a, b) => min(max(x, a), b);
  const lerp = (x, x0, x1, y0, y1) => x <= x0 ? y0 : x >= x1 ? y1 : y0 + (y1 - y0) * (x - x0) / (x1 - x0);

  /* Akkar, Sandikkaya and Bommer (2014) and Kale et al. (2015) share the nonlinear site term of Sandikkaya et al. (2013). */
  function siteSAB13(b1, b2, vs30, pgaRock){
    const V = 750, VC = 1000, c = 2.5, n = 3.2;
    if (vs30 >= V) return b1 * log(min(vs30, VC) / V);
    const q = (vs30 / V) ** n;
    return b1 * log(vs30 / V) + b2 * log((pgaRock + c * q) / ((pgaRock + c) * q));
  }

  function kale(im, mag, style, x){
    const rock = C => C.b1 + (mag <= 6.75 ? C.b2 : C.b7) * (mag - 6.75) + C.b3 * (8.5 - mag) ** 2
      + (C.b4 + C.b5 * (mag - 6.75)) * log(sqrt(x.rjb ** 2 + C.b6 ** 2))
      + (style === "normal" ? C.b8 : style === "reverse" ? C.b9 : 0) + (x.rjb > 80 ? C.b10 * (x.rjb - 80) : 0);
    const C = T.KAAH15[im], w = lerp(mag, 6, 6.5, C.a1, C.a2);
    return {ln: rock(C) + siteSAB13(C.sb1, C.sb2, x.vs30, exp(rock(T.KAAH15.PGA))), sd: w * sqrt(C.sd1 ** 2 + C.sd2 ** 2)};
  }

  function akkar14(im, mag, style, x){
    const rock = C => C.a1 + (mag <= 6.75 ? C.a2 : C.a7) * (mag - 6.75) + C.a3 * (8.5 - mag) ** 2
      + (C.a4 + C.a5 * (mag - 6.75)) * log(sqrt(x.rjb ** 2 + C.a6 ** 2)) + (style === "normal" ? C.a8 : style === "reverse" ? C.a9 : 0);
    const C = T.ASB14[im];
    return {ln: rock(C) + siteSAB13(C.b1, C.b2, x.vs30, exp(rock(T.ASB14.PGA))), sd: sqrt(C.sigma ** 2 + C.tau ** 2)};
  }

  /* Akkar and Cagnan (2010), with the site term of Boore and Atkinson (2008) */
  function akkarCagnan(im, mag, style, x){
    const rock = C => C.a1 + (mag <= 6.5 ? C.a2 : C.a3) * (mag - 6.5) + C.a4 * (8.5 - mag) ** 2
      + (C.a5 + C.a6 * (mag - 6.5)) * log(sqrt(x.rjb ** 2 + C.a7 ** 2)) + (style === "normal" ? C.a8 : style === "reverse" ? C.a9 : 0);
    const C = T.AC10[im], S = T.BA08_SITE[im], v = x.vs30, pga = exp(rock(T.AC10.PGA) - LN_CM);
    const bnl = v <= 180 ? S.b1 : v <= 300 ? (S.b1 - S.b2) * log(v / 300) / log(180 / 300) + S.b2 : v < 760 ? S.b2 * log(v / 760) / log(300 / 760) : 0;
    let fnl;
    if (pga <= 0.03) fnl = bnl * log(0.06 / 0.1);
    else if (pga > 0.09) fnl = bnl * log(pga / 0.1);
    else {
      const dx = log(0.09 / 0.03), dy = bnl * log(0.09 / 0.06), u = log(pga / 0.03);
      fnl = bnl * log(0.06 / 0.1) + (3 * dy - bnl * dx) / dx ** 2 * u ** 2 - (2 * dy - bnl * dx) / dx ** 3 * u ** 3;
    }
    return {ln: rock(C) - (im === "PGV" ? 0 : LN_CM) + S.blin * log(v / 760) + fnl, sd: sqrt(C.sigma ** 2 + C.tau ** 2)};
  }

  /* Kotha et al. (2020) as adapted for ESHM20 by Weatherill et al. (2020): central branch, Vs30 treated as inferred,
     anelastic attenuation of the site's ESHM20 region, magnitude-dependent standard deviations. */
  const TAU = {PGV: [0.3733, 0.3639, 0.3434, 0.3236], SA: [0.4518, 0.4270, 0.3863, 0.3508]};      // Al Atik (2015), global model
  function kotha(im, mag, style, x){
    const C = T.KWBC20[im], h = x.depth <= 10 ? 4 : x.depth <= 20 ? 8 : 12;
    const r = sqrt(x.rjb ** 2 + h * h), r0 = sqrt(900 + h * h), d = mag - 5.7;
    const c3 = C.c3_region ? C.c3_region[x.region || 0] : C.c3;
    const ln = C.e1 + (d <= 0 ? C.b1 * d + C.b2 * d * d : C.b3 * d) + (C.c1 + C.c2 * (mag - 4.5)) * log(r / r0) + c3 * (r - r0) / 100
      + C.d0_inf + C.d1_inf * log(min(x.vs30, 1100)) - (im === "PGV" ? 0 : LN_CM);
    const t = TAU[im === "PGV" ? "PGV" : "SA"];
    const tau = mag <= 5 ? lerp(mag, 4.5, 5, t[0], t[1]) : mag <= 5.5 ? lerp(mag, 5, 5.5, t[1], t[2]) : lerp(mag, 5.5, 6.5, t[2], t[3]);
    return {ln, sd: sqrt(tau ** 2 + lerp(mag, 5, 6.5, C.phi_a, C.phi_b) ** 2 + C.phi_s2s_inf ** 2)};
  }

  /* Boore, Stewart, Seyhan and Atkinson (2014), without the basin term */
  function boore(highQ){
    return (im, mag, style, x) => {
      const rock = C => {
        const d = mag - C.Mh, r = sqrt(x.rjb ** 2 + C.h ** 2);
        return C[{"strike-slip": "e1", normal: "e2", reverse: "e3"}[style]] + (d <= 0 ? C.e4 * d + C.e5 * d * d : C.e6 * d)
          + (C.c1 + C.c2 * (mag - 4.5)) * log(r) + (C.c3 + (highQ ? C.Dc3_highQ : 0)) * (r - 1);
      };
      const C = T.BSSA14[im], v = x.vs30, pga = exp(rock(T.BSSA14.PGA));
      const f2 = C.f4 * (exp(C.f5 * (min(v, 760) - 360)) - exp(C.f5 * 400));
      let phi = lerp(mag, 4.5, 5.5, C.f1, C.f2);
      phi += x.rjb > C.R2 ? C.DfR : x.rjb > C.R1 ? C.DfR * log(x.rjb / C.R1) / log(C.R2 / C.R1) : 0;
      phi -= v <= 225 ? C.DfV : v < 300 ? C.DfV * log(300 / v) / log(300 / 225) : 0;
      return {ln: rock(C) + C.c * log(min(v, C.Vc) / 760) + f2 * log((pga + 0.1) / 0.1), sd: sqrt(phi ** 2 + lerp(mag, 4.5, 5.5, C.tau1, C.tau2) ** 2)};
    };
  }

  /* Chiou and Youngs (2014), no directivity, average basin depth for the Vs30, Vs30 treated as inferred */
  function chiou(im, mag, style, x){
    const C = T.CY14[im], cm = cosh(2 * max(mag - 4.5, 0)), rv = style === "reverse", nm = style === "normal";
    const meanZ = (rv ? max(2.704 - 1.226 * max(mag - 5.849, 0), 0) : max(2.673 - 1.136 * max(mag - 4.970, 0), 0)) ** 2;
    const cosDip = Math.cos(x.dip * Math.PI / 180);
    let ref = C.c1 + (rv ? C.c1a + C.c1c / cm : nm ? C.c1b + C.c1d / cm : 0) + (C.c7 + C.c7b / cm) * (x.ztor - meanZ) + C.c11b / cm * cosDip ** 2
      + 1.06 * (mag - 6) + (1.06 - C.c3) / C.cn * log(1 + exp(C.cn * (C.cm - mag)))
      - 2.1 * log(x.rrup + C.c5 * cosh(C.c6 * max(mag - C.chm, 0))) + 1.6 * log(sqrt(x.rrup ** 2 + 2500))
      + (C.cg1 + C.cg2 / cosh(max(mag - C.cg3, 0))) * x.rrup;
    if (x.rx >= 0) ref += C.c9 * cosDip * (C.c9a + (1 - C.c9a) * tanh(x.rx / C.c9b)) * (1 - sqrt(x.rjb ** 2 + x.ztor ** 2) / (x.rrup + 1));
    const y = exp(ref), k = C.phi2 * (exp(C.phi3 * (min(x.vs30, 1130) - 360)) - exp(C.phi3 * 770));
    const nl = k * y / (y + C.phi4), tau = lerp(mag, 5, 6.5, C.tau1, C.tau2), sg = lerp(mag, 5, 6.5, C.sig1, C.sig2);
    return {ln: ref + C.phi1 * min(log(x.vs30 / 1130), 0) + k * log((y + C.phi4) / C.phi4),
            sd: sqrt((1 + nl) ** 2 * tau ** 2 + sg ** 2 * (C.sig3 + (1 + nl) ** 2))};
  }

  /* Wang et al. (2025), for a mainshock: Arias intensity in m/s, CAV in m/s, durations in s */
  function wang(im, mag, style, x){
    const C = T.WLZ25[im], near = sqrt(x.rjb ** 2 + C.c6 ** 2);
    const ln = C.c0 + C.c1 * mag + C.c2 * max(mag - C.b1, 0) + C.c3 * max(mag - C.b2, 0) + (C.c4 + C.c5 * mag) * log(near)
      + (style === "normal" ? lerp(mag, C.b3, C.b4, 0, C.c7) : style === "reverse" ? C.c8 : 0) + C.c9 * log(x.ztor + 1)
      + C.c11 * log(min(x.vs30, C.b6) / C.vref) + C.c12 * max(x.rjb - 80, 0);
    return {ln, sd: sqrt(lerp(mag, 6, 6.5, C.tau1, C.tau2) ** 2 + lerp(mag, 5, 6.5, C.phi1, C.phi2) ** 2)};
  }

  /* Sandikkaya and Akkar (2017), Joyner-Boore distance. The published CAV is in cm/s; m/s here. */
  function sandikkaya17(im, mag, style, x){
    const C = T.SA17[im];
    const ln = C.a1 + C.a2 * (mag - 6.75) + C.a3 * (8.5 - mag) ** 2 + (C.a4 + C.a5 * (mag - 6.75)) * log(sqrt(x.rjb ** 2 + C.a6 ** 2))
      + (style === "normal" ? C.a7 : style === "reverse" ? C.a8 : 0) + C.a9 * log(min(x.vs30, 1000) / 750) - (im === "CAV" ? log(100) : 0);
    return {ln, sd: sqrt(C.phi ** 2 + C.tau ** 2)};
  }

  /* Afshari and Stewart (2016), average basin depth for the Vs30: source duration from the corner frequency, plus path, times site */
  function afshari(im, mag, style, x){
    const C = T.AS16[im], k = {"strike-slip": "SS", normal: "N", reverse: "R"}[style], r = x.rrup;
    const drop = exp(C["b1" + k] + C.b2 * (min(mag, C.m2) - 6) + C.b3 * max(mag - C.m2, 0)), moment = 10 ** (1.5 * mag + 16.05);
    const source = mag <= C.m1 ? C["b0" + k] : 1 / (4.9e6 * 3.2 * Math.cbrt(drop / moment));
    const path = C.c1 * min(r, 10) + C.c2 * clamp(r - 10, 0, 40) + C.c3 * max(r - 50, 0);
    return {ln: log(source + path) + C.c4 * log(min(x.vs30, 600) / C.vref),
            sd: sqrt(lerp(mag, 6.5, 7, C.tau1, C.tau2) ** 2 + lerp(mag, 5.5, 5.75, C.phi1, C.phi2) ** 2)};
  }

  const IMS = ["PGA", "PGV", "SA(0.2)", "SA(0.3)", "SA(1.0)", "SA(3.0)", "IA", "CAV", "RSD575", "RSD595"];
  /* mag and rmax: the ranges the authors state; the page warns outside them. mag is null where the range could not be read. */
  const MODELS = {
    KWBC20: {f: kotha, short: "Kotha et al. 2020 (ESHM20)", mag: [3.1, 7.4], rmax: 545, doi: "10.1007/s10518-020-00869-1"},
    KAAH15: {f: kale, short: "Kale et al. 2015 (Türkiye)", mag: [4.0, 8.0], rmax: 200, doi: "10.1785/0120140134"},
    AC10: {f: akkarCagnan, short: "Akkar and Çağnan 2010 (Türkiye)", mag: [5.0, 7.6], rmax: 200, doi: "10.1785/0120090367"},
    ASB14: {f: akkar14, short: "Akkar et al. 2014 (Europe, Middle East)", mag: [4.0, 8.0], rmax: 200, doi: "10.1007/s10518-013-9461-4"},
    BSSA14: {f: boore(false), short: "Boore et al. 2014 (global)", mag: [3.0, 8.5], rmax: 400, doi: "10.1193/070113EQS184M"},
    BSSA14HQ: {f: boore(true), short: "Boore et al. 2014 (China and Türkiye path)", mag: [3.0, 8.5], rmax: 400, doi: "10.1193/070113EQS184M"},
    CY14: {f: chiou, short: "Chiou and Youngs 2014 (global)", mag: [3.5, 8.5], rmax: 300, doi: "10.1193/072813EQS219M"},
    WLZ25: {f: wang, short: "Wang et al. 2025 (Türkiye)", mag: null, rmax: null, doi: "10.1016/j.soildyn.2025.109440"},
    SA17: {f: sandikkaya17, short: "Sandıkkaya and Akkar 2017 (Europe, Middle East)", mag: [4.0, 8.0], rmax: 200, doi: "10.1007/s10518-016-0066-6"},
    AS16: {f: afshari, short: "Afshari and Stewart 2016 (global)", mag: [3.0, 7.9], rmax: null, doi: "10.1193/063015EQS106M"},
  };
  for (const [id, m] of Object.entries(MODELS)) m.ims = IMS.filter(im => (T[{BSSA14HQ: "BSSA14"}[id] || id] || {})[im]);
  const evaluate = (model, im, mag, style, x) => MODELS[model].ims.includes(im) ? MODELS[model].f(im, mag, style, x) : null;
  return {MODELS, IMS, evaluate, clamp};
})();
if (typeof module !== "undefined") module.exports = GMM;
