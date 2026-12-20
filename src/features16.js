// ===== State lake maps, part 2: fixes from live testing + contour lines the app can read. Minnesota's metro server
// needs a login, so use the state's open data server; North Dakota's newer cache errors, so use the original.
// Michigan and Indiana publish contour LINES with depths, so the app draws them itself and the hot spot finder
// reads them for lake drop-offs and deep holes. =====
STATE_LAKES.MI.src = [{ fs: 'https://services3.arcgis.com/Jdnp1TjADvSDxMAX/ArcGIS/rest/services/DNRHydrologyOPENDATA/FeatureServer/1', depth: 'MinDepth', lake: 'Name', name: 'Michigan DNR inland lake contours' }];
STATE_LAKES.FL.src = [{ fs: 'https://gis.myfwc.com/hosting/rest/services/Open_Data/Bathymetry_of_Select_Lakes_in_Florida/MapServer/3', depth: 'DEPTHF', name: 'FWC — 1 ft contours, select lakes' }, { fs: 'https://gis.waterinstitute.usf.edu/arcgis/rest/services/Maps/Bathymetry/MapServer/0', depth: 'DBS_DEPTH', lake: 'WATERBODYNAME', name: 'USF Water Atlas — 1 ft contours' }];
STATE_LAKES.MN.src = [{ fs: 'https://enterprise.gisdata.mn.gov/aghost/rest/services/us_mn_state_dnr/water_lake_bathymetry/MapServer/0', depth: 'abs_depth', lake: 'lake_name', name: 'MN DNR lake contours' }];
STATE_LAKES.ND.src = [{ fs: 'https://ndgishub.nd.gov/arcgis/rest/services/Applications/GNF_LakeContoursCached/MapServer/0', depth: 'CONTOUR', lake: 'LAKE_NAME', ms: 30000, name: 'ND Game & Fish lake contours' }, { fs: 'https://ndgishub.nd.gov/arcgis/rest/services/Applications/GNF_LakeContoursCached/MapServer/4', depth: 'CONTOUR', lake: 'LAKE_NAME', ms: 30000, name: 'ND Game & Fish — big reservoirs' }];
STATE_LAKES.IL.src = [{ fs: 'https://maps.dnr.illinois.gov/geoservices/rest/services/WaterResources/LakeDepthAndCapacity/MapServer/0', depth: 'CONTOUR', name: 'Illinois DNR lake depth' }];
STATE_LAKES.WA.src = [{ fs: 'https://gis.dnr.wa.gov/site3/rest/services/Aquatics/AQ_Bathymetry/MapServer/0', depth: 'DEPTH_QT_F', name: 'WA Ecology / USGS lake surveys' }];
STATE_LAKES.MT.src = [{ fs: 'https://fwp-gis.mt.gov/arcgis/rest/services/refrnc/hydrography/MapServer/4', depth: 'CONTOUR', lake: 'LAKENAME', name: 'Montana FWP lake bathymetry' }];
STATE_LAKES.KS.src = [{ fs: 'https://services.kars.geoplatform.ku.edu/arcgis/rest/services/WaterResources/BathymetryContour/MapServer/0', depth: 'CONTOUR', noCount: true, name: 'Kansas Biological Survey' }];
STATE_LAKES.IN.src = [{ fs: 'https://gisdata.in.gov/server/rest/services/Hosted/Lake_Bathymetry_RO/FeatureServer/0', depth: 'contour', lake: 'lake_name', name: 'Indiana DNR lake contours' }];

