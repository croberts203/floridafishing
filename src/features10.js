// ===== Hotspots: a Top Spot–style fishing map. Bottom contours and depth shading, numbered hot spots with GPS
// (degrees + decimal minutes, like the paper maps), structure (ledges, humps, holes, wrecks, reefs, jetties, piers,
// bridges, dams) and your own waypoints, with GPX export for a chartplotter. Not for navigation. =====
var HS = {
  map: null, el: null, layers: {}, grid: null, gridKey: '', list: [], busy: false, msg: '', open: null,
  FROM: [['shore', 'Shore'], ['surf', 'Surf'], ['pier', 'Pier'], ['boat', 'Boat']],
  WATER: [['ocean', 'Ocean & bay'], ['lake', 'Lake'], ['river', 'River']],
};
const HS_DEM = 'https://gis.ngdc.noaa.gov/arcgis/rest/services/DEM_mosaics/DEM_all/ImageServer/getSamples';
const HS_WRECKS = 'https://gis.charttools.noaa.gov/arcgis/rest/services/public_wrecks/Wrecks_And_Obstructions/MapServer/';
const HS_WRECKS2 = 'https://coast.noaa.gov/arcgis/rest/services/OceanReports/WrecksAndObstructions/MapServer/0';
const HS_ENC = 'https://gis.charttools.noaa.gov/arcgis/rest/services/MCS/NOAAChartDisplay/MapServer/exts/MaritimeChartService/MapServer/export';
const HS_OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
// fetch with a time limit so one slow server can't stall the search
function hsFetch(url, opt, ms) { const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms || 15000); return fetch(url, { ...(opt || {}), signal: ac.signal }).finally(() => clearTimeout(t)); }

function hsCfg() {
  const s = state.settings.hs || {};
  const w = (spot() || {}).water;
  return {
    from: s.from || (w === 'surf' ? 'surf' : w === 'offshore' || w === 'nearshore' ? 'boat' : 'shore'),
    water: s.water || (w === 'fresh' || w === 'greatlakes' ? 'lake' : 'ocean'),
    show: { chart: true, contours: true, shade: true, wrecks: true, marinas: true, wpts: true, ...(s.show || {}) },
  };
}
function hsSet(patch) { state.settings.hs = { ...hsCfg(), ...(state.settings.hs || {}), ...patch }; Store.saveSettings(); }
function hsWpts() { return state.settings.wpts || []; }
function hsSaveWpts(list) { state.settings.wpts = list; Store.saveSettings(); }

// ---- coordinates: Top Spot style N 30° 23.456' W 081° 25.678' ----
function ddm(v, pos, neg, w) { const a = Math.abs(v), d = Math.floor(a), m = (a - d) * 60; return `${v >= 0 ? pos : neg} ${String(d).padStart(w, '0')}° ${m.toFixed(3).padStart(6, '0')}'`; }
function gpsText(lat, lng) { return `${ddm(lat, 'N', 'S', 2)}  ${ddm(lng, 'E', 'W', 3)}`; }
const ft = m => m * 3.28084;
function distM(a, b, c, d) { const R = 6371000, r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.sqrt(x * x + y * y) * R; }

// ---- tips by kind of structure (what Top Spot prints beside each numbered spot) ----
const HS_KIND = {
  ledge: { icon: '📉', name: 'Ledge / drop-off', tip: 'Fish hold on the edge of the break, usually on the deep side facing the current. Drift or slow-troll along the contour line; bounce jigs or bottom rigs right down the slope.' },
  hump: { icon: '⛰️', name: 'Hump / rise', tip: 'Current wraps around a hump and bait stacks on the down-current side. Mark the top, then work the slopes and the downstream edge.' },
  hole: { icon: '🕳️', name: 'Hole', tip: 'Deeper water holds fish on low tide, in cold snaps and in midday heat. Work baits along the lip and let them settle to the bottom.' },
  trough: { icon: '🌊', name: 'Slough / trough', tip: 'Deeper water between the bar and the beach. Fish feed in the slough and in cuts through the bar, best on a moving tide — cast to the darker water.' },
  wreck: { icon: '⚓', name: 'Wreck', tip: 'Wrecks hold snapper, grouper, sheepshead, amberjack and bait. Anchor up-current and let baits fall back to the structure; expect to lose some tackle.' },
  obstruction: { icon: '🪨', name: 'Obstruction / fish haven', tip: 'Charted bottom structure — rubble, artificial reef or debris. Fish it like a wreck: up-current anchor, baits on the bottom.' },
  reef: { icon: '🪸', name: 'Reef / hard bottom', tip: 'Hard bottom holds bait and bottom fish. Drift across it first to find where fish are stacked, then anchor on them.' },
  rock: { icon: '🪨', name: 'Rocks', tip: 'Rocky bottom and rock piles hold fish. Work the edges where rock meets sand or mud.' },
  jetty: { icon: '🧱', name: 'Jetty / breakwater', tip: 'Fish the tip and the rocks on a moving tide. Bait washes along the rocks — keep baits close to them.' },
  pier: { icon: '🎣', name: 'Pier', tip: 'Fish the pilings and the shade line. Beyond the breakers for pelagics, down the pilings for sheepshead and drum.' },
  bridge: { icon: '🌉', name: 'Bridge', tip: 'Pilings break the current and make eddies. Fish the up-current side of pilings and the shadow line at night.' },
  dam: { icon: '💧', name: 'Dam / spillway', tip: 'Tailwaters below dams concentrate fish. Fish the current seams and eddies — check release schedules and stay out of restricted zones.' },
  rapids: { icon: '〰️', name: 'Rapids / riffle', tip: 'Fish the seams and the deeper eddies just below the fast water.' },
  point: { icon: '📍', name: 'Point / island', tip: 'Points and islands bend the current and funnel bait. Fish the current side and where it drops into deeper water.' },
  beach: { icon: '🏖️', name: 'Beach', tip: 'Read the surf: look for the darker water of sloughs and the calmer cuts in the bar, and fish the edges on a moving tide.' },
  access: { icon: '🎣', name: 'Fishing access', tip: 'A mapped fishing spot. Check access rules and parking on site.' },
};
// how much each kind matters for the way you're fishing
const HS_WEIGHT = {
  shore: { ledge: 70, hole: 66, hump: 58, trough: 62, jetty: 82, bridge: 78, dam: 84, rapids: 70, point: 74, pier: 60, access: 64, reef: 60, rock: 58, wreck: 30, obstruction: 30, beach: 40 },
  surf: { trough: 88, ledge: 72, hole: 66, jetty: 84, point: 66, beach: 56, pier: 54, access: 50, reef: 58, rock: 58, hump: 46, wreck: 20, obstruction: 20 },
  pier: { pier: 92, jetty: 70, ledge: 56, hole: 54, trough: 52, bridge: 64, access: 56, reef: 40, rock: 40, hump: 36, point: 40, dam: 50, wreck: 15, obstruction: 15, beach: 30 },
  boat: { ledge: 86, hump: 84, wreck: 88, obstruction: 80, reef: 86, rock: 70, hole: 70, trough: 40, jetty: 66, bridge: 64, dam: 60, point: 68, rapids: 50, pier: 30, access: 30, beach: 20 },
};

