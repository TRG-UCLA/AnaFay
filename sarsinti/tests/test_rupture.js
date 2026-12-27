/* node tests/test_rupture.js : distances against OpenQuake's fault surfaces, and the size and placing of ruptures */
"use strict";
const R = require("../lib/rupture.js"), ref = require("./distances.json");
let bad = 0; const check = (ok, text) => { if (!ok) bad++; console.log(ok ? "ok  " : "FAIL", text); };
for (const c of ref) {
  const p = R.prepare(c.rupture), w = [0, 0, 0];
  for (const [lon, lat, rjb, rrup, rx] of c.sites) { const d = R.distances(p, lon, lat);
    w[0] = Math.max(w[0], Math.abs(d.rjb - rjb) - 0.01 * rjb); w[1] = Math.max(w[1], Math.abs(d.rrup - rrup) - 0.01 * rrup); w[2] = Math.max(w[2], Math.abs(d.rx - rx) - 0.01 * Math.abs(rx)); }
  check(w[0] < 0.6 && w[1] < 0.6, `${c.kind}, dip ${c.rupture.dip}: beyond 1 percent, Rjb is off by at most ${w[0].toFixed(2)} km, Rrup ${w[1].toFixed(2)} km (Rx ${w[2].toFixed(2)})`);
}
const s = R.size(7, "strike-slip"); check(Math.abs(s.length - 10 ** 1.77) < 1e-9 && Math.abs(s.width - 10 ** 1.13) < 1e-9, "Wells and Coppersmith sizes");
const line = [[30, 40], [31, 40], [32, 40.2]], f = R.onFault(line, 0, 15, 90, 6.5, "strike-slip", 0.5, 8);
check(Math.abs(R.lineLength(f.traces[0]) - f.length) < 0.2 && !f.capped, "a rupture on a fault has the length asked for");
const g = R.onFault(line, 0, 15, 90, 8.3, "strike-slip", 0.5, 8); check(g.capped && Math.abs(g.length - R.lineLength(line)) < 1e-6 && g.ztor === 0, "a rupture cannot be longer than its fault");
const q = R.atPoint([35, 39], 90, 50, 6.8, "normal", 10), d = R.distances(R.prepare(q), 35, 39);
check(d.rjb === 0 && d.rx > 0, "the chosen point is above a dipping rupture, on its hanging wall");
check(R.outline(q)[0].every(p => p[1] <= q.traces[0][0][1] + 0.01), "a rupture striking east dips south");
process.exit(bad ? 1 : 0);
