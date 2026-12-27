/* SPDX-License-Identifier: BSD-3-Clause
   AnaFay, scenario shaking: the page. Text goes through AnaFay.t(), keyed by the English (see assets/lang/README.md). */
"use strict";
(() => {
const $ = id => document.getElementById(id), {t, num} = AnaFay;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const RMAX = 200, HOME = [[35.4, 25.6], [42.4, 45]];
/* for each measure: its name, unit, and the class limits of the map colors */
const MEASURES = {
  PGA: ["Peak ground acceleration (PGA)", "g", [0.02, 0.05, 0.1, 0.2, 0.4, 0.6, 0.8]],
  PGV: ["Peak ground velocity (PGV)", "cm/s", [2, 5, 10, 20, 40, 80, 120]],
  "SA(0.2)": ["Spectral acceleration at 0.2 s", "g", [0.05, 0.1, 0.2, 0.4, 0.8, 1.2, 1.6]],
  "SA(0.3)": ["Spectral acceleration at 0.3 s", "g", [0.05, 0.1, 0.2, 0.4, 0.8, 1.2, 1.6]],
  "SA(1.0)": ["Spectral acceleration at 1 s", "g", [0.02, 0.05, 0.1, 0.2, 0.4, 0.6, 0.8]],
  "SA(3.0)": ["Spectral acceleration at 3 s", "g", [0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.3]],
  IA: ["Arias intensity", "m/s", [0.01, 0.05, 0.1, 0.3, 1, 3, 6]],
  CAV: ["Cumulative absolute velocity (CAV)", "m/s", [0.5, 1, 2, 4, 8, 12, 20]],
  RSD575: ["Significant duration, 5 to 75%", "s", [2, 5, 10, 15, 20, 30, 40]],
  RSD595: ["Significant duration, 5 to 95%", "s", [5, 10, 15, 20, 30, 40, 60]]};
const GROUPS = {"Peak and spectral values": ["PGA", "PGV", "SA(0.2)", "SA(0.3)", "SA(1.0)", "SA(3.0)"], "Energy and duration": ["IA", "CAV", "RSD575", "RSD595"]};
const EXPLAIN = {IA: "Adds up the squared acceleration over the whole record, so strong and long shaking both raise it.",
  CAV: "Adds up the absolute acceleration over the whole record, in m/s. For the unit g·s, divide by 9.81.",
  RSD575: "The time in which 5 to 75% of the Arias intensity arrives. It grows with distance while the shaking weakens, so a long duration does not mean strong shaking.",
  RSD595: "The time in which 5 to 95% of the Arias intensity arrives. It grows with distance while the shaking weakens, so a long duration does not mean strong shaking."};
const isDuration = im => im.startsWith("RSD");
const RAMP = ["#FCE9DD", "#F9CDB4", "#F3A583", "#E87A54", "#D04E2C", "#A12A16", "#5E0E0B"], RAMP_TIME = ["#EFEAF7", "#D9CEEC", "#BBA8DB", "#9A80C6", "#785AAE", "#573B8E", "#38215F"];      // durations in another color: longer is not stronger
const ramp = () => isDuration(S.im) ? RAMP_TIME : RAMP;
const LEVELS = {"-1": "Low: 16th percentile", 0: "Middle: median", 1: "High: 84th percentile"};
const INK = "#14262A", SEA = "#0B3A43";
const sig = x => { const y = +Number(x).toPrecision(2); return num(y, Math.max(0, 1 - Math.floor(Math.log10(y)))); };      // two significant digits
const styleName = {"strike-slip": "Strike-slip", normal: "Normal", reverse: "Reverse"};

/* ---------- map ---------- */
const map = L.map("map", {preferCanvas: true, minZoom: 4, zoomSnap: 0.25, maxBounds: [[27, 12], [50, 60]]}).fitBounds(HOME);
const pane = (name, z) => { map.createPane(name).style.zIndex = z; return name; };
pane("base", 150); pane("shade", 300); map.getPane("shade").style.mixBlendMode = "multiply"; pane("faults", 410); pane("rupture", 420); pane("points", 430);
map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
const plain = L.layerGroup();
const osm = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {maxZoom: 19, className: "osm"}).addTo(map);
let good = 0, failed = 0;
osm.on("tileload", () => good++).on("tileerror", () => { if (!good && ++failed >= 3 && map.hasLayer(osm)) { osm.remove(); plain.addTo(map); } });
const layerControl = L.control.layers({OpenStreetMap: osm, Plain: plain}, null, {position: "topright"}).addTo(map);
const scale = L.control.scale({imperial: false, position: "bottomright"}).addTo(map);
[map.getPane("mapPane"), map.attributionControl.getContainer(), scale.getContainer()].forEach(e => e.dataset.live = "");      // written here, not translated in place
const faultLayer = L.layerGroup().addTo(map), ruptureLayer = L.layerGroup().addTo(map), pointLayer = L.layerGroup().addTo(map);
const faultCanvas = L.canvas({pane: "faults"}), ruptureCanvas = L.canvas({pane: "rupture"}), pointCanvas = L.canvas({pane: "points", tolerance: 3});
let shade = null, credits = "";
function drawCredits(){                                    // the credit of what is on the map, in the page's language
  if (credits) map.attributionControl.removeAttribution(credits);
  credits = `${esc(t("Base map"))}: ` + (map.hasLayer(osm) ? `&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> ${esc(t("contributors"))}` : '<a href="https://www.naturalearthdata.com/">Natural Earth</a>')
    + `, ${esc(t("Faults"))}: <a href="https://doi.org/10.12686/ESHM20-MAIN-DATASETS">ESHM20</a>, CC BY 4.0, ${esc(t("Ground stiffness"))}: <a href="https://earthquake.usgs.gov/data/shakemap/">USGS</a>`;
  map.attributionControl.addAttribution(credits); AnaFay.translate(layerControl.getContainer());
}
map.on("baselayerchange layeradd layerremove", e => { if (e.layer === osm || e.layer === plain) drawCredits(); });

/* ---------- data ---------- */
let site, vs30, faults = {}, events = {}, cities = [];
/* where: "fault", "point" or "event" */
const S = {mode: "fault", fault: "TRCF000", event: "us6000jllz", mag: 7, position: 0.5, lat: 39.5, lon: 35, style: "strike-slip", strike: 90, dip: 90, depth: 9,
  model: "KWBC20", im: "PGA", level: 0, ground: "map", place: null};
let switched = "";                                         // what the page changed on its own: "model", "im" or nothing
const chosen = {};                                         // the model last used for each group of measures
const gives = (model, im) => GMM.MODELS[model].ims.includes(im), groupOf = im => Object.keys(GROUPS).find(g => GROUPS[g].includes(im));
function matchModel(){                                     // after a new measure: keep the model if it gives it, else the one last used for such measures, else the first
  switched = ""; if (!gives(S.model, S.im)) { const last = chosen[groupOf(S.im)]; S.model = last && gives(last, S.im) ? last : Object.keys(GMM.MODELS).find(m => gives(m, S.im)); switched = "model"; }
}
function matchMeasure(){                                   // after a new model: keep the measure if the model gives it
  switched = ""; if (!gives(S.model, S.im)) { S.im = gives(S.model, "SA(1.0)") ? "SA(1.0)" : GMM.MODELS[S.model].ims[0]; switched = "im"; }
}
let R = null;                                              // the current rupture with the distance of every cell

function readSite(j){
  const bytes = Uint8Array.from(atob(j.vs30_base64), c => c.charCodeAt(0));
  vs30 = Float32Array.from(bytes, k => k ? 100 * Math.exp(k / 100) : 0);
  site = j;
}
function groundAt(lon, lat){                               // Vs30 of the cell, or of the nearest land cell close by
  const i = Math.floor((lon - site.west) / site.step), j = Math.floor((lat - site.south) / site.step);
  for (let r = 0; r <= 3; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
    const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < site.nx && b < site.ny && vs30[b * site.nx + a]) return vs30[b * site.nx + a]; }
  return 0;
}
const regionAt = (lon, lat) => +(site.region_rows[Math.floor((lat - site.south) / site.region_step + 1e-9)] || "")[Math.floor((lon - site.west) / site.region_step + 1e-9)] || 0;
const inside = (lon, lat) => lon >= site.west && lon < site.west + site.nx * site.step && lat >= site.south && lat < site.south + site.ny * site.step;