// ---- view ----
function viewHotspots() {
  loadLeaflet();
  const c = hsCfg(), seg = (k, opts, cur) => `<div class="seg hsseg">${opts.map(([v, l]) => `<button class="${v === cur ? 'on' : ''}" data-hs${k}="${v}">${l}</button>`).join('')}</div>`;
  const sp = spot(); let today = '';
  try { const w = weekCell(sp, midnight(Date.now())); if (w && w.best) today = `Today at <b>${esc(sp.name)}</b>: ${esc(w.best.sp.name)} <b style="color:${scoreColor(w.v)}">${Math.round(w.v)}</b>`; } catch (e) { }
  const chk = (k, l) => `<label class="chk"><input type="checkbox" data-hsshow="${k}"${c.show[k] ? ' checked' : ''}> ${l}</label>`;
  return `<div class="card mapcard"><h2 style="margin:2px 2px 8px">Hot spots</h2>
   <div class="hsrow"><span class="small muted">Fishing from</span>${seg('from', HS.FROM, c.from)}</div>
   <div class="hsrow"><span class="small muted">Water</span>${seg('water', HS.WATER, c.water)}</div>
   <div id="hsNow">${hsNowHtml()}</div>
   <div class="row maptools" style="margin-top:6px">${chk('chart', 'Chart depths')}${chk('contours', 'Contour lines')}${chk('shade', 'Depth shading')}${chk('wrecks', 'Wrecks')}${chk('reefs', 'Artificial reefs')}${chk('habitat', 'Grass & oysters')}${chk('marinas', 'Marinas, ramps & bait')}${chk('wpts', 'Waypoints')}</div>
   <div id="hsSlot">${MAP.failed ? '<div class="small muted" style="padding:20px">The map couldn’t load — check your connection.</div>' : MAP.loaded ? '' : '<div class="small muted" style="padding:20px">Loading map…</div>'}</div>
   <div class="row" style="margin-top:8px;gap:8px"><button class="btn" data-hsfind="1">🔎 Find hot spots in view</button><button class="btn ghost" data-hsme="1" style="flex:0 0 auto;width:auto">📍 Mark my spot</button></div>
   <div class="small muted" id="hsMsg" style="margin-top:6px">${HS.msg || (today ? today + ' · ' : '') + 'Zoom to the water you’ll fish, then tap <b>Find hot spots</b>. Tap anywhere for the depth and to save a waypoint.'}</div></div>
   <div id="hsList">${hsListHtml()}</div>
   ${hsWptCard()}
   <div class="note" style="margin:0 2px 14px">Not for navigation. Depths: NOAA nautical charts and NOAA NCEI depth models — lakes and rivers have depths only where NOAA charts them (Great Lakes, major rivers and reservoirs). Structure: NOAA wrecks &amp; obstructions and © OpenStreetMap. Check closed areas and regulations before you fish.</div>`;
}
function hsListHtml() {
  if (!HS.list.length) return '';
  const x = HS.x, plan = HS.plan, order = HS.list.map((h, i) => i).sort((a, b) => (HS.list[b].heat || 0) - (HS.list[a].heat || 0));
  const top = order.slice(0, 3).filter(i => (HS.list[i].heat || 0) >= 25).map(i => '#' + (i + 1));
  return `<div class="card"><h2>Hot spots at ${fmtT(HS.t)}</h2><div class="small muted" style="margin-bottom:6px">${top.length ? `Hottest now: <b>${top.join(', ')}</b>. ` : 'Nothing is really firing at this time — try the Best time button. '}Ranked for ${esc(HS.FROM.find(z => z[0] === hsCfg().from)[1].toLowerCase())} fishing${plan ? ` for ${esc(plan.sp.name.toLowerCase())}` : ''}. Slide the time and the colors change.</div>
   ${order.map(i => { const h = HS.list[i], k = HS_KIND[h.kind], v = Math.round(h.heat || 0);
    return `<div class="hsitem${HS.open === i ? ' on' : ''}" data-hsopen="${i}"><div class="hsnum" style="background:${heatColor(v)}">${i + 1}</div><div style="flex:1;min-width:0">
      <div class="hrow"><b style="flex:1">${k.icon} ${esc(h.name || k.name)}</b><span class="hsheat" style="color:${heatColor(v)}">${v >= 60 ? '🔥 ' : ''}${v}</span></div>
      <div class="small muted">${h.depth ? esc(h.depth) : ''}${h.fit ? (h.depth ? ' · ' : '') + esc(h.fit) : ''}</div>
      <div class="gps">${gpsText(h.lat, h.lng)}</div>
      ${HS.open === i ? hsDetail(h, x, plan) : ''}
     </div></div>`; }).join('')}</div>`;
}
function hsDetail(h, x, plan) {
  const k = HS_KIND[h.kind], lures = x && plan ? hsLures(x, plan, h) : [];
  return `<div class="small" style="margin-top:6px">${esc(h.note ? h.note + ' ' : '')}${k.tip}</div>
   ${lures.length ? `<div class="hslures"><div class="small"><b>What to throw at ${fmtT(HS.t)}</b>${plan ? ` <span class="muted">(${esc(plan.sp.name.toLowerCase())}, ${plan.a}–${plan.b} ft)</span>` : ''}</div>${lures.map(l => `<div class="small"><b>${esc(l.name)}</b> — ${esc(l.detail)}</div>`).join('')}<div class="cchips" style="margin-top:4px">${hsColorChips(x, plan)}</div></div>` : ''}
   <div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap"><button class="btn sm" data-hswpt="${HS.list.indexOf(h)}">★ Save waypoint</button><button class="btn sm ghost" data-hscopy="${h.lat},${h.lng}">Copy GPS</button><a class="btn sm ghost" href="https://www.google.com/maps/dir/?api=1&destination=${h.lat},${h.lng}" target="_blank" rel="noopener">Navigate</a></div>`;
}
function hsWptCard() {
  const w = hsWpts();
  return `<div class="card"><div class="hrow"><h2 style="flex:1;margin:0">My waypoints${w.length ? ` (${w.length})` : ''}</h2>
     ${w.length ? '<button class="btn sm ghost" data-hsgpx="1">Export GPX</button>' : ''}<label class="btn sm ghost filebtn" style="margin-left:6px">Import<input type="file" accept=".gpx,application/gpx+xml,text/xml" id="hsGpxIn" hidden></label></div>
   ${w.length ? w.slice().reverse().map(p => `<div class="hsitem"><div class="hsnum wp">★</div><div style="flex:1;min-width:0"><b data-hsgo="${esc(p.id)}" style="cursor:pointer">${esc(p.name)}</b>${p.depth ? ` <span class="small muted">· ${esc(p.depth)}</span>` : ''}<div class="gps">${gpsText(p.lat, p.lng)}</div>${p.note ? `<div class="small muted">${esc(p.note)}</div>` : ''}</div>
      <div class="col" style="gap:4px"><button class="btn sm ghost" data-hsgo="${esc(p.id)}">Show</button><button class="btn sm ghost" data-hsdel="${esc(p.id)}">Delete</button></div></div>`).join('')
    : '<div class="small muted" style="margin-top:6px">Save hot spots, or tap the map to drop your own. Export them as GPX to load into a Garmin, Lowrance, Humminbird or Simrad chartplotter.</div>'}</div>`;
}

