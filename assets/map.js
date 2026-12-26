"use strict";
/* The map page. Three parts: earthquakes (Katalog), faults (Fay), and what lies near a chosen point. */
const REGION = {west: 25, east: 46, south: 35, north: 43};       // keep equal to tools/region.py
const SNAPSHOT_END = "2026-12-26";                               // the catalog file covers events before this date
const MIN_MAG = 4.5;
const USGS = "https://earthquake.usgs.gov/fdsnws/event/1/query";
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num = n => Number(n).toLocaleString("en-US");
const range = (a, b, unit = "") => (a === b ? `${a}` : `${a} to ${b}`) + unit;

/* ---------- map and base map ---------- */
const map = L.map("map", {preferCanvas: true, minZoom: 4, zoomSnap: 0.25, maxBounds: [[27, 12], [50, 60]]});
map.fitBounds([[35.4, 25.6], [42.4, 45]]);
map.createPane("base").style.zIndex = 150;
map.createPane("faults").style.zIndex = 410;
map.createPane("quakes").style.zIndex = 420;
const paneRenderer = pane => L.canvas({pane, tolerance: 4});
const faultCanvas = paneRenderer("faults"), quakeCanvas = paneRenderer("quakes");
const plain = L.layerGroup([], {attribution: 'Base map: <a href="https://www.naturalearthdata.com/">Natural Earth</a>'}).addTo(map);
map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
const osm = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'});
L.control.layers({"Plain": plain, "OpenStreetMap": osm}, null, {position: "topright"}).addTo(map);
L.control.scale({imperial: false}).addTo(map);

function drawBase(g) {
  const style = {land: {fillColor: "#F6F3EC", fillOpacity: 1, color: "#8FAFB3", weight: 1},
                 lake: {fillColor: "#CFE3E5", fillOpacity: 1, color: "#8FAFB3", weight: .7},
                 border: {color: "#94A3A5", weight: 1.2, dashArray: "5 4", fill: false}};
  const renderer = L.svg({pane: "base", padding: .5});
  L.geoJSON(g, {pane: "base", interactive: false, renderer, filter: f => f.properties.kind !== "city",
    style: f => style[f.properties.kind]}).addTo(plain);
  const cities = g.features.filter(f => f.properties.kind === "city").sort((a, b) => b.properties.population - a.properties.population);
  const layer = L.layerGroup().addTo(plain);
  const label = () => { layer.clearLayers();
    const n = map.getZoom() < 5 ? 3 : map.getZoom() < 6 ? 6 : map.getZoom() < 7 ? 13 : cities.length;
    cities.slice(0, n).forEach(f => { const [x, y] = f.geometry.coordinates;
      L.marker([y, x], {interactive: false, keyboard: false, icon: L.divIcon({className: "city", html: esc(f.properties.name), iconSize: null, iconAnchor: [3, 10]})}).addTo(layer); });
  };
  map.on("zoomend", label); label();
}

/* ---------- shared: reading number boxes ---------- */
function readRange(lo, hi) {                  // an empty box means no limit; returns null when the pair makes no sense
  const v = [lo, hi].map(id => $(id).value.trim() === "" ? null : Number($(id).value));
  const bad = v.some(x => x !== null && !Number.isFinite(x)) || (v[0] !== null && v[1] !== null && v[0] > v[1]);
  [lo, hi].forEach(id => $(id).setAttribute("aria-invalid", bad));
  return bad ? null : [v[0] ?? -Infinity, v[1] ?? Infinity];
}
function download(name, type, text) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], {type}));
  a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

/* ---------- Katalog: earthquakes ---------- */
let quakes = [], quakesShown = [];
const quakeLayer = L.layerGroup([], {attribution: 'Earthquakes: <a href="https://earthquake.usgs.gov/">USGS</a>'}).addTo(map);
const DEPTHS = [[35, "#0E7C86", "Shallower than 35 km"], [70, "#7A55B5", "35 to 70 km"], [Infinity, "#2B2350", "70 km or deeper"]];
const radius = m => 2 * 1.75 ** (m - 4.5) * Math.min(1, Math.max(.45, .45 + (map.getZoom() - 4.5) * .37));      // smaller when zoomed out
map.on("zoomend", () => quakeLayer.eachLayer(c => c.setRadius(radius(c.mag))));

function parseCSV(text) {                     // quoted fields may hold commas and doubled quotes
  const rows = []; let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (quoted) { if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; } else field += c; }
    else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field.replace(/\r$/, "")); rows.push(row); row = []; field = ""; }
    else field += c; }
  if (field || row.length) { row.push(field); rows.push(row); }
  const head = rows.shift();
  return rows.map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}