/* ---------- the earthquake ---------- */
const styleOf = f => ({normal: "normal", reverse: "reverse"}[f.properties.style] || "strike-slip");
function buildRupture(){
  if (S.mode === "event") { const e = events[S.event]; return {...e.rupture, mag: e.mag, style: e.style, depth: e.depth, length: e.rupture.traces.reduce((s, c) => s + RUPTURE.lineLength(c), 0)}; }
  if (S.mode === "fault") { const f = faults[S.fault], p = f.properties, dip = (p.dip_min + p.dip_max) / 2, style = styleOf(f);
    const r = RUPTURE.onFault(f.geometry.coordinates, p.depth_top_km, p.depth_bottom_km, dip, S.mag, style, S.position, S.depth);
    return {...r, mag: S.mag, style, depth: (r.ztor + r.zbot) / 2}; }
  const r = RUPTURE.atPoint([S.lon, S.lat], S.strike, S.dip, S.mag, S.style, S.depth);
  return {...r, mag: S.mag, style: S.style, depth: (r.ztor + r.zbot) / 2};
}
function measureDistances(r){
  const p = RUPTURE.prepare(r), pts = p.segs.flat(), dLat = RMAX / 110.5 + .05;
  const lats = pts.map(q => q[1]), lons = pts.map(q => q[0]), s = Math.min(...lats) - dLat, n = Math.max(...lats) + dLat;
  const dLon = RMAX / (111.3 * Math.cos(Math.max(Math.abs(s), Math.abs(n)) * Math.PI / 180)) + .05, w = Math.min(...lons) - dLon, e = Math.max(...lons) + dLon;
  const {west, south, step, nx, ny} = site, lim = (x, a, b) => Math.min(b, Math.max(a, x));
  const i0 = lim(Math.floor((w - west) / step), 0, nx), i1 = lim(Math.ceil((e - west) / step), 0, nx), j0 = lim(Math.floor((s - south) / step), 0, ny), j1 = lim(Math.ceil((n - south) / step), 0, ny);
  const cells = [];
  for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const k = j * nx + i; if (!vs30[k]) continue;
    const lon = west + (i + .5) * step, lat = south + (j + .5) * step, d = RUPTURE.distances(p, lon, lat);
    if (d.rjb <= RMAX) cells.push({i, j, lon, lat, v: vs30[k], region: regionAt(lon, lat), ...d}); }
  return {rupture: r, prepared: p, cells, box: {i0, i1, j0, j1}};
}
const groundFor = v => S.ground === "map" ? v : +S.ground;
const shaking = (model, d, v, region) => { const r = R.rupture;
  return GMM.evaluate(model, S.im, r.mag, r.style, {rjb: d.rjb, rrup: d.rrup, rx: d.rx, ztor: r.ztor, dip: r.dip, depth: r.depth, vs30: v, region}); };