// ---- map ----
const HSEnc = () => L.TileLayer.extend({
  getTileUrl(c) {
    const R = 20037508.342789244, s = 2 * R / Math.pow(2, c.z), x0 = -R + c.x * s, y1 = R - c.y * s;
    const dp = encodeURIComponent('{"ECDISParameters":{"DynamicParameters":{"Parameter":[{"name":"DisplayDepthUnits","value":2},{"name":"TwoDepthShades","value":2}]}}}');
    return `${HS_ENC}?bbox=${x0},${y1 - s},${x0 + s},${y1}&bboxSR=102100&imageSR=102100&size=256,256&format=png32&transparent=true&display_params=${dp}&f=image`;
  },
});
function mountHotspots() {
  if (!MAP.loaded || !window.L) return;
  const slot = $('#hsSlot'); if (!slot) return;
  if (!HS.el) {
    HS.el = document.createElement('div'); HS.el.id = 'hsmap'; slot.appendChild(HS.el);
    const m = HS.map = L.map(HS.el, { zoomControl: true, attributionControl: true });
    const ocean = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, maxNativeZoom: 13, attribution: 'Esri, GEBCO, NOAA' });
    const sat = L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, maxNativeZoom: 16, attribution: 'USGS The National Map' });
    const topo = L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, maxNativeZoom: 16, attribution: 'USGS The National Map' });
    HS.bases = { 'Fishing chart': ocean, 'Satellite': sat, 'Topo': topo };
    (hsCfg().water === 'ocean' ? ocean : sat).addTo(m);
    L.control.layers(HS.bases, null, { position: 'topright' }).addTo(m);
    L.control.scale({ imperial: true, metric: false }).addTo(m);
    HS.enc = new (HSEnc())('', { maxZoom: 18, opacity: .9, attribution: 'NOAA ENC — not for navigation' });
    m.on('click', e => hsTap(e.latlng.lat, e.latlng.lng));
    m.on('moveend', () => { clearTimeout(HS._mv); HS._mv = setTimeout(() => { hsRefresh(); hsReheat(true); }, 450); });
    const sp = spot(); m.setView(sp && sp.lat != null ? [sp.lat, sp.lng] : [30.33, -81.4], 12);
  } else slot.appendChild(HS.el);
  setTimeout(() => { if (HS.map) { HS.map.invalidateSize(); hsDrawStatic(); hsRefresh(); } }, 50);
}
function hsLayer(k, l) { if (HS.layers[k]) HS.map.removeLayer(HS.layers[k]); HS.layers[k] = l; if (l) l.addTo(HS.map); }
// chart overlay, numbered hot spots and waypoints
function hsDrawStatic() {
  const m = HS.map; if (!m) return; const c = hsCfg();
  if (c.show.chart && !m.hasLayer(HS.enc)) HS.enc.addTo(m); else if (!c.show.chart && m.hasLayer(HS.enc)) m.removeLayer(HS.enc);
  const g = L.layerGroup();
  HS.list.forEach((h, i) => L.marker([h.lat, h.lng], { icon: L.divIcon({ html: `<div class="hsnum map${(h.heat || 0) >= 60 ? ' hot' : ''}" style="background:${heatColor(h.heat || 0)}">${i + 1}</div>`, className: 'mpinwrap', iconSize: [26, 26], iconAnchor: [13, 13] }), zIndexOffset: 500 - i })
    .on('click', ev => { L.DomEvent.stopPropagation(ev); hsOpen(i, false); }).addTo(g));
  hsLayer('hot', g);
  if (c.show.wpts) {
    const w = L.layerGroup();
    hsWpts().forEach(p => L.marker([p.lat, p.lng], { icon: L.divIcon({ html: '<div class="hswp">★</div>', className: 'mpinwrap', iconSize: [22, 22], iconAnchor: [11, 11] }) })
      .bindPopup(`<b>${esc(p.name)}</b>${p.depth ? `<br>${esc(p.depth)}` : ''}<br><span class="gps">${gpsText(p.lat, p.lng)}</span>${p.note ? `<br>${esc(p.note)}` : ''}<br><a href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}" target="_blank" rel="noopener">Navigate</a>`).addTo(w));
    hsLayer('wpts', w);
  } else hsLayer('wpts', null);
}
// re-sample depths for the view (contours + shading) and reload wrecks when the map moves
async function hsRefresh() {
  const m = HS.map; if (!m || state.tab !== 'hot') return; const c = hsCfg();
  if (c.show.wrecks && m.getZoom() >= 10) Promise.all([c.water === 'ocean' || hsInGL() ? hsWrecks().catch(() => []) : [], hsOsm('boat', c.water).catch(() => [])]).then(([a, b]) => a.concat(b.filter(p => /wreck|obstruction|reef|rock/.test(p.kind)).map(p => ({ ...p, name: p.name || HS_KIND[p.kind].name })))).then(list => { if (!hsCfg().show.wrecks) return; const g = L.layerGroup(); list.forEach(w => L.marker([w.lat, w.lng], { icon: L.divIcon({ html: `<div class="hswk">${HS_KIND[w.kind].icon}</div>`, className: 'mpinwrap', iconSize: [22, 22], iconAnchor: [11, 11] }) }).bindPopup(`<b>${esc(w.name)}</b>${w.depth ? `<br>${esc(w.depth)}` : ''}<br><span class="gps">${gpsText(w.lat, w.lng)}</span>`).addTo(g)); hsLayer('wrecks', g); }).catch(() => { });
  else hsLayer('wrecks', null);
  if (c.show.marinas && m.getZoom() >= 10) hsMarinas().then(list => {
    if (!hsCfg().show.marinas || !HS.map) return; const g = L.layerGroup();
    list.forEach(p => L.marker([p.lat, p.lng], { icon: L.divIcon({ html: `<div class="hsmar">${p.icon}</div>`, className: 'mpinwrap', iconSize: [24, 24], iconAnchor: [12, 12] }) })
      .bindPopup(`<b>${esc(p.name)}</b><br><span class="small">${esc(p.what)}${p.fee === 'yes' ? ' · fee' : p.fee === 'no' ? ' · free' : ''}</span>${p.phone ? `<br><a href="tel:${esc(p.phone)}">${esc(p.phone)}</a>` : ''}${p.web ? `<br><a href="${esc(p.web)}" target="_blank" rel="noopener">Website</a>` : ''}${p.vhf ? `<br>VHF ${esc(p.vhf)}` : ''}<br><span class="gps">${gpsText(p.lat, p.lng)}</span><br><a href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}" target="_blank" rel="noopener">Directions</a> · <span class="small muted">© OpenStreetMap</span>`).addTo(g));
    hsLayer('marinas', g);
  }).catch(() => { });
  else hsLayer('marinas', null);
  if (!(c.show.contours || c.show.shade) || m.getZoom() < 9) { hsLayer('contours', null); hsLayer('shade', null); return; }
  try { const g = await hsGrid(); if (g && HS.map) hsDrawDepth(g); } catch (e) { hsLayer('contours', null); hsLayer('shade', null); }
}

