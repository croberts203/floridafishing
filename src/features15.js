// ===== States I fish: pick your states and the Hotspots map loads each state's public lake depth maps for lakes and
// reservoirs (shown as map overlays straight from the state agencies). States without an online service get a link
// to where that state publishes its lake maps. =====
var US_STATES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming' };
// rough state boxes [south, west, north, east] — only used to load a state's layers when the map is over that state
var STATE_BOX = { AL: [30.1, -88.5, 35.1, -84.9], AK: [51, -180, 71.5, -129], AZ: [31.3, -114.9, 37.1, -109], AR: [33, -94.7, 36.5, -89.6], CA: [32.5, -124.5, 42, -114.1], CO: [36.9, -109.1, 41, -102], CT: [40.9, -73.8, 42.1, -71.8], DE: [38.4, -75.8, 39.9, -75], FL: [24.4, -87.7, 31.1, -79.9], GA: [30.3, -85.7, 35, -80.8], HI: [18.9, -160.3, 22.3, -154.8], ID: [41.9, -117.3, 49, -111], IL: [36.9, -91.6, 42.6, -87.4], IN: [37.7, -88.1, 41.8, -84.7], IA: [40.3, -96.7, 43.6, -90.1], KS: [36.9, -102.1, 40.1, -94.5], KY: [36.4, -89.6, 39.2, -81.9], LA: [28.9, -94.1, 33.1, -88.8], ME: [42.9, -71.1, 47.5, -66.9], MD: [37.9, -79.5, 39.8, -75], MA: [41.2, -73.6, 42.9, -69.9], MI: [41.6, -90.5, 48.3, -82.1], MN: [43.4, -97.3, 49.4, -89.4], MS: [30.1, -91.7, 35, -88.1], MO: [35.9, -95.8, 40.7, -89.1], MT: [44.3, -116.1, 49, -104], NE: [39.9, -104.1, 43.1, -95.3], NV: [35, -120, 42, -114], NH: [42.6, -72.6, 45.4, -70.6], NJ: [38.9, -75.6, 41.4, -73.9], NM: [31.3, -109.1, 37, -103], NY: [40.4, -79.8, 45.1, -71.8], NC: [33.8, -84.4, 36.6, -75.4], ND: [45.9, -104.1, 49, -96.5], OH: [38.4, -84.9, 42, -80.5], OK: [33.6, -103.1, 37, -94.4], OR: [41.9, -124.6, 46.3, -116.4], PA: [39.7, -80.6, 42.3, -74.7], RI: [41.1, -71.9, 42.1, -71.1], SC: [32, -83.4, 35.3, -78.5], SD: [42.4, -104.1, 45.95, -96.4], TN: [34.9, -90.4, 36.7, -81.6], TX: [25.8, -106.7, 36.6, -93.5], UT: [36.9, -114.1, 42, -109], VT: [42.7, -73.5, 45.1, -71.4], VA: [36.5, -83.7, 39.5, -75.2], WA: [45.5, -124.8, 49, -116.9], WV: [37.2, -82.7, 40.7, -77.7], WI: [42.4, -92.9, 47.3, -86.2], WY: [41, -111.1, 45, -104] };
// public lake depth map services by state (ArcGIS map services drawn as overlays). show = which layers to draw.
var STATE_LAKES = {
  FL: { src: [{ url: 'https://gis.myfwc.com/hosting/rest/services/Open_Data/Bathymetry_of_Select_Lakes_in_Florida/MapServer', name: 'FWC — 1 ft contours, select lakes' }, { url: 'https://gis.waterinstitute.usf.edu/arcgis/rest/services/Maps/Bathymetry/MapServer', show: '0', name: 'USF Water Atlas — 1 ft contours' }, { url: 'https://ocean.floridamarine.org/arcgis/rest/services/Projects_FWC/WHOML_bathymetryService/MapServer', name: 'FWC lake vegetation surveys' }] },
  MN: { src: [{ url: 'https://arcgis.metc.state.mn.us/server/rest/services/GDRS/DNR_water_lake_bathymetric_contours/MapServer', name: 'MN DNR lake contours' }] },
  MI: { src: [{ url: 'https://arcgis-server.lsa.umich.edu/arcgis/rest/services/IFR/mi_lakemaps_wo_fetch/MapServer', show: '0,1', name: 'MI DNR Institute for Fisheries Research — contours & deep points' }] },
  IN: { src: [{ url: 'https://maps.indiana.edu/arcgis/rest/services/Hydrology/Water_Bodies_Lakes_Bathymetry/MapServer', name: 'Indiana DNR — 164 lakes' }] },
  IL: { src: [{ url: 'https://maps.dnr.illinois.gov/geoservices/rest/services/WaterResources/LakeDepthAndCapacity/MapServer', show: '0', name: 'Illinois DNR lake depth' }] },
  IA: { src: [{ url: 'https://programs.iowadnr.gov/geospatial/rest/services/Recreation/fishing/MapServer', show: '1', name: 'Iowa DNR — selected lakes (zoom in)' }] },
  KS: { src: [{ url: 'https://services.kars.geoplatform.ku.edu/arcgis/rest/services/WaterResources/BathymetryContour/MapServer', name: 'Kansas Biological Survey' }] },
  ND: { src: [{ url: 'https://ndgishub.nd.gov/arcgis/rest/services/Applications/GNF_LakeContoursCached_New/MapServer', name: 'ND Game & Fish lake contours' }] },
  WA: { src: [{ url: 'https://gis.dnr.wa.gov/site3/rest/services/Aquatics/AQ_Bathymetry/MapServer', show: '0', name: 'WA Ecology / USGS lake surveys' }] },
  MT: { src: [{ url: 'https://fwp-gis.mt.gov/arcgis/rest/services/refrnc/hydrography/MapServer', show: '4', name: 'Montana FWP lake bathymetry' }] },
  VT: { src: [{ url: 'https://maps.vcgi.vermont.gov/arcgis/rest/services/VCGI_VTIMV/VTIMV_ELEVATION_WM_v1/MapServer', show: '6', name: 'Lake Champlain bathymetry (VCGI)' }] },
  OH: { src: [{ url: 'https://gis.ohiodnr.gov/arcgis/rest/services/OCM_Services/LakeErie_Bathymetry/MapServer', name: 'ODNR Lake Erie bathymetry' }] },
  TX: { link: 'https://tpwd.texas.gov/fishboat/fish/recreational/wheretofish/lake-contour-maps.phtml', linkName: 'TPWD lake contour maps (KMZ/PDF)' },
  WI: { link: 'https://dnr.wisconsin.gov/topic/Lakes/Maps', linkName: 'WI DNR lake maps (scanned)' },
  TN: { link: 'https://www.tn.gov/twra/fishing/reservoirs/reservoir-fish-attractor-maps.html', linkName: 'TWRA fish attractor maps' },
};
function myStates() {
  if (state.settings.states && state.settings.states.length) return state.settings.states;
  const s = spot(); if (!s || s.lat == null) return [];
  const hit = Object.entries(STATE_BOX).filter(([, [S, W, N, E]]) => s.lat >= S && s.lat <= N && s.lng >= W && s.lng <= E).map(([k]) => k);
  return hit.slice(0, 1);
}
function statesSheet() {
  const sel = new Set(state.settings.states || myStates());
  $('#sheet').innerHTML = `<div class="in"><div class="hrow"><h2 style="flex:1;margin:0">States I fish</h2><button class="btn sm ghost" data-close="1">Close</button></div>
   <div class="small muted" style="margin:6px 0 10px">Pick every state you fish. Hot spots loads each state's public lake depth maps for its lakes and reservoirs. <b>★</b> = state lake maps on the map; <b>↗</b> = the state has maps on its website.</div>
   <div class="stgrid">${Object.entries(US_STATES).map(([k, n]) => `<label class="stchip${sel.has(k) ? ' on' : ''}"><input type="checkbox" data-stpick="${k}"${sel.has(k) ? ' checked' : ''} hidden>${esc(n)}${STATE_LAKES[k] ? (STATE_LAKES[k].src ? ' ★' : ' ↗') : ''}</label>`).join('')}</div>
   <button class="btn" data-stsave="1" style="margin-top:12px">Save</button></div>`;
  $('#sheet').classList.add('on');
}
function statesCard() {
  const st = state.settings.states || [];
  return `<div class="card"><div class="hrow"><h2 style="flex:1;margin:0">States I fish</h2><button class="btn sm ghost" data-stopen="1">${st.length ? 'Change' : 'Pick states'}</button></div>
   <div class="small muted" style="margin-top:6px">${st.length ? st.map(k => esc(US_STATES[k]) + (STATE_LAKES[k] && STATE_LAKES[k].src ? ' ★' : '')).join(', ') : 'Pick your states to load state lake depth maps on Hot spots.'}</div>
   ${st.length ? `<div class="small" style="margin-top:6px">${hsLakeCoverage(st)}</div>` : ''}</div>`;
}
function hsLakeCoverage(st) {
  return st.map(k => { const L = STATE_LAKES[k]; if (!L) return `<div><b>${esc(US_STATES[k])}:</b> <span class="muted">no public lake depth service found yet — NOAA charts and the depth model still cover big reservoirs and the Great Lakes where they exist</span></div>`;
    return `<div><b>${esc(US_STATES[k])}:</b> ${L.src ? L.src.map(s => esc(s.name)).join(' · ') : ''}${L.link ? `${L.src ? ' · ' : ''}<a href="${L.link}" target="_blank" rel="noopener">${esc(L.linkName)}</a>` : ''}</div>`; }).join('');
}
// ---- map overlays ----
const HSStateLayer = (url, show) => L.TileLayer.extend({ getTileUrl(c) { const R = 20037508.342789244, s = 2 * R / Math.pow(2, c.z), x0 = -R + c.x * s, y1 = R - c.y * s; return `${url}/export?bbox=${x0},${y1 - s},${x0 + s},${y1}&bboxSR=102100&imageSR=102100&size=256,256&format=png32&transparent=true${show ? '&layers=show:' + show : ''}&dpi=96&f=image`; } });
var HSL = { layers: {} };
function hsStateLakes() {
  const m = HS.map; if (!m) return; const c = hsCfg(), want = new Set();
  if (c.show.lakes !== false && c.water !== 'ocean' && m.getZoom() >= 9) {
    const b = m.getBounds();
    myStates().forEach(k => { const L = STATE_LAKES[k], bx = STATE_BOX[k]; if (!L || !L.src || !bx) return;
      if (b.getNorth() < bx[0] || b.getSouth() > bx[2] || b.getEast() < bx[1] || b.getWest() > bx[3]) return;
      L.src.forEach((s, i) => want.add(k + i)); });
  }
  Object.keys(HSL.layers).forEach(id => { if (!want.has(id) && m.hasLayer(HSL.layers[id])) m.removeLayer(HSL.layers[id]); });
  want.forEach(id => { const k = id.slice(0, 2), s = STATE_LAKES[k].src[+id.slice(2)];
    if (!HSL.layers[id]) HSL.layers[id] = new (HSStateLayer(s.url, s.show))('', { maxZoom: 19, opacity: .95, zIndex: 450, attribution: s.name });
    if (!m.hasLayer(HSL.layers[id])) HSL.layers[id].addTo(m); });
  const note = $('#hsLakeNote'); if (note) note.innerHTML = hsLakeNoteHtml();
}
function hsLakeNoteHtml() {
  const c = hsCfg(); if (c.water === 'ocean') return '';
  const st = [...new Set((state.settings.states || []).concat(HSL.extra || []))];
  if (!st.length) return `<div class="hslakenote">🗺️ <b>Lake depth maps:</b> pick the states you fish to load each state's public lake contour maps. <button class="btn sm" data-stopen="1" style="margin-left:6px">Pick states</button></div>`;
  return `<div class="hslakenote">🗺️ <b>State lake maps:</b> ${st.map(k => esc(US_STATES[k]) + (STATE_LAKES[k] && STATE_LAKES[k].src ? ' ★' : '')).join(', ')} — zoom in on a lake to see its contours. <a href="#" data-stopen="1">Change</a>${st.some(k => STATE_LAKES[k] && STATE_LAKES[k].link) ? `<div class="small" style="margin-top:3px">${st.filter(k => STATE_LAKES[k] && STATE_LAKES[k].link).map(k => `<a href="${STATE_LAKES[k].link}" target="_blank" rel="noopener">${esc(STATE_LAKES[k].linkName)}</a>`).join(' · ')}</div>` : ''}</div>`;
}
{ const base = hsRefresh; hsRefresh = function () { try { hsStateLakes(); } catch (e) { } return base(); }; }
{ const base = hsCfg; hsCfg = function () { const c = base(); c.show = { lakes: true, ...c.show }; return c; }; }
{ const base = viewHotspots; viewHotspots = function () { const c = hsCfg(); return base().replace('<label class="chk"><input type="checkbox" data-hsshow="wpts"', `<label class="chk"><input type="checkbox" data-hsshow="lakes"${c.show.lakes !== false ? ' checked' : ''}> State lake maps</label><label class="chk"><input type="checkbox" data-hsshow="wpts"`).replace('<div id="hsSlot">', `<div id="hsLakeNote">${hsLakeNoteHtml()}</div><div id="hsSlot">`); }; }
{ const base = viewSettings; viewSettings = function () { const h = base(); return WEB ? statesCard() + h : h; }; }
document.addEventListener('click', e => {
  const t = e.target.closest('[data-stopen],[data-stsave],[data-stpick]'); if (!t) return;
  if (t.dataset.stopen) { e.preventDefault(); return statesSheet(); }
  if (t.dataset.stsave) { e.preventDefault(); state.settings.states = [...document.querySelectorAll('[data-stpick]:checked')].map(i => i.dataset.stpick); Store.saveSettings(); $('#sheet').classList.remove('on'); toast('States saved'); return hsRerender(); }
});
document.addEventListener('change', e => { const t = e.target; if (t.dataset && t.dataset.stpick) t.closest('.stchip').classList.toggle('on', t.checked); });