/* ---------- drawing the map ---------- */
const classOf = y => { const lim = MEASURES[S.im][2]; let k = -1; while (k + 1 < lim.length && y >= lim[k + 1]) k++; return k; };
function drawShade(){
  const {i0, i1, j0, j1} = R.box, w = i1 - i0, h = j1 - j0; if (shade) { shade.remove(); shade = null; }
  if (w <= 0 || h <= 0) return;
  const cls = new Int8Array(w * h).fill(-1), rgb = ramp().map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
  for (const c of R.cells) { const y = shaking(S.model, c, groundFor(c.v), c.region); cls[(c.j - j0) * w + c.i - i0] = classOf(Math.exp(y.ln + S.level * y.sd)); }
  const merc = lat => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)), south = site.south + j0 * site.step, north = site.south + j1 * site.step;
  const H = Math.ceil(h * 1.5), W = w, canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H;     // rows follow the map's projection
  const ctx = canvas.getContext("2d"), img = ctx.createImageData(W, H), a = merc(north), b = merc(south);
  for (let y = 0; y < H; y++) { const lat = (2 * Math.atan(Math.exp(a + (b - a) * (y + .5) / H)) - Math.PI / 2) * 180 / Math.PI, j = Math.min(h - 1, Math.max(0, Math.floor((lat - south) / site.step)));
    for (let x = 0; x < W; x++) { const k = cls[j * w + x]; if (k < 0) continue; const o = (y * W + x) * 4; [img.data[o], img.data[o + 1], img.data[o + 2]] = rgb[k]; img.data[o + 3] = 255; } }
  ctx.putImageData(img, 0, 0);
  shade = L.imageOverlay(canvas.toDataURL(), [[south, site.west + i0 * site.step], [north, site.west + i1 * site.step]], {pane: "shade", opacity: .88, className: "shade", interactive: false}).addTo(map);
}
const flip = c => c.map(([x, y]) => [y, x]);
/* The panes for the rupture and the points lie over the faults and take every click, so the map itself looks for the fault under the pointer. */
const faultLine = (f, style) => L.polyline(flip(f.geometry.coordinates), {renderer: faultCanvas, interactive: false, ...style});
function drawFaults(){
  faultLayer.clearLayers(); point(null);
  if (S.mode !== "fault") return;
  for (const f of Object.values(faults)) if (f.properties.id !== S.fault) faultLine(f, {color: "#5B7A80", weight: 1.8, opacity: .85}).addTo(faultLayer);
  faultLine(faults[S.fault], {color: SEA, weight: 3.5}).addTo(faultLayer);
}
const toSegment = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], k = Math.min(1, Math.max(0, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))); return Math.hypot(p[0] - a[0] - k * x, p[1] - a[1] - k * y); };
const toLine = (p, line) => line.slice(1).reduce((d, b, i) => Math.min(d, toSegment(p, line[i], b)), Infinity);
function faultAt(latlng, reach){                           // the nearest fault within a few pixels
  const c = map.latLngToContainerPoint(latlng); let best = null, near = reach;
  for (const f of Object.values(faults)) { const d = toLine([c.x, c.y], f.geometry.coordinates.map(([x, y]) => { const q = map.latLngToContainerPoint([y, x]); return [q.x, q.y]; })); if (d <= near) { near = d; best = f; } }
  return best;
}
let pointed = null, glow = null;
const tag = L.tooltip({direction: "top", offset: [0, -8], className: "fault-tag"});
function point(f, latlng){                                 // shows which fault a click would select
  if (f && f === pointed) { tag.setLatLng(latlng); return; }
  if (glow) { glow.remove(); glow = null; } tag.remove(); pointed = f; map.getContainer().classList.toggle("on-fault", !!f);
  if (f) { glow = faultLine(f, {color: "#D9431E", weight: 4}).addTo(map); tag.setLatLng(latlng).setContent(`${esc(f.properties.id)}: ${esc(t(styleName[styleOf(f)]))}`).addTo(map); }
}
/* the lists: the faults around a city, nearest first */
const kmTo = (c, f) => { const k = 111.3 * Math.cos(c.lat * Math.PI / 180); return toLine([0, 0], f.geometry.coordinates.map(([x, y]) => [(x - c.lon) * k, (y - c.lat) * 111.2])); };
const cityOf = f => cities.reduce((a, b) => kmTo(b, f) < kmTo(a, f) ? b : a);
let around = {city: "", list: []};
function setCity(c){
  const list = Object.values(faults).map(f => ({f, km: kmTo(c, f)})).sort((a, b) => a.km - b.km);
  around = {city: c.name, list: list.filter((x, i) => i < 10 || x.km <= 100)};
}
function chooseFault(id, fit){
  S.fault = id; S.position = .5; fitDepth(); if (!around.list.some(x => x.f.properties.id === id)) setCity(cityOf(faults[id]));
  R = measureDistances(buildRupture()); if (S.place && RUPTURE.distances(R.prepared, S.place.lon, S.place.lat).rjb > RMAX) S.place = null;    // too far to compare models there
  update(true, fit);
}
function drawRupture(){
  ruptureLayer.clearLayers(); const r = R.rupture;
  for (const ring of RUPTURE.outline(r) || []) L.polygon(flip(ring), {renderer: ruptureCanvas, color: SEA, weight: 1.5, dashArray: "5 4", fill: false, interactive: false}).addTo(ruptureLayer);
  for (const c of r.traces) for (const [color, weight] of [["#fff", 8], [SEA, 4.5]]) L.polyline(flip(c), {renderer: ruptureCanvas, color, weight, interactive: false}).addTo(ruptureLayer);
}
function drawPoints(){
  pointLayer.clearLayers();
  if (S.mode === "event") for (const s of events[S.event].stations) { const y = s.obs[S.im]; if (y === undefined) continue; const k = classOf(y);
    L.circleMarker([s.lat, s.lon], {renderer: pointCanvas, radius: 5, color: INK, weight: 1.4, fillColor: k < 0 ? "#fff" : ramp()[k], fillOpacity: 1}).on("click", e => { L.DomEvent.stop(e); S.place = {lon: s.lon, lat: s.lat, station: s.id}; update(); }).addTo(pointLayer); }
  const p = S.place; if (p) L.circleMarker([p.lat, p.lon], {renderer: pointCanvas, radius: 8, color: INK, weight: 3, fill: false, interactive: false}).addTo(pointLayer);
}
const hasRecords = () => S.mode === "event" && events[S.event].stations.some(s => s.obs[S.im] !== undefined);
function drawLegend(){
  const [name, unit, lim] = MEASURES[S.im], at = i => 100 * i / lim.length;
  $("legend").innerHTML = `<b>${esc(t(name))}, ${unit}</b><div class="bar">${ramp().map(c => `<i style="background:${c}"></i>`).join("")}</div><div class="ends">${lim.map((v, i) => `<span style="left:${at(i)}%">${num(v)}</span>`).join("")}</div>`
    + `<div class="rows"><div><svg width="22" height="8"><line x1="1" x2="21" y1="4" y2="4" stroke="${SEA}" stroke-width="4.5"/></svg>${esc(t("Rupture"))}</div>`
    + (hasRecords() ? `<div><svg width="22" height="12"><circle cx="11" cy="6" r="4.5" fill="${ramp()[3]}" stroke="${INK}" stroke-width="1.4"/></svg>${esc(t("Recorded at a station"))}</div>` : "") + "</div>";
}