// ---- NOAA NCEI depth model: sample a grid over the view ----
// Great Lakes: the depth model gives the lake bottom as an elevation, so measure it down from the lake's surface
const HS_GL = [[42.3, 42.7, -82.95, -82.4, 175.0], [46.4, 49.1, -92.3, -84.3, 183.4], [41.6, 46.1, -88.1, -84.7, 176.4], [43.0, 46.4, -84.8, -79.6, 176.4], [41.3, 42.95, -83.6, -78.8, 174.2], [43.15, 44.3, -79.9, -76.0, 74.8]];
function hsLakeLevel(lat, lng) { const b = HS_GL.find(([s, n, w, e]) => lat >= s && lat <= n && lng >= w && lng <= e); return b ? b[4] : null; }
async function hsSamples1(pts) {
  const body = new URLSearchParams({ geometry: JSON.stringify({ points: pts, spatialReference: { wkid: 4326 } }), geometryType: 'esriGeometryMultipoint', returnFirstValueOnly: 'true', interpolation: 'RSP_BilinearInterpolation', f: 'json' });
  const r = await hsFetch(HS_DEM, { method: 'POST', body }, 20000); if (!r.ok) throw new Error('depth');
  const j = await r.json(); if (!j.samples) throw new Error('depth');
  const out = new Array(pts.length).fill(null);
  j.samples.forEach(s => { const v = parseFloat(s.value); if (isFinite(v) && s.locationId != null) out[s.locationId] = v; });
  return out;
}
async function hsSamples(pts) {
  const parts = []; for (let i = 0; i < pts.length; i += 900) parts.push(pts.slice(i, i + 900));
  const out = (await Promise.all(parts.map(hsSamples1))).flat();
  return out.map((v, i) => { if (v == null || v < 0) return v; const lv = hsLakeLevel(pts[i][1], pts[i][0]); return lv != null ? v - lv : v; });
}
async function hsGrid() {
  const b = HS.map.getBounds(), N = HS.map.getZoom() >= 12 ? 45 : 31, key = N + ':' + [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()].map(v => v.toFixed(4)).join(',');
  if (HS.gridKey === key && HS.grid) return HS.grid;
  const s = b.getSouth(), w = b.getWest(), dy = (b.getNorth() - s) / (N - 1), dx = (b.getEast() - w) / (N - 1), pts = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) pts.push([+(w + j * dx).toFixed(6), +(s + i * dy).toFixed(6)]);
  const cached = lsGet('ff.dem.' + key, null);
  const vals = cached || await hsSamples(pts);
  if (!cached) lsSet('ff.dem.' + key, vals);
  HS.gridKey = key; return HS.grid = { N, s, w, dy, dx, v: vals, mPerCell: distM(s, w, s + dy, w) };
}
const gAt = (g, i, j) => g.v[i * g.N + j];
function hsInGL() { if (!HS.map) return false; const c = HS.map.getCenter(); return hsLakeLevel(c.lat, c.lng) != null; }
const gLL = (g, i, j) => [g.s + i * g.dy, g.w + j * g.dx];
function hsInterval(maxFt) { return maxFt <= 25 ? 2 : maxFt <= 60 ? 5 : maxFt <= 150 ? 10 : maxFt <= 400 ? 20 : maxFt <= 1500 ? 60 : 300; }
function hsDrawDepth(g) {
  const c = hsCfg(), depths = g.v.filter(v => v != null && v < 0).map(v => -ft(v));
  if (depths.length < 8) { hsLayer('contours', null); hsLayer('shade', null); if (c.water !== 'ocean') hsMsg('No depth model here — turn on <b>Chart depths</b> for NOAA-charted lakes and rivers.'); return; }
  const maxFt = Math.max(...depths), step = hsInterval(maxFt);
  if (c.show.shade) { // light-to-deep blue bands, like a fishing map
    const cv = document.createElement('canvas'); cv.width = g.N; cv.height = g.N; const x = cv.getContext('2d'), img = x.createImageData(g.N, g.N);
    for (let i = 0; i < g.N; i++) for (let j = 0; j < g.N; j++) {
      const v = gAt(g, i, j), p = ((g.N - 1 - i) * g.N + j) * 4; if (v == null || v >= 0) { img.data[p + 3] = 0; continue; }
      const t = Math.min(1, Math.floor(-ft(v) / step) * step / Math.max(step, maxFt));
      img.data[p] = 200 - 170 * t; img.data[p + 1] = 235 - 140 * t; img.data[p + 2] = 250 - 70 * t; img.data[p + 3] = 150;
    }
    x.putImageData(img, 0, 0);
    const hb = [[g.s - g.dy / 2, g.w - g.dx / 2], [g.s + (g.N - .5) * g.dy, g.w + (g.N - .5) * g.dx]];
    hsLayer('shade', L.imageOverlay(cv.toDataURL(), hb, { opacity: .55, className: 'hsshade', interactive: false }));
  } else hsLayer('shade', null);
  if (c.show.contours) {
    const lay = L.layerGroup(), labels = [];
    for (let lev = step; lev < maxFt; lev += step) {
      const z = -lev / 3.28084, segs = hsMarch(g, z); if (!segs.length) continue;
      const major = lev % (step * 5) === 0;
      L.polyline(segs, { color: major ? '#7a4a12' : '#9a6a2a', weight: major ? 1.6 : .9, opacity: .85, interactive: false }).addTo(lay);
      const lab = segs[Math.floor(segs.length / 2)][0];
      if (!labels.some(p => Math.abs(p[0] - lab[0]) < g.dy * 3 && Math.abs(p[1] - lab[1]) < g.dx * 3)) { labels.push(lab); L.marker(lab, { icon: L.divIcon({ html: `<span class="hsclab">${lev}</span>`, className: 'mpinwrap', iconSize: [24, 12], iconAnchor: [12, 6] }), interactive: false }).addTo(lay); }
    }
    hsLayer('contours', lay);
  } else hsLayer('contours', null);
}
// marching squares: line segments where the depth model crosses level z
function hsMarch(g, z) {
  const segs = [];
  for (let i = 0; i < g.N - 1; i++) for (let j = 0; j < g.N - 1; j++) {
    const a = gAt(g, i, j), b = gAt(g, i, j + 1), c = gAt(g, i + 1, j + 1), d = gAt(g, i + 1, j);
    if ([a, b, c, d].some(v => v == null)) continue;
    const pts = [], e = (v1, v2, p1, p2) => { if ((v1 < z) !== (v2 < z)) { const t = (z - v1) / (v2 - v1); pts.push([p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t]); } };
    const A = gLL(g, i, j), B = gLL(g, i, j + 1), C = gLL(g, i + 1, j + 1), D = gLL(g, i + 1, j);
    e(a, b, A, B); e(b, c, B, C); e(c, d, C, D); e(d, a, D, A);
    if (pts.length === 2) segs.push(pts); else if (pts.length === 4) { segs.push([pts[0], pts[1]]); segs.push([pts[2], pts[3]]); }
  }
  return segs;
}