// ---- example / share links: #hot=lat,lng,zoom,water,STATES  e.g. #hot=46.23,-93.65,11,lake,MN ----
// opens Hot spots centered on that spot, in that water mode, with those states' lake maps on (for this visit only)
HSL.extra = [];
{ const base = myStates; myStates = function () { const s = base(); return [...new Set(s.concat(HSL.extra))]; }; }
function hsDeepLink() {
  const m = (location.hash || '').match(/^#hot=(-?[\d.]+),(-?[\d.]+)(?:,(\d+))?(?:,(ocean|lake|river))?(?:,([A-Za-z,]+))?$/); if (!m) return;
  HS._goto = { lat: +m[1], lng: +m[2], z: +(m[3] || 13) };
  if (m[4]) hsSet({ water: m[4] });
  if (m[5]) HSL.extra = m[5].toUpperCase().split(',').filter(k => STATE_LAKES[k]);
  history.replaceState(null, '', location.pathname + location.search);
  state.tab = 'hot'; render(); window.scrollTo(0, 0);
}
{ const base = mountHotspots; mountHotspots = function () {
    base();
    if (HS.map && HS._goto) { const g = HS._goto; HS._goto = null; if (HS.bases && hsCfg().water !== 'ocean') { Object.values(HS.bases).forEach(l => HS.map.removeLayer(l)); HS.bases['Satellite'].addTo(HS.map); } setTimeout(() => { HS.map.setView([g.lat, g.lng], g.z); hsStateLakes(); }, 120); }
  }; }
// #add=lat,lng,Name (links on the times/ pages): opens "Add a fishing spot" with that place filled in, or the spot if it is already saved
window.CAME_ADD = /^#add=/.test(location.hash || '');
function addDeepLink() {
  const m = (location.hash || '').match(/^#add=(-?[\d.]+),(-?[\d.]+),(.{1,80})$/); if (!m) return;
  let name = m[3]; try { name = decodeURIComponent(m[3]); } catch (e) { }
  const lat = +m[1], lng = +m[2]; history.replaceState(null, '', location.pathname + location.search);
  if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) return;
  const had = (state.settings.mySpots || []).find(s => s.lat != null && distKm([s.lat, s.lng], [lat, lng]) < 1);
  if (had) { state.spotId = had.id; state.settings.spotId = had.id; state.tab = 'forecast'; Store.saveSettings(); render(); window.scrollTo(0, 0); return; }
  openAddSpot(); draftSpot(lat, lng, name);
}
window.addEventListener('hashchange', addDeepLink);
setTimeout(addDeepLink, 900);
window.addEventListener('hashchange', hsDeepLink);
setTimeout(hsDeepLink, 700);
