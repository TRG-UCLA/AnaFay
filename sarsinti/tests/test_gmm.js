/* node tests/test_gmm.js : every model against the OpenQuake engine */
"use strict";
const GMM = require("../lib/gmm.js"), ref = require("./reference.json");
let bad = 0;
for (const [m, byIm] of Object.entries(ref.results)) {
  let n = 0, worstLn = 0, worstSd = 0;
  for (const [im, vals] of Object.entries(byIm)) vals.forEach(([ln, sd], i) => {
    const c = ref.cases[i], y = GMM.evaluate(m, im, c.mag, c.style, c);
    worstLn = Math.max(worstLn, Math.abs(y.ln - ln)); worstSd = Math.max(worstSd, Math.abs(y.sd - sd)); n++;
  });
  const ok = worstLn < 2e-5 && worstSd < 2e-5; if (!ok) bad++;
  console.log(ok ? "ok  " : "FAIL", m, n, "values; largest difference in ln median", worstLn.toExponential(1), "in sigma", worstSd.toExponential(1));
}
process.exit(bad ? 1 : 0);