// ---- tap: depth here + save a waypoint ----
async function hsTap(lat, lng) {
  const pop = L.popup().setLatLng([lat, lng]).setContent(`<span class="gps">${gpsText(lat, lng)}</span><br><span class="small muted">Checking depth…</span>`).openOn(HS.map);
  let depth = '';
  try { const [v] = await hsSamples([[lng, lat]]); if (v != null && v < 0) depth = `${Math.round(ft(-v))} ft`; else if (v != null && hsCfg().water === 'ocean') depth = 'Land / above sea level'; } catch (e) { }
  HS._tap = { lat, lng, depth: /ft$/.test(depth) ? '~' + depth + ' deep' : '' };
  pop.setContent(`<span class="gps">${gpsText(lat, lng)}</span>${depth ? `<br><b>${/ft$/.test(depth) ? '~' + depth + ' deep' : depth}</b>` : '<br><span class="small muted">No depth model here — see the chart soundings</span>'}<br><button class="btn sm" data-hstapsave="1" style="margin-top:6px">★ Save waypoint</button>`);
}
function hsAddWpt(p) {
  HS._new = p; if (HS.map) HS.map.closePopup();
  $('#sheet').innerHTML = `<div class="in"><div class="hrow"><h2 style="flex:1;margin:0">Save waypoint</h2><button class="btn sm ghost" data-close="1">Close</button></div>
   <div class="gps" style="margin-top:8px">${gpsText(p.lat, p.lng)}</div>${p.depth ? `<div class="small muted">${esc(p.depth)}</div>` : ''}
   <label>Name</label><input id="hsWName" value="${esc(p.name || 'WP ' + (hsWpts().length + 1))}">
   <label>Notes</label><input id="hsWNote" value="${esc(p.note || '')}" placeholder="e.g., reds on the edge, falling tide">
   <button class="btn" data-hswsave="1" style="margin-top:12px">★ Save</button></div>`;
  $('#sheet').classList.add('on');
}
function hsSaveNew() {
  const p = HS._new; if (!p) return;
  hsSaveWpts(hsWpts().concat({ id: 'w' + Date.now().toString(36), name: ($('#hsWName').value || '').trim() || 'Waypoint', lat: +p.lat.toFixed(6), lng: +p.lng.toFixed(6), depth: p.depth || '', note: ($('#hsWNote').value || '').trim(), kind: p.kind || '', ts: Date.now() }));
  HS._new = null; $('#sheet').classList.remove('on'); toast('Waypoint saved'); hsRerender();
}
function hsRerender() { const y = window.scrollY; render(); window.scrollTo(0, y); }
function hsMsg(h) { HS.msg = h; const el = $('#hsMsg'); if (el) el.innerHTML = h; }