/* ---------- shaking and distance ---------- */
const median = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
function drawChart(){
  const W = Math.max(300, $("chart").clientWidth), H = 226, M = {l: 48, r: 10, t: 8, b: 34}, [name, unit] = MEASURES[S.im], r = R.rupture;
  const stations = S.mode === "event" ? events[S.event].stations.filter(s => s.obs[S.im] !== undefined).map(s => ({...s, ...RUPTURE.distances(R.prepared, s.lon, s.lat)})) : [];
  const v = S.ground !== "map" ? +S.ground : stations.length ? median(stations.map(s => s.vs30)) : 560, region = S.place ? regionAt(S.place.lon, S.place.lat) : 0;
  const xs = Array.from({length: 61}, (_, i) => 200 ** (i / 60)), ids = Object.keys(GMM.MODELS).filter(m => GMM.MODELS[m].ims.includes(S.im));
  const curve = m => xs.map(x => shaking(m, {rjb: x, rrup: Math.hypot(x, r.ztor), rx: -x}, v, region)), all = Object.fromEntries(ids.map(m => [m, curve(m)])), own = all[S.model];
  const ys = ids.flatMap(m => all[m].map(y => Math.exp(y.ln))).concat(own.flatMap(y => [Math.exp(y.ln - y.sd), Math.exp(y.ln + y.sd)]), stations.map(s => s.obs[S.im]));
  const lo = Math.log10(Math.min(...ys)) - .04, hi = Math.log10(Math.max(...ys)) + .06;
  const X = x => M.l + (W - M.l - M.r) * Math.log(Math.max(1, x)) / Math.log(200), Y = y => M.t + (H - M.t - M.b) * (hi - Math.log10(y)) / (hi - lo);
  const line = f => own.map((_, i) => (i ? "L" : "M") + X(xs[i]).toFixed(1) + " " + Y(f(i)).toFixed(1)).join("");
  const ticks = []; for (let e = Math.floor(lo); e <= hi; e++) for (const k of hi - lo > 2.2 ? [1] : [1, 3]) { const y = k * 10 ** e; if (Math.log10(y) > lo && Math.log10(y) < hi) ticks.push(+y.toPrecision(1)); }
  const band = own.map((y, i) => (i ? "L" : "M") + X(xs[i]).toFixed(1) + " " + Y(Math.exp(y.ln + y.sd)).toFixed(1)).join("") + own.map((_, i) => { const k = own.length - 1 - i, y = own[k]; return "L" + X(xs[k]).toFixed(1) + " " + Y(Math.exp(y.ln - y.sd)).toFixed(1); }).join("") + "Z";
  $("chart-title").textContent = t("{measure} and distance", {measure: t(name)});
  $("chart").innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t(isDuration(S.im) ? "Estimated duration grows with distance from the rupture. The table beside gives the values at one place." : "Estimated shaking falls with distance from the rupture. The table beside gives the values at one place."))}">`
    + ticks.map(y => `<line x1="${M.l}" x2="${W - M.r}" y1="${Y(y)}" y2="${Y(y)}" stroke="#E3EAEB"/><text x="${M.l - 6}" y="${Y(y) + 4}" text-anchor="end" fill="#51676C">${num(y)}</text>`).join("")
    + [1, 3, 10, 30, 100, 200].map(x => `<text x="${X(x)}" y="${H - M.b + 15}" text-anchor="${x === 200 ? "end" : "middle"}" fill="#51676C">${x}</text>`).join("")
    + `<text x="${(M.l + W - M.r) / 2}" y="${H - 3}" text-anchor="middle" fill="${INK}">${esc(t("Distance from the rupture, km"))}</text><text x="${W - M.r}" y="${M.t + 10}" text-anchor="end" fill="${INK}">${unit}</text>`
    + `<path d="${band}" fill="#D9431E" opacity=".14"/>` + stations.map(s => `<circle cx="${X(s.rjb)}" cy="${Y(s.obs[S.im])}" r="3" fill="none" stroke="${INK}" stroke-width="1.1" opacity=".75"/>`).join("")
    + ids.filter(m => m !== S.model).map(m => `<path d="${line(i => Math.exp(all[m][i].ln))}" fill="none" stroke="#8A9DA1" stroke-width="1.3"/>`).join("")
    + `<path d="${line(i => Math.exp(own[i].ln))}" fill="none" stroke="#D9431E" stroke-width="2.6"/><line id="cross" y1="${M.t}" y2="${H - M.b}" stroke="${INK}" stroke-dasharray="3 3" visibility="hidden"/></svg><div id="tip" hidden></div>`;
  $("chart-note").textContent = t("Thick line: {model}, with its low to high range. Thin lines: the other models. All for Vs30 {v} m/s.", {model: t(GMM.MODELS[S.model].short), v: num(Math.round(v))})
    + (stations.length ? " " + t("Circles: records, each on its own ground.") : "");
  const svg = $("chart").querySelector("svg"), tip = $("tip"), cross = $("cross");
  svg.onpointermove = e => { const q = (e.clientX - svg.getBoundingClientRect().left) * W / svg.clientWidth, i = Math.round(Math.max(0, Math.min(1, (q - M.l) / (W - M.l - M.r))) * 60), y = own[i], med = ids.map(m => Math.exp(all[m][i].ln));
    cross.setAttribute("x1", X(xs[i])); cross.setAttribute("x2", X(xs[i])); cross.setAttribute("visibility", "visible"); tip.hidden = false;
    tip.innerHTML = `<b>${sig(Math.exp(y.ln))} ${unit}</b> ${esc(t("at {n} km", {n: num(+xs[i].toPrecision(2))}))}<br>${esc(t("Range {a} to {b}", {a: sig(Math.exp(y.ln - y.sd)), b: sig(Math.exp(y.ln + y.sd))}))}<br>${esc(t("All models {a} to {b}", {a: sig(Math.min(...med)), b: sig(Math.max(...med))}))}`;
    const x = X(xs[i]) * svg.clientWidth / W; tip.style.left = Math.max(0, x > svg.clientWidth / 2 ? x - tip.offsetWidth - 12 : x + 12) + "px"; tip.style.top = "14px"; };
  svg.onpointerleave = () => { tip.hidden = true; cross.setAttribute("visibility", "hidden"); };
}