// ---- read contour lines in view (vector sources) ----
var HSV = { key: '', lines: [] };
async function hsVecLines() {
  const m = HS.map; if (!m || m.getZoom() < 12 || hsCfg().water === 'ocean') return [];
  const b = m.getBounds(), env = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].map(v => v.toFixed(4)).join(',');
  const srcs = myStates().flatMap(k => { const L = STATE_LAKES[k], bx = STATE_BOX[k]; if (!L || !L.src || !bx || b.getNorth() < bx[0] || b.getSouth() > bx[2] || b.getEast() < bx[1] || b.getWest() > bx[3]) return []; return L.src.filter(s => s.fs); });
  if (!srcs.length) return [];
  const key = env + srcs.map(s => s.fs).join(); if (HSV.key === key) return HSV.lines;
  const off = m.getZoom() >= 15 ? 0.00002 : m.getZoom() >= 13 ? 0.00006 : 0.00015;
  const all = await Promise.all(srcs.map(s => hsFetch(`${s.fs}/query?where=1%3D1&geometry=${env}&geometryType=esriGeometryEnvelope&inSR=4326&outSR=4326&spatialRel=esriSpatialRelIntersects&outFields=${[s.depth, s.lake].filter(Boolean).join(',')}&returnGeometry=true&maxAllowableOffset=${off}${s.noCount ? '' : '&resultRecordCount=1500'}&f=json`, null, s.ms || 15000)
    .then(r => r.json()).then(j => (j.features || []).map(f => ({ d: Math.abs(Math.round(+f.attributes[s.depth])), lake: (s.lake && f.attributes[s.lake]) || '', paths: (f.geometry || {}).paths || [], src: s.name }))).catch(() => [])));
  HSV.key = key; HSV.lines = all.flat().filter(l => isFinite(l.d) && l.paths.length); return HSV.lines;
}
function hsDrawVec(lines) {
  const m = HS.map; if (!m) return;
  if (!lines.length) return hsLayer('lakevec', null);
  const g = L.layerGroup(), max = Math.max(...lines.map(l => l.d)), labels = [];
  lines.forEach(l => {
    const major = l.d % 10 === 0, ll = l.paths.map(p => p.map(([x, y]) => [y, x]));
    L.polyline(ll, { color: major ? '#5b2b00' : '#8a4b0f', weight: major ? 1.8 : 1, opacity: .9 }).bindTooltip(`${l.lake ? esc(l.lake) + ': ' : ''}${l.d} ft`, { sticky: true }).addTo(g);
    const p = ll[0][Math.floor(ll[0].length / 2)];
    if (p && (major || max <= 20) && !labels.some(q => Math.abs(q[0] - p[0]) < .0015 && Math.abs(q[1] - p[1]) < .0015)) { labels.push(p); L.marker(p, { icon: L.divIcon({ html: `<span class="hsclab">${l.d}</span>`, className: 'mpinwrap', iconSize: [24, 12], iconAnchor: [12, 6] }), interactive: false }).addTo(g); }
  });
  hsLayer('lakevec', g);
}
{ const base = hsStateLakes; hsStateLakes = function () {
    // draw map-image sources (skip the contour-line ones), then the contour lines
    const keep = {}; Object.entries(STATE_LAKES).forEach(([k, L]) => { if (L.src && L.src.some(x => x.fs)) { keep[k] = L.src; L.src = L.src.filter(x => !x.fs); } });
    try { base(); } finally { Object.entries(keep).forEach(([k, v]) => STATE_LAKES[k].src = v); }
    const c = hsCfg(); if (c.show.lakes === false || c.water === 'ocean' || !HS.map || HS.map.getZoom() < 12) return hsLayer('lakevec', null);
    hsVecLines().then(hsDrawVec).catch(() => { });
  }; }

// ---- lake hot spots from contour lines: drop-offs (contours bunched close together) and deep holes ----
function hsVecSpots(lines) {
  if (!lines.length) return [];
  const pts = []; lines.forEach(l => l.paths.forEach(p => p.forEach(([x, y]) => pts.push({ lat: y, lng: x, d: l.d, lake: l.lake }))));
  const out = [];
  // drop-offs: a contour much deeper close by (8 ft in deep lakes, less in shallow ones). Points go into ~60 m grid
  // cells so each one is only compared with its neighbors (fast even with thousands of contour points).
  const maxD = Math.max(...lines.map(l => l.d)), thr = Math.max(3, Math.min(8, Math.round(maxD * .3))), reach = thr < 8 ? 60 : 35;
  const cs = 0.0006, cell = {}, key = (la, lo) => Math.floor(la / cs) + ':' + Math.floor(lo / cs);
  pts.forEach(p => { const k = key(p.lat, p.lng); (cell[k] = cell[k] || []).push(p); });
  const step = Math.max(1, Math.floor(pts.length / 3000));
  for (let i = 0; i < pts.length; i += step) {
    const p = pts[i], ci = Math.floor(p.lat / cs), cj = Math.floor(p.lng / cs); let best = null;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) (cell[(ci + a) + ':' + (cj + b)] || []).forEach(q => {
      if (q.d - p.d < thr) return; const dd = distM(p.lat, p.lng, q.lat, q.lng); if (dd < reach && (!best || q.d - p.d > best.drop)) best = { drop: q.d - p.d, q, dd }; });
    if (best) out.push({ lat: (p.lat + best.q.lat) / 2, lng: (p.lng + best.q.lng) / 2, kind: 'ledge', dlo: p.d, dhi: best.q.d, s: best.drop / Math.max(best.dd, 5), depth: `${p.d}–${best.q.d} ft`, name: p.lake ? `Drop-off: ${p.lake}` : '', info: `Contours from ${p.d} to ${best.q.d} ft within ${Math.round(best.dd * 3.28)} ft — state lake survey` });
  }
  // deep holes: the deepest contour of each lake
  const byLake = {}; lines.forEach(l => { const k = l.lake || '?'; if (!byLake[k] || l.d > byLake[k].d) byLake[k] = l; });
  Object.values(byLake).forEach(l => { const p = l.paths[0]; let la = 0, lo = 0; p.forEach(([x, y]) => { lo += x; la += y; }); la /= p.length; lo /= p.length;
    out.push({ lat: la, lng: lo, kind: 'hole', dlo: l.d - 2, dhi: l.d + 3, s: 1, depth: `${l.d}+ ft`, name: l.lake ? `Deepest water: ${l.lake}` : 'Deep hole', info: 'Deepest mapped contour — state lake survey' }); });
  out.sort((a, b) => b.s - a.s); const keep = [];
  out.slice(0, 3000).forEach(p => { if (keep.length < 14 && !keep.some(k => distM(k.lat, k.lng, p.lat, p.lng) < 150)) keep.push(p); });
  return keep;
}
{ const base = hsOsm; hsOsm = async function (from, water) {
    const [a, v] = await Promise.all([base(from, water).then(x => ({ ok: x }), e => ({ err: e })), water !== 'ocean' ? hsVecLines().then(hsVecSpots).catch(() => []) : []]);
    if (a.err && !v.length) throw a.err;
    return (a.ok || []).concat(v);
  }; }