// ---- NOAA wrecks & obstructions ----
async function hsWrecks() {
  const b = HS.map.getBounds(), env = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].map(v => v.toFixed(4)).join(','), k = 'ff.wk.' + env;
  const saved = lsGet(k, null); if (saved) return saved;
  const q = id => hsFetch(`${id === 0 ? HS_WRECKS2 : HS_WRECKS + id}/query?where=1%3D1&geometry=${env}&geometryType=esriGeometryEnvelope&inSR=4326&outSR=4326&spatialRel=esriSpatialRelIntersects&outFields=*&returnGeometry=true&resultRecordCount=300&f=json`, null, 10000).then(r => r.json()).then(j => (j.features || []).map(f => ({ a: f.attributes || {}, g: f.geometry || {}, src: id }))).catch(() => []);
  let all = (await Promise.all([11, 12, 6, 7].map(q))).flat(); if (!all.length) all = await q(0); const out = [];
  for (const f of all) {
    const lat = f.g.y, lng = f.g.x; if (lat == null || out.some(o => distM(o.lat, o.lng, lat, lng) < 40)) continue;
    const a = {}; Object.keys(f.a).forEach(x => a[x.toLowerCase()] = f.a[x]);
    const txt = Object.values(a).filter(v => typeof v === 'string').join(' ');
    const name = a.vesslterms || a.vesselterms || a.objnam || a.name || a.vessel_name || '';
    const dep = a.depth ?? a.valsou ?? a.sounding; const d = dep != null && isFinite(+dep) && +dep > 0 ? `${Math.round(+dep * (/meter/i.test(txt) || a.valsou != null ? 3.28084 : 1))} ft over it` : '';
    const kind = f.src >= 10 || (f.src === 0 && /wreck/i.test(a.featuretype || a.feature_type || txt)) ? 'wreck' : 'obstruction';
    out.push({ lat, lng, kind, dtop: d ? parseInt(d) : null, name: (/fish ?haven/i.test(txt) ? 'Fish haven / artificial reef' : name ? 'Wreck: ' + name : HS_KIND[kind].name), depth: d });
  }
  if (out.length) lsSet(k, out); return out;
}

// ---- marinas, boat ramps and fuel docks (OpenStreetMap), cached by ~0.25° tile ----
async function hsMarinas() {
  const b = HS.map.getBounds(), q4 = v => Math.floor(v * 4) / 4, cells = [];
  for (let la = q4(b.getSouth()); la <= b.getNorth(); la += .25) for (let lo = q4(b.getWest()); lo <= b.getEast(); lo += .25) cells.push([la, lo]);
  const one = async ([la, lo]) => {
    const k = `ff.mar2.${la},${lo}`, saved = lsGet(k, null); if (saved && saved.t > Date.now() - 30 * 864e5) return saved.list;
    const bb = `${la},${lo},${la + .25},${lo + .25}`;
    const query = `[out:json][timeout:20];(nwr["leisure"="marina"](${bb});nwr["leisure"="slipway"](${bb});nwr["amenity"="boat_ramp"](${bb});nwr["waterway"="fuel"](${bb});nwr["amenity"="fuel"]["boat"="yes"](${bb});nwr["shop"="fishing"](${bb}););out center tags 200;`;
    const j = await Promise.any(HS_OVERPASS.map(h => hsFetch(h + '?data=' + encodeURIComponent(query), null, 12000).then(r => r.ok ? r.json() : Promise.reject()).then(x => x && Array.isArray(x.elements) && !/error/i.test(x.remark || '') ? x : Promise.reject())));
    const list = j.elements.map(el => {
      const t = el.tags || {}, lat = el.lat ?? (el.center || {}).lat, lng = el.lon ?? (el.center || {}).lon; if (lat == null || t.access === 'private' || t.access === 'no') return null;
      const marina = t.leisure === 'marina', fuel = t.waterway === 'fuel' || t.amenity === 'fuel', shop = t.shop === 'fishing';
      if (shop) return { lat, lng, icon: '🪝', what: 'Bait & tackle', name: t.name || 'Bait & tackle', phone: t.phone || t['contact:phone'] || '', web: /^https?:\/\//.test(t.website || '') ? t.website : '', fee: '', vhf: '' };
      return { lat, lng, icon: marina ? '⚓' : fuel ? '⛽' : '⛵', what: marina ? 'Marina' + (t['seamark:small_craft_facility:category'] || t.fuel ? ' · fuel' : '') : fuel ? 'Marine fuel' : 'Boat ramp', name: t.name || (marina ? 'Marina' : fuel ? 'Marine fuel' : 'Boat ramp'), fee: t.fee, phone: t.phone || t['contact:phone'] || '', web: /^https?:\/\//.test(t.website || t['contact:website'] || '') ? (t.website || t['contact:website']) : '', vhf: t['seamark:radio_station:channel'] || t.vhf || '' };
    }).filter(Boolean);
    lsSet(k, { t: Date.now(), list }); return list;
  };
  const lists = await Promise.all(cells.slice(0, 6).map(c => one(c).catch(() => [])));
  return lists.flat();
}

// ---- OpenStreetMap structure for the way you fish ----
async function hsOsm(from, water) {
  const b = HS.map.getBounds(), bb = [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()].map(v => v.toFixed(4)).join(',');
  const q = [`nwr["leisure"="fishing"](${bb})`, `nwr["man_made"~"^(pier|breakwater|groyne)$"](${bb})`, `nwr["natural"~"^(reef|cape|shoal)$"](${bb})`, `nwr["seamark:type"~"^(wreck|rock|obstruction)$"](${bb})`, `nwr["place"="islet"](${bb})`, `way["man_made"="bridge"](${bb})`];
  if (water !== 'ocean') q.push(`nwr["waterway"~"^(dam|weir|lock_gate|rapids)$"](${bb})`, `nwr["natural"="peninsula"](${bb})`);
  if (from === 'surf') q.push(`way["natural"="beach"](${bb})`);
  const query = `[out:json][timeout:25];(${q.join(';')};);out center tags 250;`, k = 'ff.osm.' + water + from + bb;
  const saved = lsGet(k, null); if (saved && saved.t > Date.now() - 14 * 864e5) return saved.list;
  let j = null;
  // ask the servers at once and take the first good answer (max 12 s)
  try { j = await Promise.any(HS_OVERPASS.map(host => hsFetch(host + '?data=' + encodeURIComponent(query), null, 12000).then(r => r.ok ? r.json() : Promise.reject()).then(x => x && Array.isArray(x.elements) && !/error/i.test(x.remark || '') ? x : Promise.reject()))); } catch (e) { }
  if (!j) throw new Error('osm');
  const list = (j.elements || []).map(el => {
    const t = el.tags || {}, lat = el.lat ?? (el.center || {}).lat, lng = el.lon ?? (el.center || {}).lon; if (lat == null) return null;
    if (t.access === 'private' || t.access === 'no') return null;
    const kind = t.man_made === 'pier' ? 'pier' : /breakwater|groyne/.test(t.man_made || '') ? 'jetty' : t.man_made === 'bridge' ? 'bridge'
      : /dam|weir|lock_gate/.test(t.waterway || '') ? 'dam' : t.waterway === 'rapids' ? 'rapids' : t.natural === 'reef' ? 'reef' : t.natural === 'shoal' ? 'hump'
      : t['seamark:type'] === 'wreck' ? 'wreck' : t['seamark:type'] === 'rock' ? 'rock' : t['seamark:type'] === 'obstruction' ? 'obstruction'
      : t.natural === 'cape' || t.natural === 'peninsula' || t.place === 'islet' ? 'point' : t.natural === 'beach' ? 'beach' : 'access';
    return { lat, lng, kind, name: t.name ? `${HS_KIND[kind].name}: ${t.name}` : '' };
  }).filter(Boolean);
  if (list.length) lsSet(k, { t: Date.now(), list }); return list;
}

// ---- bottom structure from the depth grid: ledges, humps, holes, surf troughs ----
function hsBottom(g, from) {
  const out = [], N = g.N, dist = g.mPerCell;
  const land = (i, j) => { const v = gAt(g, i, j); return v != null && v >= 0; };
  const shoreDist = (i, j) => { for (let r = 1; r <= 8; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const y = i + a, x = j + b; if (y >= 0 && x >= 0 && y < N && x < N && land(y, x)) return r * dist; } return Infinity; };
  const reach = { shore: 250, surf: 250, pier: 400, boat: Infinity }[from];
  for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) {
    const v = gAt(g, i, j); if (v == null || v >= -0.6) continue;
    const nb = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => gAt(g, i + a, j + b)); if (nb.some(x => x == null || x >= 0)) continue;
    const sd = reach === Infinity ? 0 : shoreDist(i, j); if (sd > reach) continue;
    const d = -ft(v), gx = (gAt(g, i, j + 1) - gAt(g, i, j - 1)) / 2, gy = (gAt(g, i + 1, j) - gAt(g, i - 1, j)) / 2;
    const slope = ft(Math.hypot(gx, gy)) / (dist / 30.48); // feet of drop per 100 ft
    const [lat, lng] = gLL(g, i, j), lo = -ft(Math.max(...nb)), hi = -ft(Math.min(...nb));
        if (nb.every(x => x < v) && hi - d >= Math.max(3, d * .12)) out.push({ lat, lng, kind: 'hump', dlo: d, dhi: hi, s: Math.min(1, 2 * (hi - d) / Math.max(d, 5)), depth: `tops ~${Math.round(d)} ft in ${Math.round(hi)} ft` });
    else if (nb.every(x => x > v) && d - lo >= Math.max(3, d * .12)) out.push({ lat, lng, kind: from === 'surf' && sd <= 150 ? 'trough' : 'hole', dlo: lo, dhi: d, s: Math.min(1, 2 * (d - lo) / Math.max(d, 5)), depth: `~${Math.round(d)} ft, ${Math.round(lo)} ft around it` });
    else if (slope >= (d < 30 ? 1.2 : .6)) out.push({ lat, lng, kind: from === 'surf' && sd <= 150 ? 'trough' : 'ledge', dlo: lo, dhi: hi, s: Math.min(1, slope / 6), depth: `${Math.round(lo)}–${Math.round(hi)} ft` });
  }
  // strongest first, then keep them spread out
  out.sort((a, b) => b.s - a.s); const keep = [];
  const cap = { ledge: 6, trough: 6, hump: 6, hole: 5 }, n = {};
  for (const p of out) {
    if (keep.length >= 18 || (n[p.kind] || 0) >= cap[p.kind]) continue;
    if (keep.some(k => distM(k.lat, k.lng, p.lat, p.lng) < dist * (k.kind === p.kind ? 5 : 2.5))) continue;
    keep.push(p); n[p.kind] = (n[p.kind] || 0) + 1;
  }
  return keep;
}