/* ---------- one place, every model ---------- */
function nearestCity(){
  let best = null;
  for (const c of cities) { const d = RUPTURE.distances(R.prepared, c.lon, c.lat).rjb; if (d <= RMAX && (!best || d < best.d)) best = {...c, d}; }
  return best && {lon: best.lon, lat: best.lat, name: best.name, auto: true};
}
/* what is still to be checked in the paper of Wang et al. (2025); take it out once confirmed */
const caution = () => !gives("WLZ25", S.im) ? "" : `<p class="warn">${esc(t(S.im === "CAV" ? "Still to be confirmed against the paper of Wang et al. (2025): the unit of CAV, taken here as m/s, and the range of magnitudes the model covers."
  : "Still to be confirmed against the paper of Wang et al. (2025): the range of magnitudes the model covers."))}</p>`;
function drawPlace(){
  const p = S.place, [name, unit] = MEASURES[S.im], box = $("place");
  $("place-title").textContent = !p ? t("One place") : p.name ? p.name : p.station ? t("Station {id}", {id: p.station}) : t("{lat} N, {lon} E", {lat: num(p.lat, 3), lon: num(p.lon, 3)});
  if (!p) { box.innerHTML = `<p>${esc(t("Select a place on the map to compare the models there."))}</p>`; return; }
  const d = RUPTURE.distances(R.prepared, p.lon, p.lat), st = p.station && S.mode === "event" && events[S.event].stations.find(s => s.id === p.station), own = st ? st.vs30 : inside(p.lon, p.lat) ? groundAt(p.lon, p.lat) : 0;
  if (!own || d.rjb > RMAX) { box.innerHTML = `<p>${esc(t(own ? "This place is more than 200 km from the rupture, beyond what several of the models cover." : "No ground value here. Select a place on land inside the region."))}</p>`; return; }
  const v = S.ground === "map" || st ? own : +S.ground, region = regionAt(p.lon, p.lat);
  const with_ = Object.entries(GMM.MODELS).filter(([, m]) => m.ims.includes(S.im)), others = Object.keys(GMM.MODELS).length - with_.length;
  const rows = with_.map(([id, m]) => { const y = shaking(id, d, v, region), c = [-1, 0, 1].map(k => sig(Math.exp(y.ln + k * y.sd)));
    return `<tr${id === S.model ? ' aria-current="true"' : ""}><td>${esc(t(m.short))}</td>${c.map(x => `<td>${x}</td>`).join("")}</tr>`; }).join("");
  box.innerHTML = `<p>${esc(t(d.rjb < .05 ? "Directly above the rupture, Vs30 {v} m/s." : "{km} km from the rupture, Vs30 {v} m/s.", {km: num(d.rjb, d.rjb < 10 ? 1 : 0), v: num(Math.round(v))}))}${st && st.obs[S.im] !== undefined ? ` <b>${esc(t("Recorded: {y} {unit}", {y: sig(st.obs[S.im]), unit}))}</b>` : ""}${p.auto ? " " + esc(t("Select the map for another place.")) : ""}</p>`
    + `<table><thead><tr><th>${esc(t(name))}, ${unit}</th><th>${esc(t("Low"))}</th><th>${esc(t("Median"))}</th><th>${esc(t("High"))}</th></tr></thead><tbody>${rows}</tbody></table>` + (others ? `<p class="fine">${esc(t("The other {n} models do not give this measure.", {n: others}))}</p>` : "") + caution();
}