// ---- conditions at the water you're looking at: with no saved spot within ~25 miles, use a "this water" spot at the
// map center so weather, wind and water temperature come from there (not from your forecast spot hundreds of miles away)
var HSHERE = { spot: null };
{ const base = hsSpot; hsSpot = function () {
    const s = base(); if (!HS.map) return s;
    const c = HS.map.getCenter(); if (s && s.lat != null && distM(c.lat, c.lng, s.lat, s.lng) < 40000) return s;
    const w = hsCfg().water === 'ocean' ? 'inshore' : 'fresh', key = c.lat.toFixed(2) + ',' + c.lng.toFixed(2) + w;
    if (!HSHERE.spot || HSHERE.key !== key) { HSHERE.key = key; HSHERE.spot = { id: 'hs:' + key, name: 'this water', lat: +c.lat.toFixed(2), lng: +c.lng.toFixed(2), water: w }; }
    return HSHERE.spot;
  }; }
{ const base = condAt; condAt = function (sp, t0) {
    if (!sp || !String(sp.id).startsWith('hs:')) return base(sp, t0);
    const a = autoCond(sp, t0); // weather for this exact place (fetches in the background the first time)
    if (!a) { clearTimeout(HSHERE.t); HSHERE.t = setTimeout(() => { HSC.key = ''; if (state.tab === 'hot') hsReheat(true); }, 2500); }
    const out = { pressure: 's', sky: 'partly', clarity: 'stained', wtemp: '', wind: 10, windSrc: 'default' };
    if (a) { ['pressure', 'sky', 'wind', 'windDir'].forEach(k => { if (a[k] != null) out[k] = a[k]; }); if (a.wtemp != null) out.wtemp = a.wtemp; out.windSrc = 'forecast'; }
    return out;
  }; }
// tide-free water has no tide: getDay for a "this water" fresh spot is fine; marine safety doesn't apply on lakes
{ const base = safety; safety = function (sp, t0) { return sp && String(sp.id).startsWith('hs:') && sp.water === 'fresh' ? { f: 1, why: '' } : base(sp, t0); }; }

// NOAA chart overlay: off by default on lakes and rivers (it washes out the state lake maps); ocean keeps its own setting
{ const base = hsCfg; hsCfg = function () { const c = base(); if (c.water !== 'ocean') { const raw = (state.settings.hs || {}).show || {}; c.show.chart = raw.chartLake === true; } return c; }; }
document.addEventListener('change', e => {
  const t = e.target; if (!t.dataset || t.dataset.hsshow !== 'chart' || hsCfg().water === 'ocean') return;
  e.stopImmediatePropagation();
  const raw = { ...((state.settings.hs || {}).show || {}), chartLake: t.checked };
  state.settings.hs = { ...(state.settings.hs || {}), show: raw }; Store.saveSettings(); hsDrawStatic();
}, true);