async function hsFind() {
  const m = HS.map; if (!m || HS.busy) return;
  if (m.getZoom() < 10) return hsMsg('Zoom in closer to the water you’ll fish (about 10 miles across or less), then try again.');
  const c = hsCfg(); HS.busy = true; HS.osmDown = false; hsMsg('Reading the bottom and looking for structure…');
  try {
    const [g, osm, wk] = await Promise.all([
      (c.water === 'ocean' || c.from === 'boat' || hsInGL()) ? hsGrid().catch(() => null) : Promise.resolve(null),
      hsOsm(c.from, c.water).catch(() => { HS.osmDown = true; return []; }),
      (c.water === 'ocean' || hsInGL()) && c.from === 'boat' ? hsWrecks().catch(() => []) : Promise.resolve([]),
    ]);
    const bottom = g ? hsBottom(g, c.from) : [], W = HS_WEIGHT[c.from];
    let cands = [...bottom.map(p => ({ ...p, w: (W[p.kind] || 40) + Math.min(20, 20 * p.s) })), ...osm.map(p => ({ ...p, w: W[p.kind] || 30 })), ...wk.map(p => ({ ...p, w: W[p.kind] || 30 }))];
    // structure next to a drop-off or hole is better (Top Spot's best numbers are where two things meet)
    cands.forEach(p => { if (bottom.some(q => q !== p && distM(p.lat, p.lng, q.lat, q.lng) < 300)) p.w += 10; });
    // pick best first, but each repeat of the same kind counts a little less so the list mixes humps, ledges, wrecks, jetties…
    const keep = [], seen = {}, pool = cands.slice();
    while (keep.length < 15 && pool.length) {
      let bi = -1, bv = -1e9;
      pool.forEach((p, i) => { const v = p.w - 9 * (seen[p.kind] || 0); if (v > bv) { bv = v; bi = i; } });
      const p = pool.splice(bi, 1)[0];
      if (keep.some(k => distM(k.lat, k.lng, p.lat, p.lng) < 120)) continue;
      keep.push(p); seen[p.kind] = (seen[p.kind] || 0) + 1;
    }
    // depth at structure that came without one (jetties, piers, wrecks…) from the depth model
    const need = keep.filter(p => p.dhi == null);
    if (need.length && (c.water === 'ocean' || c.from === 'boat' || hsInGL())) {
      try { const v = await hsSamples(need.map(p => [p.lng, p.lat])); need.forEach((p, i) => { if (v[i] != null && v[i] < 0) { const bot = Math.round(ft(-v[i])); p.dhi = bot; p.dlo = p.dtop != null ? Math.min(p.dtop, bot) : Math.max(0, bot - 6); if (!p.depth) p.depth = `~${bot} ft`; } }); } catch (e) { }
    }
    HS.list = keep; HS.open = null; hsPanel();
    if (HS.x) keep.forEach(h => Object.assign(h, hsHeat(h, HS.x, HS.plan)));
    keep.sort((a, b) => (b.heat || 0) - (a.heat || 0));
    if (!keep.length) hsMsg(HS.osmDown ? 'The structure map server is busy right now — try again in a few minutes.' : c.water === 'ocean' ? 'Nothing stood out in this view. Try zooming out a little or moving along the shoreline.' : 'No mapped structure here yet. Turn on <b>Chart depths</b> and tap the map for depths, and drop your own waypoints as you find fish.');
    else { let best = ''; try { const w = weekCell(spot(), midnight(Date.now())); if (w && w.best) best = ` Best bet today: ${esc(w.best.sp.name)}.`; } catch (e) { } hsMsg(`${keep.length} hot spots found — numbered best first.${best}${HS.osmDown ? ' (The piers/jetties/structure server is busy — bottom features only for now. Try again later.)' : ''}`); }
    hsDrawStatic(); $('#hsList').innerHTML = hsListHtml();
    if (window.Stats) Stats.track('hotspots_find');
  } finally { HS.busy = false; }
}
function hsOpen(i, pan) {
  HS.open = HS.open === i && pan ? null : i; $('#hsList').innerHTML = hsListHtml();
  const h = HS.list[i]; if (!h) return;
  if (pan) HS.map.panTo([h.lat, h.lng]); else { const el = document.querySelector(`[data-hsopen="${i}"]`); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
}
function hsGpx() {
  const x = s => String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]);
  const body = hsWpts().map(p => `  <wpt lat="${p.lat}" lon="${p.lng}"><name>${x(p.name)}</name>${p.note || p.depth ? `<desc>${x([p.depth, p.note].filter(Boolean).join(' — '))}</desc>` : ''}<sym>Fishing Area</sym></wpt>`).join('\n');
  const gpx = `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Fish Bite Forecast" xmlns="http://www.topografix.com/GPX/1/1">\n${body}\n</gpx>\n`;
  const file = new File([gpx], 'fishing-waypoints.gpx', { type: 'application/gpx+xml' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file], title: 'Fishing waypoints' }).catch(() => { });
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
}
async function hsImport(f) {
  try {
    const doc = new DOMParser().parseFromString(await f.text(), 'application/xml');
    const pts = [...doc.querySelectorAll('wpt')].map(w => ({ lat: +w.getAttribute('lat'), lng: +w.getAttribute('lon'), name: (w.querySelector('name') || {}).textContent || 'Waypoint', note: (w.querySelector('desc') || w.querySelector('cmt') || {}).textContent || '' })).filter(p => isFinite(p.lat) && isFinite(p.lng));
    if (!pts.length) return toast('No waypoints in that file');
    const have = hsWpts(), add = pts.filter(p => !have.some(h => Math.abs(h.lat - p.lat) < 1e-5 && Math.abs(h.lng - p.lng) < 1e-5)).map((p, i) => ({ id: 'w' + (Date.now() + i).toString(36), ...p, depth: '', ts: Date.now() }));
    hsSaveWpts(have.concat(add)); toast(`${add.length} waypoint${add.length === 1 ? '' : 's'} added`); hsRerender();
    if (add.length && HS.map) HS.map.fitBounds(add.map(p => [p.lat, p.lng]), { padding: [30, 30], maxZoom: 14 });
  } catch (e) { toast('Couldn’t read that GPX file'); }
}

