/* SPDX-License-Identifier: BSD-3-Clause
   AnaFay, ground-shaking hazard: the page. Reads data/hazard-meta.json and data/hazard.bin.gz, a small copy of data/hazard.json; accepts ?lat=&lon=.
   Text goes through AnaFay.t(), keyed by the English (see assets/lang/README.md). */
"use strict";
(() => {
const $ = id => document.getElementById(id), {t, num} = AnaFay;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const PERIODS = [43, 72, 475, 975, 2475], INK = "#14262A", SEA = "#0B3A43", FAULT = "#D9431E", GRAY = "#51676C";
const RAMP = ["#FCE9DD", "#F9CDB4", "#F3A583", "#E87A54", "#D04E2C", "#A12A16", "#5E0E0B"];
const CITIES = [["İstanbul", 41.01, 28.98], ["Ankara", 39.93, 32.86], ["İzmir", 38.42, 27.14], ["Bursa", 40.19, 29.06], ["Antalya", 36.90, 30.70], ["Adana", 37.00, 35.32], ["Konya", 37.87, 32.48],
  ["Gaziantep", 37.07, 37.38], ["Antakya", 36.20, 36.16], ["Kahramanmaraş", 37.58, 36.94], ["Malatya", 38.35, 38.32], ["Elazığ", 38.67, 39.22], ["Erzincan", 39.75, 39.49], ["Erzurum", 39.90, 41.27],
  ["Van", 38.49, 43.38], ["Trabzon", 41.00, 39.72], ["Samsun", 41.29, 36.33], ["Düzce", 40.84, 31.16], ["Denizli", 37.78, 29.09], ["Diyarbakır", 37.91, 40.24]];
let D, points = [], place = null, im = 0, rp = 475, shade = null, shaded = "", credits = "", breaks = [];
const text = v => v === null ? "–" : num(v, v < .01 ? 3 : 2), years = r => t("{n} years", {n: num(r)});
const measure = k => k ? t("Spectral acceleration at {n} s", {n: num(D.T[k])}) : t("Peak ground acceleration (PGA)"), brief = k => k ? `SA ${num(D.T[k])} s` : "PGA";

/* ---------- hazard ---------- */
/* p.h[k] holds log10 of the mean annual rate of exceedance at each level D.L[k]; interpolated on log-log axes */
function shakingAt(p, k, period){
  const want = -Math.log10(period), h = p.h[k], L = D.L[k];
  for (let i = 1; i < h.length; i++) if (h[i] <= want) { const a = h[i - 1], b = h[i]; if (a < want) return null;
    return L[i - 1] * (L[i] / L[i - 1]) ** (a === b ? 0 : (a - want) / (a - b)); }
  return null;
}
function rateAt(p, k, level){ const L = D.L[k], i = L.findIndex(z => z >= level); if (i < 1) return null;
  const w = Math.log(level / L[i - 1]) / Math.log(L[i] / L[i - 1]); return p.h[k][i - 1] * (1 - w) + p.h[k][i] * w; }
function kilometers(lat, lon, p){ const r = Math.PI / 180, a = Math.sin((p.lat - lat) * r / 2) ** 2 + Math.cos(lat * r) * Math.cos(p.lat * r) * Math.sin((p.lon - lon) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(a)); }

/* ---------- map ---------- */
const map = L.map("map", {minZoom: 4, zoomSnap: 0.25, maxBounds: [[27, 12], [50, 60]]}).fitBounds([[35.7, 25.6], [42.2, 45]]);
const pane = (name, z) => { map.createPane(name).style.zIndex = z; }; pane("base", 150); pane("shade", 300); pane("mark", 430); map.getPane("shade").style.mixBlendMode = "multiply";
map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
const plain = L.layerGroup(), osm = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {maxZoom: 19, className: "osm"}).addTo(map);
let good = 0, failed = 0;
osm.on("tileload", () => good++).on("tileerror", () => { if (!good && ++failed >= 3 && map.hasLayer(osm)) { osm.remove(); plain.addTo(map); } });
const layerControl = L.control.layers({OpenStreetMap: osm, Plain: plain}, null, {position: "topright"}).addTo(map), scale = L.control.scale({imperial: false, position: "bottomright"}).addTo(map);
[map.getPane("mapPane"), map.attributionControl.getContainer(), scale.getContainer()].forEach(e => e.dataset.live = "");      // written here, not translated in place
const mark = L.layerGroup().addTo(map);
function drawCredits(){                                    // the credit of what is on the map, in the page's language
  if (credits) map.attributionControl.removeAttribution(credits);
  credits = `${esc(t("Base map"))}: ` + (map.hasLayer(osm) ? `&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> ${esc(t("contributors"))}` : '<a href="https://www.naturalearthdata.com/">Natural Earth</a>')
    + `, ${esc(t("Hazard"))}: <a href="https://doi.org/10.12686/ESHM20-OQ-INPUT">ESHM20</a>, CC BY 4.0`;
  map.attributionControl.addAttribution(credits); AnaFay.translate(layerControl.getContainer());
}
map.on("baselayerchange layeradd layerremove", e => { if (e.layer === osm || e.layer === plain) drawCredits(); });
function shadeMap(){                                       // cells of one color, joined along each row, make one path: a fine grid stays quick
  const cells = points.filter(p => p.kind !== 1).map(p => ({lon: p.lon, lat: p.lat, fine: p.kind === 2, v: shakingAt(p, im, rp)})).filter(c => c.v !== null), sorted = cells.filter(c => !c.fine).map(c => c.v).sort((a, b) => a - b);
  breaks = [...new Set([.08, .25, .45, .65, .82, .94].map(q => +sorted[Math.floor(q * sorted.length)].toPrecision(1)))];
  const all = D.outline.flat(), box = L.latLngBounds(all.map(([x, y]) => [y, x])), xy = (lon, lat) => { const p = L.CRS.EPSG3857.project(L.latLng(lat, lon)); return [p.x / 1000, -p.y / 1000]; };
  const [x0, y0] = xy(box.getWest(), box.getNorth()), [x1, y1] = xy(box.getEast(), box.getSouth());
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("viewBox", `${x0} ${y0} ${x1 - x0} ${y1 - y0}`); svg.setAttribute("preserveAspectRatio", "none");
  const outline = D.outline.map(r => "M" + r.map(([x, y]) => xy(x, y).map(v => v.toFixed(1)).join(" ")).join("L") + "Z").join("");
  const layer = (list, size) => {
  const half = size / 2, paths = RAMP.map(() => ""), add = r => { const [a, b] = xy(r.west - half, r.lat + half), [e, f] = xy(r.east + half, r.lat - half); paths[r.color] += `M${a.toFixed(2)} ${b.toFixed(2)}H${(e + .3).toFixed(2)}V${(f + .3).toFixed(2)}H${a.toFixed(2)}Z`; };
  let run = null;
  for (const c of list.sort((a, b) => a.lat - b.lat || a.lon - b.lon)) { const color = breaks.filter(z => c.v >= z).length;
    if (run && run.lat === c.lat && run.color === color && c.lon - run.east < size * 1.5) run.east = c.lon; else { if (run) add(run); run = {lat: c.lat, west: c.lon, east: c.lon, color}; } }
  if (run) add(run);
  return paths.map((d, i) => d && `<path d="${d}" fill="${RAMP[i]}"/>`).join(""); };
  svg.innerHTML = `<clipPath id="land"><path d="${outline}"/></clipPath><g clip-path="url(#land)" shape-rendering="crispEdges">` + layer(cells.filter(c => !c.fine), D.step) + layer(cells.filter(c => c.fine), D.fineStep) + `</g><path d="${outline}" fill="none" stroke="${SEA}" stroke-width="1.6"/>`;
  shade?.remove(); shade = L.svgOverlay(svg, box, {pane: "shade", opacity: .9, interactive: false}).addTo(map);
}
function drawShade(){
  if (shaded !== `${im} ${rp}`) { shadeMap(); shaded = `${im} ${rp}`; }                                // another place leaves the map as it is
  $("legend").innerHTML = `<b>${esc(measure(im))}, g</b><div class="bar">${RAMP.slice(0, breaks.length + 1).map(c => `<i style="background:${c}"></i>`).join("")}</div><div class="ends">${breaks.map((v, i) => `<span style="left:${100 * (i + 1) / (breaks.length + 1)}%">${num(v)}</span>`).join("")}</div><div class="rows">${esc(t("Return period: {n} years", {n: num(rp)}))}</div>`;
}
function drawMark(){ mark.clearLayers(); for (const [color, weight] of [["#fff", 6], [SEA, 3]]) L.circleMarker([place.lat, place.lon], {pane: "mark", radius: 9, color, weight, fill: false, interactive: false}).addTo(mark); }

/* ---------- charts ---------- */
const H = 270;
const axes = (W, M, xs, ys, xName, yName) => xs.map(([x, s]) => `<line x1="${x}" x2="${x}" y1="${M.t}" y2="${H - M.b}" stroke="#E3EAEB"/><text x="${x}" y="${H - M.b + 16}" text-anchor="middle" fill="${GRAY}">${s}</text>`).join("")
  + ys.map(([y, s]) => `<line x1="${M.l}" x2="${W - M.r}" y1="${y}" y2="${y}" stroke="#E3EAEB"/><text x="${M.l - 6}" y="${y + 4}" text-anchor="end" fill="${GRAY}">${s}</text>`).join("")
  + `<text x="${(M.l + W - M.r) / 2}" y="${H - 4}" text-anchor="middle" fill="${INK}">${esc(xName)}</text><text x="0" y="12" fill="${INK}">${esc(yName)}</text>`;
const path = p => "M" + p.map(q => q.map(v => v.toFixed(1)).join(" ")).join("L");
function chart(id, W, label, body, tip){                   // tip(x) gives [x, html] for the pointer, or nothing
  $(id).innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${body}<line class="cross" y1="22" y2="${H - 40}" stroke="${INK}" stroke-dasharray="3 3" visibility="hidden"/></svg><div class="tip" hidden></div>`;
  const svg = $(id).firstChild, cross = svg.querySelector(".cross"), box = $(id).lastChild, hide = () => { box.hidden = true; cross.setAttribute("visibility", "hidden"); };
  svg.onpointerleave = hide;
  svg.onpointermove = e => { const r = svg.getBoundingClientRect(), got = tip((e.clientX - r.left) * W / r.width); if (!got) { hide(); return; }
    cross.setAttribute("x1", got[0]); cross.setAttribute("x2", got[0]); cross.setAttribute("visibility", "visible"); box.innerHTML = got[1]; box.hidden = false;
    const x = got[0] * r.width / W; box.style.left = Math.max(0, x > r.width / 2 ? x - box.offsetWidth - 12 : x + 12) + "px"; };
}
function drawCurve(){
  const W = Math.max(280, $("curve").clientWidth), M = {l: 52, r: 12, t: 24, b: 40}, p = place.point, lo = -2, hi = Math.log10(3), g = shakingAt(p, im, rp);
  const X = v => M.l + (Math.log10(v) - lo) / (hi - lo) * (W - M.l - M.r), Y = r => M.t - r / 4 * (H - M.t - M.b), line = [];
  for (let i = 0; i <= 120; i++) { const v = 10 ** (lo + (hi - lo) * i / 120), r = rateAt(p, im, v); if (r !== null && r <= 0 && r >= -4) line.push([X(v), Y(r)]); }
  $("curve-title").textContent = t("Hazard curve: {measure}", {measure: measure(im)});
  chart("curve", W, t("The stronger the shaking, the less often it is exceeded. The table below gives the values."),
    axes(W, M, [.01, .03, .1, .3, 1, 3].map(v => [X(v), num(v)]), [0, -1, -2, -3, -4].map(r => [Y(r), num(10 ** r)]), brief(im) + ", g", t("Times a year it is exceeded, on average"))
      + `<path d="${path(line)}" fill="none" stroke="${FAULT}" stroke-width="2.6"/>` + (g && g >= .01 && g <= 3 ? `<path d="M${M.l} ${Y(-Math.log10(rp))}H${X(g)}V${H - M.b}" fill="none" stroke="${INK}" stroke-dasharray="4 3"/><circle cx="${X(g)}" cy="${Y(-Math.log10(rp))}" r="5" fill="${INK}"/>` : ""),
    x => { const v = 10 ** ((x - M.l) / (W - M.l - M.r) * (hi - lo) + lo), r = v >= .01 && v <= 3 ? rateAt(p, im, v) : null; return r === null ? null : [x, `<b>${text(v)} g</b><br>${esc(t("Exceeded about once in {n} years", {n: num(+(10 ** -r).toPrecision(2))}))}`]; });
}
function drawSpectrum(){
  const W = Math.max(280, $("spectrum").clientWidth), M = {l: 40, r: 14, t: 24, b: 40}, p = place.point, show = [...new Set([72, 475, 2475, rp])].sort((a, b) => a - b), rows = show.map(r => D.T.map((_, k) => shakingAt(p, k, r)));
  const top = Math.max(...rows.flat().filter(v => v !== null)) * 1.12, step = [.05, .1, .25, .5, 1, 2].find(s => top / s <= 6) ?? 2;
  const X = s => M.l + Math.sqrt(s / D.T.at(-1)) * (W - M.l - M.r), Y = v => H - M.b - v / top * (H - M.t - M.b), ticks = []; for (let v = 0; v <= top; v += step) ticks.push([Y(v), num(+v.toFixed(2))]);
  let below = Infinity;
  const names = [...show.keys()].reverse().map(i => { const v = rows[i][5]; if (v === null) return ""; const y = Y(v) - 7; below = y; return `<text x="${X(1) + 6}" y="${y}" fill="${INK}"${show[i] === rp ? ' font-weight="700"' : ""} stroke="#fff" stroke-width="3" paint-order="stroke">${esc(years(show[i]))}</text>`; }).join("");
  chart("spectrum", W, t("Shaking at each period of vibration, for several return periods. The table below gives the values."),
    axes(W, M, [0, .2, .5, 1, 2, 3].map(s => [X(s), num(s)]), ticks, t("Period of vibration, s (0 is PGA)"), t("Spectral acceleration, g"))
      + rows.map((a, i) => { const q = a.map((v, k) => v === null ? null : [X(D.T[k]), Y(v)]).filter(Boolean), on = show[i] === rp, c = on ? FAULT : "#8A9DA1"; return `<path d="${path(q)}" fill="none" stroke="${c}" stroke-width="${on ? 2.6 : 1.5}"/>` + q.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${on ? 3.5 : 2.5}" fill="${c}"/>`).join(""); }).join("") + names,
    x => { const k = D.T.reduce((b, s, i) => Math.abs(X(s) - x) < Math.abs(X(D.T[b]) - x) ? i : b, 0); return [X(D.T[k]), `<b>${esc(brief(k))}</b>` + show.map((r, i) => `<br>${esc(years(r))}: ${text(rows[i][k])} g`).join("")]; });
}