const toQuake = r => ({id: r.id, time: r.time, lat: +r.latitude, lon: +r.longitude, depth: r.depth === "" ? null : +r.depth,
  mag: +r.mag, magType: r.magType, place: r.place, year: +r.time.slice(0, 4)});
const quakePopup = q => `<div class="pop"><b>Magnitude ${q.mag}</b>${esc(q.place)}<table>
  <tr><td>Time</td><td>${esc(q.time.slice(0, 16).replace("T", " "))} UTC</td></tr>
  <tr><td>Depth</td><td>${q.depth === null ? "not given" : q.depth + " km"}</td></tr>
  <tr><td>Magnitude type</td><td>${esc(q.magType || "not given")}</td></tr></table>
  <a href="https://earthquake.usgs.gov/earthquakes/eventpage/${encodeURIComponent(q.id)}" target="_blank" rel="noopener">USGS event page</a></div>`;

function applyQuakes() {
  const m = readRange("q-mag-min", "q-mag-max"), y = readRange("q-year-min", "q-year-max"), d = readRange("q-depth-min", "q-depth-max");
  $("q-error").hidden = !!(m && y && d);
  if (!(m && y && d)) return;
  const anyDepth = d[0] === -Infinity && d[1] === Infinity;
  quakesShown = quakes.filter(q => q.mag >= m[0] && q.mag <= m[1] && q.year >= y[0] && q.year <= y[1]
    && (anyDepth || (q.depth !== null && q.depth >= d[0] && q.depth <= d[1])));
  quakeLayer.clearLayers();
  [...quakesShown].sort((a, b) => b.mag - a.mag).forEach(q => {
    const color = DEPTHS.find(b => (q.depth ?? 0) < b[0])[1];
    const c = L.circleMarker([q.lat, q.lon], {renderer: quakeCanvas, pane: "quakes", radius: radius(q.mag), color, weight: 1, opacity: .85, fillColor: color, fillOpacity: .22})
      .bindPopup(() => quakePopup(q)).addTo(quakeLayer);
    c.mag = q.mag;
  });
  $("q-count").innerHTML = `<strong>${num(quakesShown.length)}</strong> of ${num(quakes.length)} earthquakes`;
  $("tab-quakes-n").textContent = num(quakesShown.length) + " earthquakes";
  drawDecades(); drawLargest();
}
function drawDecades() {
  const svg = $("decades"), W = svg.clientWidth || 330, H = 128, B = 20, T = 16;
  const from = 1900, n = 13, counts = Array(n).fill(0);
  quakesShown.forEach(q => counts[Math.floor((q.year - from) / 10)]++);
  const top = Math.max(1, ...counts), bw = W / n;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.innerHTML = counts.map((c, i) => { const h = (H - B - T) * c / top, x = i * bw;
    return `<rect x="${x + 1.5}" y="${H - B - h}" width="${bw - 3}" height="${h}" fill="#0E7C86"/>`
      + (c ? `<text x="${x + bw / 2}" y="${H - B - h - 4}" text-anchor="middle" fill="#51676C" font-size="11">${c}</text>` : "")
      + (i % 2 ? "" : `<text x="${i === 0 ? 0 : i === n - 1 ? W : x + bw / 2}" y="${H - 5}" text-anchor="${i === 0 ? "start" : i === n - 1 ? "end" : "middle"}" fill="#14262A">${from + i * 10}s</text>`); }).join("")
    + `<line x1="0" x2="${W}" y1="${H - B + .5}" y2="${H - B + .5}" stroke="#14262A"/>`;
  svg.setAttribute("aria-label", "Earthquakes shown, by decade: " + counts.map((c, i) => `${from + i * 10}s ${c}`).join(", "));
}
function drawLargest() {
  const list = [...quakesShown].sort((a, b) => b.mag - a.mag).slice(0, 6);
  $("q-largest").innerHTML = list.map((q, i) => `<tr><td><button class="link" data-i="${i}">${esc(q.place)}</button><br><span class="fine">${q.time.slice(0, 10)}</span></td><td>M ${q.mag}</td></tr>`).join("");
  $("q-largest").querySelectorAll("button").forEach(b => b.onclick = () => { const q = list[b.dataset.i];
    $("q-show").checked = true; quakeLayer.addTo(map); map.setView([q.lat, q.lon], 8); L.popup().setLatLng([q.lat, q.lon]).setContent(quakePopup(q)).openOn(map); });
}
async function addRecent() {                  // events after the file was made come from USGS as the page opens
  const url = `${USGS}?format=csv&eventtype=earthquake&starttime=${SNAPSHOT_END}&minmagnitude=${MIN_MAG}&minlatitude=${REGION.south}&maxlatitude=${REGION.north}&minlongitude=${REGION.west}&maxlongitude=${REGION.east}&orderby=time-asc`;
  try {
    const r = await fetch(url, {signal: AbortSignal.timeout(20000)});
    if (!r.ok) throw new Error(r.status);
    const have = new Set(quakes.map(q => q.id));
    const fresh = parseCSV(await r.text()).map(toQuake).filter(q => q.id && !have.has(q.id));
    quakes = quakes.concat(fresh);
    $("q-live").textContent = fresh.length ? `Up to date: ${fresh.length} earthquake${fresh.length > 1 ? "s" : ""} since ${SNAPSHOT_END} added from USGS just now.`
      : `Up to date: USGS lists none since ${SNAPSHOT_END}.`;
    if (fresh.length) { applyQuakes(); drawSite(); }
  } catch { $("q-live").textContent = `The list ends on ${SNAPSHOT_END}. USGS could not be reached for later earthquakes.`; }
}
const csvField = v => /[",\n]/.test(v ?? "") ? `"${String(v).replace(/"/g, '""')}"` : v ?? "";
$("q-download").onclick = () => download("anafay_earthquakes.csv", "text/csv", "time,latitude,longitude,depth_km,magnitude,magnitude_type,usgs_id,place\n"
  + quakesShown.map(q => [q.time, q.lat, q.lon, q.depth, q.mag, q.magType, q.id, q.place].map(csvField).join(",")).join("\n") + "\n");

/* ---------- Fay: faults ---------- */
let faults = [], faultsShown = [];
const faultLayer = L.layerGroup([], {attribution: 'Faults: <a href="https://doi.org/10.12686/ESHM20-MAIN-DATASETS">ESHM20</a>, CC BY 4.0'}).addTo(map);
const SLIP = [[1, "#D59A7D", 1.8, "Less than 1"], [5, "#D9602F", 2.6, "1 to 5"], [10, "#A8280F", 3.8, "5 to 10"], [Infinity, "#5A0D0A", 5.2, "10 or more"]];
const slipBin = p => SLIP.find(b => p.slip_rate_mean_mm_yr < b[0]);
const STYLE_NAMES = {"right-lateral": "Right-lateral strike-slip", "left-lateral": "Left-lateral strike-slip", normal: "Normal", reverse: "Reverse"};
const DATASETS = {TURFSM2020_D05: "Türkiye fault-source set (TURFSM2020)", "GreDaSS_2.0_D05": "Greek Database of Seismogenic Sources (GreDaSS)", EDSFTOP001_D05: "European Database of Seismogenic Faults (EDSF)"};
const r1 = x => +x.toFixed(1), r2 = x => +x.toFixed(2);
const faultPopup = p => `<div class="pop"><b>Fault ${esc(p.id)}</b>${STYLE_NAMES[p.style]}<table>
  <tr><td>Slip rate</td><td>${range(r2(p.slip_rate_min_mm_yr), r2(p.slip_rate_max_mm_yr), " mm/yr")}</td></tr>
  <tr><td>Length</td><td>${r1(p.length_km)} km</td></tr>
  <tr><td>Depth</td><td>${range(p.depth_top_km, p.depth_bottom_km, " km")}</td></tr>
  <tr><td>Dip</td><td>${range(p.dip_min, p.dip_max, "°")}</td></tr>
  <tr><td>Rake</td><td>${range(p.rake_min, p.rake_max, "°")}</td></tr>
  <tr><td>From</td><td>${esc(DATASETS[p.source_dataset] || p.source_dataset)}</td></tr></table></div>`;

function applyFaults() {
  const s = readRange("f-slip-min", "f-slip-max"), l = readRange("f-len-min", "f-len-max");
  $("f-error").hidden = !!(s && l);
  if (!(s && l)) return;
  const styles = new Set([...document.querySelectorAll("[name=f-style]:checked")].map(b => b.value));
  faultsShown = faults.filter(({properties: p}) => styles.has(p.style) && p.slip_rate_mean_mm_yr >= s[0] && p.slip_rate_mean_mm_yr <= s[1]
    && p.length_km >= l[0] && p.length_km <= l[1]);
  faultLayer.clearLayers();
  [...faultsShown].sort((a, b) => a.properties.slip_rate_mean_mm_yr - b.properties.slip_rate_mean_mm_yr).forEach(f => {
    const b = slipBin(f.properties);
    L.polyline(f.geometry.coordinates.map(([x, y]) => [y, x]), {renderer: faultCanvas, pane: "faults", color: b[1], weight: b[2], opacity: .95})
      .bindPopup(() => faultPopup(f.properties)).addTo(faultLayer);
  });
  $("f-count").innerHTML = `<strong>${num(faultsShown.length)}</strong> of ${num(faults.length)} faults`;
  $("tab-faults-n").textContent = num(faultsShown.length) + " faults";
}
$("f-download").onclick = () => download("anafay_faults.geojson", "application/geo+json", JSON.stringify({type: "FeatureCollection",
  source: "Danciu et al. (2021), Main Datasets of the 2020 Update of the European Seismic Hazard Model (ESHM20), https://doi.org/10.12686/ESHM20-MAIN-DATASETS, CC BY 4.0. Selection and renamed attributes by AnaFay. For Türkiye, ESHM20 cites MTA's active fault database among its sources: Emre et al. (2018), Active fault database of Turkey, https://doi.org/10.1007/s10518-016-0041-2",
  features: faultsShown}));

/* ---------- near a point ---------- */
let site = null;
const siteLayer = L.layerGroup().addTo(map);
const R = 6371.0088, rad = Math.PI / 180;
function kmBetween(a, b) {                    // great circle, points as [lat, lon]
  const s = Math.sin((b[0] - a[0]) * rad / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin((b[1] - a[1]) * rad / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
function kmToLine(p, coords) {                // nearest point of each segment on a plane centred on p, then the great circle to it
  const kx = Math.cos(p[0] * rad); let best = Infinity;
  for (let i = 1; i < coords.length; i++) {
    const ax = (coords[i - 1][0] - p[1]) * kx, ay = coords[i - 1][1] - p[0], dx = (coords[i][0] - p[1]) * kx - ax, dy = coords[i][1] - p[0] - ay;
    const len = dx * dx + dy * dy, t = len ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / len)) : 0;
    best = Math.min(best, kmBetween(p, [p[0] + ay + t * dy, p[1] + (ax + t * dx) / kx]));
  }
  return best;
}
function nearSite(p, within) {
  return {
    faults: faults.map(f => ({p: f.properties, km: kmToLine(p, f.geometry.coordinates)})).filter(f => f.km <= within).sort((a, b) => a.km - b.km),
    quakes: quakes.map(q => ({q, km: kmBetween(p, [q.lat, q.lon])})).filter(x => x.km <= within).sort((a, b) => b.q.mag - a.q.mag || a.km - b.km)};
}
function setSite(lat, lon, move) {
  if (!(lat >= REGION.south && lat <= REGION.north && lon >= REGION.west && lon <= REGION.east)) {
    $("s-error").hidden = false; return false; }
  $("s-error").hidden = true;
  site = [+lat.toFixed(4), +lon.toFixed(4)];
  $("s-lat").value = site[0]; $("s-lon").value = site[1];
  drawSite();
  if (move) map.fitBounds(L.latLng(site).toBounds(2400 * $("s-within").value));
  return true;
}
function drawSite() {
  siteLayer.clearLayers();
  $("s-out").hidden = !site;
  if (!site) return;
  const within = +$("s-within").value, near = nearSite(site, within);
  L.circle(site, {radius: within * 1000, color: "#14262A", weight: 1.5, dashArray: "6 5", fill: false, interactive: false}).addTo(siteLayer);
  L.circleMarker(site, {radius: 7, color: "#fff", weight: 2.5, fillColor: "#14262A", fillOpacity: 1, interactive: false, pane: "quakes", renderer: quakeCanvas}).addTo(siteLayer);
  $("s-faults-n").textContent = `${num(near.faults.length)} fault${near.faults.length === 1 ? "" : "s"} within ${within} km`;
  $("s-faults").innerHTML = near.faults.slice(0, 6).map(({p, km}) => `<tr><td>${esc(p.id)}<br><span class="fine">${STYLE_NAMES[p.style]}</span></td><td>${range(r2(p.slip_rate_min_mm_yr), r2(p.slip_rate_max_mm_yr))}</td><td>${km.toFixed(1)} km</td></tr>`).join("");
  $("s-faults-t").hidden = !near.faults.length;
  $("s-quakes-n").textContent = `${num(near.quakes.length)} earthquake${near.quakes.length === 1 ? "" : "s"} within ${within} km`;
  $("s-quakes").innerHTML = near.quakes.slice(0, 6).map(({q, km}) => `<tr><td>${esc(q.place)}<br><span class="fine">${q.time.slice(0, 10)}</span></td><td>${q.mag}</td><td>${km.toFixed(1)} km</td></tr>`).join("");
  $("s-quakes-t").hidden = !near.quakes.length;
  $("tab-site-n").textContent = `${site[0].toFixed(2)}, ${site[1].toFixed(2)}`;
}
map.on("click", e => { if (current === "site") setSite(e.latlng.lat, e.latlng.lng); });
$("site-form").onsubmit = e => { e.preventDefault();
  const v = ["s-lat", "s-lon"].map(id => $(id).value.trim() === "" ? NaN : Number($(id).value)); setSite(v[0], v[1], true); };
$("s-within").onchange = drawSite;

/* ---------- the three parts ---------- */
const TABS = ["quakes", "faults", "site"], HASH = {quakes: "earthquakes", faults: "faults", site: "site"};
let current = "quakes";
function openTab(t, keepHash) {
  current = t;
  TABS.forEach(x => { $("tab-" + x).setAttribute("aria-selected", x === t); $("tab-" + x).tabIndex = x === t ? 0 : -1; $("part-" + x).hidden = x !== t; });
  map.getContainer().classList.toggle("picking", t === "site");
  map.closePopup();
  document.querySelectorAll(".mods nav a").forEach(a => a.toggleAttribute("aria-current", t !== "site" && a.hash === "#" + HASH[t]));
  if (!keepHash) history.replaceState(null, "", "#" + HASH[t]);
  if (t === "quakes" && quakes.length) drawDecades();
}
TABS.forEach((t, i) => { $("tab-" + t).onclick = () => openTab(t);
  $("tab-" + t).onkeydown = e => { const step = {ArrowRight: 1, ArrowLeft: 2}[e.key]; if (step) { const n = TABS[(i + step) % 3]; openTab(n); $("tab-" + n).focus(); } }; });
const fromHash = () => { const t = TABS.find(x => "#" + HASH[x] === location.hash); if (t) openTab(t, true); };
addEventListener("hashchange", fromHash);
// a popup would take the click meant for choosing a point
map.on("popupopen", e => { if (current === "site") map.closePopup(e.popup); });
document.querySelectorAll("#part-quakes input[type=number]").forEach(i => i.oninput = applyQuakes);
document.querySelectorAll("#part-faults input:not(#f-show)").forEach(i => i.oninput = applyFaults);
$("q-reset").onclick = () => { document.querySelectorAll("#part-quakes input[type=number]").forEach(i => i.value = i.defaultValue); applyQuakes(); };
$("f-reset").onclick = () => { document.querySelectorAll("#part-faults input[type=number]").forEach(i => i.value = ""); document.querySelectorAll("[name=f-style]").forEach(b => b.checked = true); applyFaults(); };
$("q-show").onchange = e => e.target.checked ? quakeLayer.addTo(map) : quakeLayer.remove();
$("f-show").onchange = e => e.target.checked ? faultLayer.addTo(map) : faultLayer.remove();
$("q-key").innerHTML = DEPTHS.map(d => `<li><svg width="18" height="18"><circle cx="9" cy="9" r="7" fill="${d[1]}" fill-opacity=".25" stroke="${d[1]}" stroke-width="1.5"/></svg>${d[2]}</li>`).join("");
$("f-key").innerHTML = SLIP.map(b => `<li><svg width="34" height="10"><line x1="1" x2="33" y1="5" y2="5" stroke="${b[1]}" stroke-width="${b[2]}"/></svg>${b[3]}</li>`).join("");
new ResizeObserver(() => { if (quakes.length && current === "quakes") drawDecades(); }).observe($("panel"));

const get = (url, kind) => fetch(url).then(r => { if (!r.ok) throw new Error(url); return r[kind](); });
openTab("quakes", true); fromHash();
if (current === "faults") { $("q-show").checked = false; quakeLayer.remove(); }       // opened for the faults: keep them clear
Promise.all([get("data/basemap/region.geojson", "json"), get("data/faults/eshm20_faults.geojson", "json"), get("data/catalog/usgs_m45.csv", "text")]).then(([base, f, q]) => {
  drawBase(base);
  faults = f.features; quakes = parseCSV(q).map(toQuake);
  applyFaults(); applyQuakes();
  const u = new URLSearchParams(location.search);
  if (u.has("lat") && u.has("lon")) { openTab("site"); setSite(Number(u.get("lat")), Number(u.get("lon")), true); }
  addRecent();
}).catch(e => { $("load-error").hidden = false; console.error(e); });