document.addEventListener('click', e => {
  const t = e.target.closest('[data-hsfrom],[data-hswater],[data-hsfind],[data-hsme],[data-hsopen],[data-hswpt],[data-hscopy],[data-hsgo],[data-hsdel],[data-hsgpx],[data-hstapsave],[data-hswsave],[data-hsdelyes]'); if (!t) return;
  const d = t.dataset;
  if (t.tagName === 'A') return;
  e.preventDefault();
  if (d.hsfrom || d.hswater) {
    const prev = hsCfg(); hsSet(d.hsfrom ? { from: d.hsfrom } : { water: d.hswater }); HS.list = []; HS.msg = ''; HS.sp = 'auto';
    if (d.hswater && HS.map && (d.hswater === 'ocean') !== (prev.water === 'ocean')) { Object.values(HS.bases).forEach(l => HS.map.removeLayer(l)); (d.hswater === 'ocean' ? HS.bases['Fishing chart'] : HS.bases['Satellite']).addTo(HS.map); }
    return hsRerender();
  }
  if (d.hsfind) return hsFind();
  if (d.hsme) { hsMsg('Getting a GPS fix…'); return getFix(c => hsMsg(gpsStatus(c))).then(c => { HS.map && HS.map.setView([c.lat, c.lng], Math.max(HS.map.getZoom(), 15)); hsAddWpt({ lat: c.lat, lng: c.lng, name: 'My spot ' + fmtD(Date.now()), note: `GPS ±${c.acc} m` }); hsMsg(''); }).catch(() => hsMsg('Couldn’t get your location — allow location access and try again.')); }
  if (d.hsopen != null && !e.target.closest('button,a')) return hsOpen(+d.hsopen, true);
  if (d.hswpt != null) { const h = HS.list[+d.hswpt]; return h && hsAddWpt({ ...h, name: `#${+d.hswpt + 1} ${h.name || HS_KIND[h.kind].name}`, note: HS_KIND[h.kind].name }); }
  if (d.hstapsave) return HS._tap && hsAddWpt(HS._tap);
  if (d.hscopy) { const [la, lo] = d.hscopy.split(',').map(Number), txt = `${gpsText(la, lo)} (${la.toFixed(5)}, ${lo.toFixed(5)})`; return (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('GPS copied')).catch(() => toast(txt)); }
  if (d.hsgo) { const p = hsWpts().find(x => x.id === d.hsgo); if (p && HS.map) { HS.map.setView([p.lat, p.lng], Math.max(HS.map.getZoom(), 15)); window.scrollTo({ top: 0, behavior: 'smooth' }); } return; }
  if (d.hsdel) { const id = d.hsdel; t.textContent = 'Sure?'; t.classList.add('danger'); t.removeAttribute('data-hsdel'); t.dataset.hsdelyes = id; return; }
  if (d.hsdelyes) { hsSaveWpts(hsWpts().filter(x => x.id !== d.hsdelyes)); return hsRerender(); }
  if (d.hswsave) return hsSaveNew();
  if (d.hsgpx) return hsGpx();
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset && t.dataset.hsshow) { hsSet({ show: { ...hsCfg().show, [t.dataset.hsshow]: t.checked } }); HS.gridKey = ''; hsDrawStatic(); hsRefresh(); return; }
  if (t.id === 'hsGpxIn' && t.files && t.files[0]) hsImport(t.files[0]);
});