/* ---------- the place ---------- */
function drawPlace(){
  const p = place.point, g = shakingAt(p, im, rp);
  $("place-title").textContent = `${place.name || t("{lat} N, {lon} E", {lat: num(place.lat, 3), lon: num(place.lon, 3)})}: ${text(g)} g`;
  $("place-text").textContent = t("{measure}, return period {n} years. Computed at the nearest grid point, {km} km away. Near a large fault, values can change a lot over that distance. Preliminary, not for design.", {measure: measure(im), n: num(rp), km: num(place.km, 0)});
  $("values").innerHTML = `<thead><tr><th>${esc(t("Return period"))}</th>${D.T.map((_, k) => `<th>${esc(brief(k))}</th>`).join("")}</tr></thead><tbody>` + PERIODS.map(r => `<tr${r === rp ? ' aria-current="true"' : ""}><td>${esc(years(r))}</td>${D.T.map((_, k) => `<td>${text(shakingAt(p, k, r))}</td>`).join("")}</tr>`).join("") + "</tbody>";
}
function drawControls(){
  const fill = (id, list, value) => { $(id).innerHTML = list.map(([v, s]) => `<option value="${esc(v)}">${esc(s)}</option>`).join(""); $(id).value = value; };
  fill("city", [["", t("Another place")], ...CITIES.map(c => [c[0], c[0]])], place.name || ""); fill("im", D.T.map((_, k) => [k, measure(k)]), im); fill("rp", PERIODS.map(r => [r, years(r)]), rp);
  $("lat").value = +place.lat.toFixed(3); $("lon").value = +place.lon.toFixed(3);
}
function draw(){
  drawControls(); drawShade(); drawMark(); drawPlace(); drawCurve(); drawSpectrum(); $("method").innerHTML = D.method.map(p => `<p>${esc(t(p))}</p>`).join("");
  const q = new URLSearchParams(location.search); q.set("lat", +place.lat.toFixed(4)); q.set("lon", +place.lon.toFixed(4)); q.set("im", D.T[im]); q.set("rp", rp); history.replaceState(null, "", location.pathname + "?" + q + location.hash);
}
let message = null;
const say = s => { message = s; $("message").hidden = !s; $("message").textContent = s ? t(s) : ""; };
function choose(lat, lon, name){
  let best = null; for (const p of points) { const km = kilometers(lat, lon, p); if (!best || km < best.km) best = {point: p, km}; }
  if (best.km > Math.max(25, D.step * 85)) { say("That place is outside the area computed. Choose one inside Türkiye."); return false; }
  place = {lat, lon, name, ...best}; say(null); draw(); return true;
}
function connect(){
  $("where").onsubmit = e => { e.preventDefault(); const read = id => { const s = $(id).value.trim().replace(",", "."); return s === "" ? NaN : Number(s); }, lat = read("lat"), lon = read("lon");
    if (Number.isFinite(lat) && Number.isFinite(lon)) choose(lat, lon); else say("Enter a latitude and a longitude in degrees."); };
  $("city").onchange = () => { const c = CITIES.find(x => x[0] === $("city").value); if (c) choose(c[1], c[2], c[0]); };
  $("im").onchange = () => { im = +$("im").value; draw(); }; $("rp").onchange = () => { rp = +$("rp").value; draw(); };
  map.on("click", e => choose(e.latlng.lat, e.latlng.lng));
  $("download").onclick = () => { const p = place.point, rows = ["# AnaFay ground-shaking hazard. Preliminary, not for design.", `# mean hazard on rock, Vs30 800 m/s, at the grid point ${p.lat} N, ${p.lon} E, ${place.km.toFixed(1)} km from the place chosen`, "# ESHM20, https://doi.org/10.12686/ESHM20-OQ-INPUT, CC BY 4.0", `# link: ${location.href}`, "measure,level_g,annual_rate_of_exceedance"];
    D.T.forEach((s, k) => D.L[k].forEach((v, i) => rows.push(`${k ? `SA(${s})` : "PGA"},${v},${(10 ** p.h[k][i]).toExponential(3)}`)));
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([rows.join("\n") + "\n"], {type: "text/csv"})); a.download = "anafay_hazard_curves.csv"; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); };
  $("copy").onclick = async () => { let ok = true; try { await navigator.clipboard.writeText(location.href); } catch { ok = false; } $("copied").textContent = t(ok ? "Link copied. It opens this same place." : "Copy the address from the browser's address bar. It opens this same place."); };
  document.addEventListener("languagechange", () => { drawCredits(); $("copied").textContent = ""; draw(); say(message); });
  let width = 0; new ResizeObserver(() => { map.invalidateSize(); if ($("curve").clientWidth !== width) { width = $("curve").clientWidth; drawCurve(); drawSpectrum(); } }).observe($("right"));
}
function drawBase(g){
  const style = {land: {fillColor: "#F6F3EC", fillOpacity: 1, color: "#8FAFB3", weight: 1}, lake: {fillColor: "#CFE3E5", fillOpacity: 1, color: "#8FAFB3", weight: .7}, border: {color: "#94A3A5", weight: 1.2, dashArray: "5 4", fill: false}};
  L.geoJSON(g, {pane: "base", interactive: false, renderer: L.svg({pane: "base", padding: .5}), filter: f => f.properties.kind !== "city", style: f => style[f.properties.kind]}).addTo(plain);
  for (const f of g.features.filter(f => f.properties.kind === "city")) L.marker([f.geometry.coordinates[1], f.geometry.coordinates[0]], {interactive: false, keyboard: false, icon: L.divIcon({className: "city", html: esc(f.properties.name), iconSize: null, iconAnchor: [3, 10]})}).addTo(plain);
}
/* The packed curves, written by repro/pack.py: lon and lat x 100 (16 bit), the kind of point (0 regular grid, 1 extra and not drawn, 2 finer grid), then for each measure and level the step down from the level before, x 100 */
async function unpack(meta, r){
  let buffer = await r.arrayBuffer(); const head = new Uint8Array(buffer, 0, 2);
  if (head[0] === 31 && head[1] === 139) buffer = await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();      // some servers unpack it themselves
  const n = meta.n, levels = meta.L[0].length, view = new DataView(buffer), steps = new Uint8Array(buffer, 5 * n);
  if (steps.length !== n * meta.T.length * levels) throw new Error("hazard.bin.gz has the wrong length");
  return Array.from({length: n}, (_, i) => ({lon: view.getInt16(2 * i, true) / 100, lat: view.getInt16(2 * (n + i), true) / 100, kind: view.getUint8(4 * n + i),
    h: meta.T.map((_, m) => { let v = 100; return Array.from({length: levels}, (_, k) => (v -= steps[(m * levels + k) * n + i]) / 100); })}));
}
const get = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r; }), load = u => get(u).then(r => r.json());
Promise.all([load("data/hazard-meta.json"), get("data/hazard.bin.gz"), load("../data/basemap/region.geojson")]).then(async ([meta, packed, base]) => {
  D = meta; points = await unpack(meta, packed); drawBase(base); drawCredits();
  const q = new URLSearchParams(location.search), value = k => q.get(k) ? Number(q.get(k)) : NaN; im = Math.max(0, D.T.indexOf(value("im"))); if (PERIODS.includes(value("rp"))) rp = value("rp");
  const asked = Number.isFinite(value("lat")) && Number.isFinite(value("lon")), city = CITIES.find(c => c[1] === value("lat") && c[2] === value("lon"));
  if (!(asked && choose(value("lat"), value("lon"), city?.[0]))) { choose(CITIES[0][1], CITIES[0][2], CITIES[0][0]); if (q.has("lat") || q.has("lon")) say("The link did not lead to a place inside Türkiye, so İstanbul is shown."); }
  connect(); window.TEHLIKE = {data: D, points, shakingAt, get place() { return place; }};
}).catch(err => { console.error(err); $("load-error").hidden = false; });
})();
