/* SPDX-License-Identifier: BSD-3-Clause
   AnaFay, scenario shaking: the size and place of the rupture, and distances to it.

   Points are [lon, lat]. A rupture is {traces, ztor, zbot, dip}: lines along its top edge, the depths of its top and bottom in km,
   and its dip. A dipping rupture dips to the right of the direction in which the trace is drawn, as ESHM20's faults do. */
"use strict";
const RUPTURE = (() => {
  const RAD = Math.PI / 180, KM = 6371.0088 * RAD;
  /* Wells and Coppersmith (1994), Table 2A: log10 of subsurface rupture length and down-dip width (km) = a + b M */
  const WC94 = {"strike-slip": [-2.57, 0.62, -0.76, 0.27], normal: [-1.88, 0.50, -1.14, 0.35], reverse: [-2.42, 0.58, -1.61, 0.41]};
  const size = (mag, style) => { const [a, b, c, d] = WC94[style]; return {length: 10 ** (a + b * mag), width: 10 ** (c + d * mag)}; };

  const km = (p, q) => Math.hypot((q[0] - p[0]) * KM * Math.cos((p[1] + q[1]) / 2 * RAD), (q[1] - p[1]) * KM);
  const lineLength = c => { let s = 0; for (let i = 1; i < c.length; i++) s += km(c[i - 1], c[i]); return s; };
  const move = (p, east, north) => { const lat = p[1] + north / KM; return [p[0] + east / (KM * Math.cos((p[1] + lat) / 2 * RAD)), lat]; };
  function cut(coords, from, to){                          // the part of a line between two distances along it
    const out = []; let s = 0;
    const at = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    for (let i = 1; i < coords.length; i++) {
      const a = coords[i - 1], b = coords[i], d = km(a, b);
      if (d > 0 && s + d > from && s < to) {
        if (!out.length) out.push(at(a, b, Math.max(0, (from - s) / d)));
        out.push(at(a, b, Math.min(1, (to - s) / d)));
      }
      s += d;
    }
    return out;
  }
  function thin(coords, step){                             // drop points closer together than step, keep the ends
    const out = [coords[0]];
    for (let i = 1; i < coords.length - 1; i++) if (km(out[out.length - 1], coords[i]) >= step) out.push(coords[i]);
    out.push(coords[coords.length - 1]); return out;
  }
  function depths(width, dip, depth, zmin, zmax){          // place a rupture of this width around a depth, inside zmin to zmax
    const h = Math.min(width * Math.sin(dip * RAD), zmax - zmin), top = Math.min(Math.max(depth - h / 2, zmin), zmax - h);
    return {ztor: top, zbot: top + h};
  }

  function shift(coords, dip, z){                          // carry the trace down dip from the surface to depth z
    if (dip >= 90 || z <= 0) return coords;
    const a = coords[0], b = coords[coords.length - 1], e = (b[0] - a[0]) * Math.cos((a[1] + b[1]) / 2 * RAD), n = b[1] - a[1], L = Math.hypot(e, n);
    const d = z / Math.tan(dip * RAD);
    return coords.map(p => move(p, n / L * d, -e / L * d));
  }
  /* On a fault: the trace is where the fault meets the surface side of its upper edge at depth ztopFault */
  function onFault(coords, faultTop, faultBottom, dip, mag, style, position, depth){
    const total = lineLength(coords), w = size(mag, style), length = Math.min(w.length, total);
    const z = depths(w.width, dip, depth, faultTop, faultBottom), start = (total - length) * position;
    const part = thin(cut(coords, start, start + length), 2);
    return {traces: [shift(part, dip, z.ztor - faultTop)], dip, ...z, length, capped: w.length > total * 1.05, wanted: w.length};
  }
  /* Anywhere: a straight rupture centred on a point; the point is above the middle of the rupture */
  function atPoint(center, strike, dip, mag, style, depth, zmax = 25){
    const w = size(mag, style), z = depths(w.width, dip, depth, 0, zmax), s = strike * RAD, h = w.length / 2;
    const back = dip < 90 ? (z.zbot - z.ztor) / Math.tan(dip * RAD) / 2 : 0;      // from the middle of the plane up to its top edge
    const c = move(center, -Math.cos(s) * back, Math.sin(s) * back);
    return {traces: [[move(c, -Math.sin(s) * h, -Math.cos(s) * h), move(c, Math.sin(s) * h, Math.cos(s) * h)]], dip, ...z, length: w.length, capped: false};
  }

  function prepare(r){                                     // quads: top edge a-b and the same edge at the bottom depth
    const segs = [], flat = r.dip >= 90;
    for (const t of r.traces) {
      const low = flat ? t : shift(t, r.dip, r.zbot - r.ztor);
      for (let i = 1; i < t.length; i++) segs.push([t[i - 1], t[i], low[i - 1], low[i]]);
    }
    const t = r.traces[0];
    return {segs, flat, ztor: r.ztor, zbot: r.zbot, a: t[0], b: t[t.length - 1]};
  }
  function toSegment(ax, ay, az, bx, by, bz){              // distance from the origin to a segment
    const dx = bx - ax, dy = by - ay, dz = bz - az, l = dx * dx + dy * dy + dz * dz;
    const t = l ? Math.min(1, Math.max(0, -(ax * dx + ay * dy + az * dz) / l)) : 0;
    return Math.hypot(ax + t * dx, ay + t * dy, az + t * dz);
  }
  /* rjb: to the surface projection; rrup: to the rupture; rx: across strike from the top edge, positive on the hanging wall */
  function distances(p, lon, lat){
    let rjb = Infinity, rrup = Infinity;
    const {ztor, zbot} = p;
    for (const [a, b, c, d] of p.segs) {
      const kx = KM * Math.cos((lat + (a[1] + b[1]) / 2) / 2 * RAD);
      const ax = (a[0] - lon) * kx, ay = (a[1] - lat) * KM, bx = (b[0] - lon) * kx, by = (b[1] - lat) * KM;
      if (p.flat) { rjb = Math.min(rjb, toSegment(ax, ay, 0, bx, by, 0)); continue; }
      const cx = (c[0] - lon) * kx, cy = (c[1] - lat) * KM, dx = (d[0] - lon) * kx, dy = (d[1] - lat) * KM;
      const side = (x1, y1, x2, y2) => x1 * y2 - x2 * y1;  // which side of each edge the site is on
      const s1 = side(ax, ay, bx, by), s2 = side(bx, by, dx, dy), s3 = side(dx, dy, cx, cy), s4 = side(cx, cy, ax, ay);
      if ((s1 >= 0 && s2 >= 0 && s3 >= 0 && s4 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0 && s4 <= 0)) rjb = 0;
      else rjb = Math.min(rjb, toSegment(ax, ay, 0, bx, by, 0), toSegment(bx, by, 0, dx, dy, 0), toSegment(dx, dy, 0, cx, cy, 0), toSegment(cx, cy, 0, ax, ay, 0));
      rrup = Math.min(rrup, toSegment(ax, ay, ztor, bx, by, ztor), toSegment(bx, by, ztor, dx, dy, zbot), toSegment(dx, dy, zbot, cx, cy, zbot), toSegment(cx, cy, zbot, ax, ay, ztor));
      const ux = bx - ax, uy = by - ay, vx = cx - ax, vy = cy - ay, vz = zbot - ztor;     // the plane: a + s u + t v
      const nx = uy * vz, ny = -ux * vz, nz = ux * vy - uy * vx, nn = nx * nx + ny * ny + nz * nz;
      const h = (ax * nx + ay * ny + ztor * nz) / nn, wx = h * nx - ax, wy = h * ny - ay, wz = h * nz - ztor;
      const uu = ux * ux + uy * uy, vv = vx * vx + vy * vy + vz * vz, uv = ux * vx + uy * vy, wu = wx * ux + wy * uy, wv = wx * vx + wy * vy + wz * vz, D = uu * vv - uv * uv;
      const s = (wu * vv - wv * uv) / D, t = (wv * uu - wu * uv) / D;
      if (s >= 0 && s <= 1 && t >= 0 && t <= 1) rrup = Math.min(rrup, Math.abs(h) * Math.sqrt(nn));
    }
    if (p.flat) rrup = Math.hypot(rjb, ztor);
    const kx = KM * Math.cos((lat + p.a[1]) / 2 * RAD), ex = (p.b[0] - p.a[0]) * kx, ey = (p.b[1] - p.a[1]) * KM, L = Math.hypot(ex, ey) || 1;
    const rx = ((lon - p.a[0]) * kx * ey - (lat - p.a[1]) * KM * ex) / L;
    return {rjb, rrup, rx};
  }
  function outline(r){                                     // the surface projection of a dipping rupture, for the map
    if (r.dip >= 90) return null;
    return r.traces.map(t => [...t, ...shift(t, r.dip, r.zbot - r.ztor).slice().reverse()]);
  }
  return {size, onFault, atPoint, prepare, distances, outline, lineLength, km};
})();
if (typeof module !== "undefined") module.exports = RUPTURE;