/* ---------- text and controls ---------- */
function fitDepth(){ const p = faults[S.fault].properties; S.depth = Math.round((p.depth_top_km + p.depth_bottom_km) / 2); }
function drawControls(){
  document.querySelectorAll("[name=mode]").forEach(b => { b.checked = b.value === S.mode; });
  $("for-event").hidden = S.mode !== "event"; $("for-scenario").hidden = S.mode === "event"; $("for-point").hidden = S.mode !== "point"; $("f-position").hidden = $("for-fault").hidden = S.mode !== "fault";
  $("mode-help").textContent = t({fault: "Select a fault line on the map.", point: "Select the map to place the middle of the earthquake, or type its coordinates.", event: "The rupture is the one USGS used. Select a circle to compare a record with the models."}[S.mode]);
  const fill = (id, list, value) => { $(id).innerHTML = list.map(([v, s, off]) => `<option value="${esc(v)}"${off ? " disabled" : ""}>${esc(s)}</option>`).join(""); $(id).value = value; };
  if (!around.list.some(x => x.f.properties.id === S.fault)) setCity(cityOf(faults[S.fault]));
  fill("city", cities.map(c => [c.name, c.name]).sort((a, b) => a[0].localeCompare(b[0], "tr")), around.city);
  fill("fault", around.list.map(({f, km}) => [f.properties.id, t("{d} km away, {style} ({id})", {d: num(km, 0), style: t(styleName[styleOf(f)]).toLocaleLowerCase(AnaFay.lang), id: f.properties.id})]), S.fault);
  fill("event", Object.values(events).map(e => [e.id, `${t(e.name)}, Mw ${num(e.mag, 1)}`]), S.event);
  const grouped = (id, groups, value) => { $(id).innerHTML = groups.filter(g => g[1].length).map(([label, list]) => `<optgroup label="${esc(label)}">${list.map(([v, s]) => `<option value="${esc(v)}">${esc(s)}</option>`).join("")}</optgroup>`).join(""); $(id).value = value; };
  const models = own => Object.entries(GMM.MODELS).filter(([, m]) => m.ims.includes(S.im) === own).map(([id, m]) => [id, t(m.short)]);
  grouped("im", Object.entries(GROUPS).map(([g, ims]) => [t(g), ims.map(im => [im, t(MEASURES[im][0])])]), S.im);
  grouped("model", [[t("Give this measure"), models(true)], [t("Give other measures"), models(false)]], S.model);
  $("im-text").textContent = EXPLAIN[S.im] ? t(EXPLAIN[S.im]) : ""; $("im-text").hidden = !EXPLAIN[S.im];
  $("switched").hidden = !switched; $("switched").textContent = !switched ? "" : switched === "model" ? t("The model changed to {model}, because the one before does not give this measure.", {model: t(GMM.MODELS[S.model].short)})
    : t("The measure changed to {measure}, because this model does not give the one before.", {measure: t(MEASURES[S.im][0])});
  if (S.mode === "event" && !hasRecords()) $("mode-help").textContent = t("The rupture is the one USGS used. The records here do not include this measure.");
  for (const k of ["mag", "position", "style", "strike", "dip", "depth", "level", "ground"]) if (document.activeElement !== $(k) || $(k).tagName === "SELECT") $(k).value = S[k];
  for (const k of ["lat", "lon"]) if (document.activeElement !== $(k)) $(k).value = +S[k].toFixed(3);
  $("mag-out").textContent = num(S.mag, 1);
}
function drawText(){
  const r = R.rupture, m = GMM.MODELS[S.model], one = x => num(x, 0);
  const parts = [t("Rupture: {l} km long, from {a} to {b} km deep, dipping {d}°.", {l: one(r.length), a: num(+r.ztor.toFixed(1)), b: num(+r.zbot.toFixed(1)), d: one(r.dip)})];
  if (S.mode === "fault") parts.unshift(t("Fault {id}: {style}.", {id: S.fault, style: t(styleName[r.style]).toLocaleLowerCase(AnaFay.lang)}));
  if (r.capped) parts.push(t("This magnitude usually needs about {l} km, more than the whole fault, so it is unlikely here.", {l: one(r.wanted)}));
  $("rupture-text").textContent = parts.join(" ");
  $("model-text").innerHTML = `<a href="https://doi.org/${m.doi}">${esc(t("Read the paper"))}</a>`;
  const top = S.model.startsWith("BSSA14") && r.style === "normal" ? 7 : m.mag && m.mag[1], out = m.mag && (r.mag > top + 1e-9 || r.mag < m.mag[0]);
  $("model-warn").hidden = !out;
  $("model-warn").textContent = out ? t("This model covers magnitudes {a} to {b}. Here it is used beyond that, so treat the result with extra care.", {a: num(m.mag[0], 1), b: num(top, 1)}) : "";
}
function readInputs(){                                     // returns a message when something typed cannot be used
  const n = id => $(id).value.trim() === "" ? NaN : Number($(id).value.replace(",", "."));
  const bad = (id, ok) => { $(id).setAttribute("aria-invalid", !ok); return !ok; };
  let msg = "";
  S.mag = +$("mag").value; S.position = +$("position").value; S.style = $("style").value;
  const zmax = S.mode === "fault" ? 40 : 25;
  if (bad("depth", n("depth") >= 1 && n("depth") <= zmax)) msg = t("Enter a depth from 1 to {n} km.", {n: zmax}); else S.depth = n("depth");
  if (S.mode === "point") {
    if (bad("lat", n("lat") >= 35 && n("lat") <= 43) | bad("lon", n("lon") >= 25 && n("lon") <= 46)) msg = t("Enter a latitude from 35 to 43 and a longitude from 25 to 46."); else { S.lat = n("lat"); S.lon = n("lon"); }
    if (bad("strike", n("strike") >= 0 && n("strike") <= 360)) msg = t("Enter a strike from 0 to 360 degrees."); else S.strike = n("strike");
    if (bad("dip", n("dip") >= 20 && n("dip") <= 90)) msg = t("Enter a dip from 20 to 90 degrees."); else S.dip = n("dip");
  }
  $("input-error").hidden = !msg; $("input-error").textContent = msg;
}
const SAVED = ["mode", "fault", "event", "mag", "position", "lat", "lon", "style", "strike", "dip", "depth", "model", "im", "level", "ground"];
const USED = {fault: ["fault", "mag", "position", "depth"], point: ["mag", "lat", "lon", "style", "strike", "dip", "depth"], event: ["event"]};
function link(){
  const q = new URLSearchParams({mode: S.mode}); for (const k of [...USED[S.mode], "model", "im", "level", "ground"]) q.set(k, typeof S[k] === "number" ? +S[k].toFixed(3) : S[k]);
  if (S.place && !S.place.auto) q.set("place", `${S.place.lat.toFixed(4)},${S.place.lon.toFixed(4)}`);
  return "#" + q;
}
function readLink(){
  const q = new URLSearchParams(location.hash.slice(1)), between = {mag: [5, 8], position: [0, 1], lat: [35, 43], lon: [25, 46], strike: [0, 360], dip: [20, 90], depth: [1, 40], level: [-1, 1]};
  const allowed = {mode: Object.keys(USED), fault: Object.keys(faults), event: Object.keys(events), style: Object.keys(styleName), model: Object.keys(GMM.MODELS), im: GMM.IMS, ground: ["map", "800", "560", "270"]};
  let any = false;
  for (const k of SAVED) { if (!q.has(k)) continue; const v = q.get(k);
    if (between[k]) { const x = Number(v); if (v !== "" && x >= between[k][0] && x <= between[k][1]) { S[k] = k === "level" ? Math.round(x) : x; any = true; } }
    else if (allowed[k].includes(v)) { S[k] = v; any = true; } }
  if (q.has("fault") && !q.has("depth")) fitDepth();
  const p = (q.get("place") || "").split(",").map(Number); if (p.length === 2 && inside(p[1], p[0])) S.place = {lat: p[0], lon: p[1]};
  if (q.has("im") && !q.has("model")) matchModel(); else matchMeasure(); switched = "";
  return any;
}
/* moved: the earthquake changed, so distances are measured again */
function update(moved, fit){
  if (moved || !R) { R = measureDistances(buildRupture()); drawFaults(); }
  if (!S.place || S.place.auto) S.place = nearestCity();
  chosen[groupOf(S.im)] = S.model;
  drawControls(); drawText(); drawShade(); drawRupture(); drawPoints(); drawLegend(); drawChart(); drawPlace();
  if (fit) { const b = L.latLngBounds(R.rupture.traces.flatMap(flip)); map.fitBounds(b.pad(.1).extend(b.getSouthWest().toBounds(160000)).extend(b.getNorthEast().toBounds(160000))); }
  history.replaceState(null, "", location.pathname + location.search + link());
}
let waiting = 0;
const soon = moved => { cancelAnimationFrame(waiting); waiting = requestAnimationFrame(() => update(moved)); };

function connect(){
  document.querySelectorAll("[name=mode]").forEach(b => b.onchange = () => { S.mode = b.value; S.place = null; $("input-error").hidden = true;
    if (S.mode === "fault") fitDepth(); else if (S.mode === "point") { const c = map.getCenter(); if (inside(c.lng, c.lat)) { S.lat = +c.lat.toFixed(3); S.lon = +c.lng.toFixed(3); } S.depth = Math.min(S.depth, 25); }
    document.activeElement.blur(); update(true, S.mode === "event"); });
  for (const id of ["mag", "position", "lat", "lon", "strike", "dip", "depth"]) $(id).oninput = () => { readInputs(); soon(true); };
  $("style").onchange = () => { S.style = $("style").value; if (S.style !== "strike-slip" && S.dip === 90) S.dip = S.style === "normal" ? 60 : 45; if (S.style === "strike-slip") S.dip = 90; update(true); };
  $("city").onchange = () => { setCity(cities.find(c => c.name === $("city").value)); chooseFault(around.list[0].f.properties.id, true); };
  $("fault").onchange = () => chooseFault($("fault").value, true);
  $("event").onchange = () => { S.event = $("event").value; S.place = null; update(true, true); };
  $("model").onchange = () => { S.model = $("model").value; matchMeasure(); update(); switched = ""; };
  $("im").onchange = () => { S.im = $("im").value; matchModel(); update(); switched = ""; };
  $("level").onchange = () => { S.level = +$("level").value; update(); };
  $("ground").onchange = () => { S.ground = $("ground").value; update(); };
  const reach = matchMedia("(pointer: coarse)").matches ? 18 : 9;
  map.on("mousemove", e => { if (S.mode === "fault" && reach < 18) point(faultAt(e.latlng, reach), e.latlng); }).on("mouseout movestart", () => point(null));
  map.on("click", e => { const {lat, lng: lon} = e.latlng, hit = S.mode === "fault" && faultAt(e.latlng, reach);
    if (hit) { if (hit.properties.id !== S.fault) { chooseFault(hit.properties.id); return; } }
    if (!inside(lon, lat)) return;
    if (S.mode === "point" && document.querySelector("[name=click]:checked").value === "quake") { S.lat = +lat.toFixed(3); S.lon = +lon.toFixed(3); update(true); return; }
    S.place = {lat, lon}; update(); });
  $("download").onclick = () => { const r = R.rupture, m = GMM.MODELS[S.model], unit = MEASURES[S.im][1];
    const open = S.model !== "WLZ25" ? [] : [`# to be confirmed against the paper: the range of magnitudes this model covers${S.im === "CAV" ? ", and the unit of CAV, taken as m/s" : ""}`];
    const head = ["# AnaFay scenario shaking. An estimate for a described earthquake, not a prediction and not a record.", `# earthquake: Mw ${r.mag}, ${r.style}, rupture ${r.length.toFixed(1)} km long, ${r.ztor.toFixed(1)} to ${r.zbot.toFixed(1)} km deep, dip ${r.dip}`,
      `# model: ${m.short}, https://doi.org/${m.doi}`, `# measure: ${S.im}, ${unit}; low and high are the 16th and 84th percentiles`, ...open, `# link: ${location.href}`, "longitude,latitude,vs30_m_s,distance_km,low,median,high"];
    const rows = R.cells.map(c => { const v = groundFor(c.v), y = shaking(S.model, c, v, c.region); return [c.lon.toFixed(4), c.lat.toFixed(4), Math.round(v), c.rjb.toFixed(1), ...[-1, 0, 1].map(k => Math.exp(y.ln + k * y.sd).toPrecision(4))].join(","); });
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([head.concat(rows).join("\n") + "\n"], {type: "text/csv"})); a.download = "anafay_scenario.csv"; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); };
  $("copy").onclick = async () => { let ok = true; try { await navigator.clipboard.writeText(location.href); } catch { ok = false; } $("copied").textContent = t(ok ? "Link copied. It opens this same scenario." : "Copy the address from the browser's address bar. It opens this same scenario."); };
  drawCredits(); document.addEventListener("languagechange", () => { drawCredits(); update(); });
  let width = 0; new ResizeObserver(() => { map.invalidateSize(); if ($("chart").clientWidth !== width) { width = $("chart").clientWidth; if (R) drawChart(); } }).observe($("right"));
}
function drawBase(g){
  const style = {land: {fillColor: "#F6F3EC", fillOpacity: 1, color: "#8FAFB3", weight: 1}, lake: {fillColor: "#CFE3E5", fillOpacity: 1, color: "#8FAFB3", weight: .7}, border: {color: "#94A3A5", weight: 1.2, dashArray: "5 4", fill: false}};
  L.geoJSON(g, {pane: "base", interactive: false, renderer: L.svg({pane: "base", padding: .5}), filter: f => f.properties.kind !== "city", style: f => style[f.properties.kind]}).addTo(plain);
  cities = g.features.filter(f => f.properties.kind === "city").map(f => ({name: f.properties.name, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1]}));
  for (const c of cities) L.marker([c.lat, c.lon], {interactive: false, keyboard: false, icon: L.divIcon({className: "city", html: esc(c.name), iconSize: null, iconAnchor: [3, 10]})}).addTo(plain);
}
const load = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); });
Promise.all([load("data/site.json"), load("data/events.json"), load("../data/faults/eshm20_faults.geojson"), load("../data/basemap/region.geojson")]).then(([s, e, f, b]) => {
  readSite(s); e.events.forEach(x => { events[x.id] = x; }); f.features.forEach(x => { faults[x.properties.id] = x; }); drawBase(b);
  if (!faults[S.fault]) S.fault = Object.keys(faults)[0];
  fitDepth(); readLink(); connect(); update(true, true);
  window.SARSINTI = {state: S, get result() { return R; }, get pointed() { return pointed && pointed.properties.id; }, shaking};
}).catch(err => { console.error(err); $("load-error").hidden = false; });
})();
