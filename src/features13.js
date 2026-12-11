// ===== Hotspots, part 4: your live position on the map — boat/angler marker with heading, accuracy ring, speed in
// knots, a breadcrumb track, follow-me, and distance + bearing to the hot spot or waypoint you picked. GPS runs only
// while the Hotspots tab is open. =====
var HSG = { watch: null, marker: null, ring: null, trackLine: null, track: [], last: null, follow: false, target: null, line: null, err: '' };
const toRad = d => d * Math.PI / 180;
function hsBearing(a, b, c, d) { const y = Math.sin(toRad(d - b)) * Math.cos(toRad(c)), x = Math.cos(toRad(a)) * Math.sin(toRad(c)) - Math.sin(toRad(a)) * Math.cos(toRad(c)) * Math.cos(toRad(d - b)); return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360; }
function hsGpsStart() {
  if (HSG.watch != null || !navigator.geolocation) return;
  HSG.watch = navigator.geolocation.watchPosition(hsGpsFix, e => { HSG.err = e.code === 1 ? 'Location is off — allow location for this site to see your position.' : 'Waiting for GPS…'; hsGpsInfo(); }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 30000 });
}
function hsGpsStop() { if (HSG.watch != null) { navigator.geolocation.clearWatch(HSG.watch); HSG.watch = null; } }
function hsGpsFix(p) {
  if (state.tab !== 'hot' || !HS.map) return hsGpsStop();
  const c = p.coords, ll = [c.latitude, c.longitude], prev = HSG.last;
  let hdg = c.heading != null && !isNaN(c.heading) && (c.speed || 0) > .5 ? c.heading : null;
  if (hdg == null && prev && distM(prev.lat, prev.lng, ll[0], ll[1]) > 8) hdg = hsBearing(prev.lat, prev.lng, ll[0], ll[1]);
  const spd = c.speed != null && !isNaN(c.speed) ? c.speed : prev && p.timestamp > prev.t ? distM(prev.lat, prev.lng, ll[0], ll[1]) / ((p.timestamp - prev.t) / 1000) : 0;
  HSG.last = { lat: ll[0], lng: ll[1], acc: Math.round(c.accuracy), hdg: hdg != null ? hdg : prev && prev.hdg, kn: spd * 1.94384, t: p.timestamp }; HSG.err = '';
  const m = HS.map, moving = HSG.last.kn > .8 && HSG.last.hdg != null;
  const html = moving ? `<div class="hsme boat" style="transform:rotate(${Math.round(HSG.last.hdg)}deg)"><svg viewBox="0 0 24 24" width="30" height="30"><path d="M12 2 19 21 12 17 5 21z" fill="#1e88ff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg></div>` : '<div class="hsme dot"></div>';
  const icon = L.divIcon({ html, className: 'mpinwrap', iconSize: [30, 30], iconAnchor: [15, 15] });
  if (!HSG.marker || !m.hasLayer(HSG.marker)) { HSG.ring = L.circle(ll, { radius: c.accuracy, color: '#1e88ff', weight: 1, fillOpacity: .12, interactive: false }).addTo(m); HSG.marker = L.marker(ll, { icon, zIndexOffset: 2000, interactive: false }).addTo(m); }
  else { HSG.marker.setLatLng(ll).setIcon(icon); HSG.ring.setLatLng(ll).setRadius(c.accuracy); }
  const lt = HSG.track[HSG.track.length - 1];
  if (c.accuracy < 50 && (!lt || distM(lt[0], lt[1], ll[0], ll[1]) > 12)) { HSG.track.push(ll); if (HSG.track.length > 800) HSG.track.shift(); }
  if (HSG.track.length > 1) { if (!HSG.trackLine || !m.hasLayer(HSG.trackLine)) HSG.trackLine = L.polyline(HSG.track, { color: '#1e88ff', weight: 2.5, opacity: .6, dashArray: '2 6', interactive: false }).addTo(m); else HSG.trackLine.setLatLngs(HSG.track); }
  if (HSG.follow) m.panTo(ll, { animate: true });
  hsGpsInfo();
}
// the readout under the map: where you are, how fast, and how far to your target
function hsGpsInfo() {
  const el = $('#hsGps'); if (!el) return; const g = HSG.last;
  if (!g) { el.innerHTML = `<span class="muted">${HSG.err || 'Finding your location…'}</span>`; return; }
  let tgt = '';
  if (HSG.target) {
    const d = distM(g.lat, g.lng, HSG.target.lat, HSG.target.lng), nm = d / 1852, brg = Math.round(hsBearing(g.lat, g.lng, HSG.target.lat, HSG.target.lng));
    const eta = g.kn > 1.5 ? ` · ~${Math.max(1, Math.round(nm / g.kn * 60))} min` : '';
    tgt = `<div>➡️ <b>${esc(HSG.target.name)}</b>: ${nm < .3 ? Math.round(d * 3.28084) + ' ft' : nm.toFixed(nm < 10 ? 2 : 1) + ' nm'} at ${String(brg).padStart(3, '0')}° (${compass(brg)})${eta} <a href="#" data-hstgtoff="1" class="small">clear</a></div>`;
    if (HS.map) { const pts = [[g.lat, g.lng], [HSG.target.lat, HSG.target.lng]]; if (!HSG.line || !HS.map.hasLayer(HSG.line)) HSG.line = L.polyline(pts, { color: '#ff3b30', weight: 2, dashArray: '6 6', interactive: false }).addTo(HS.map); else HSG.line.setLatLngs(pts); }
  } else if (HSG.line && HS.map) { HS.map.removeLayer(HSG.line); HSG.line = null; }
  el.innerHTML = `<div>📍 <b>You</b> <span class="gps">${gpsText(g.lat, g.lng)}</span> <span class="muted">±${g.acc} m</span></div>
   <div class="muted">${g.kn > .8 ? `${g.kn.toFixed(1)} kn${g.hdg != null ? ` · heading ${String(Math.round(g.hdg)).padStart(3, '0')}° ${compass(g.hdg)}` : ''}` : 'Stopped / drifting slowly'}${HSG.track.length > 1 ? ' · <a href="#" data-hstrackclr="1">clear track</a>' : ''}</div>${tgt}`;
}
function hsSetTarget(lat, lng, name) { HSG.target = { lat, lng, name }; hsGpsInfo(); }

// follow-me button on the map (top left, under the zoom buttons)
function hsAddGpsControl(m) {
  const C = L.Control.extend({ options: { position: 'topleft' }, onAdd() {
    const b = L.DomUtil.create('a', 'leaflet-bar hsfollow'); b.href = '#'; b.title = 'Show my position and follow'; b.innerHTML = '◎';
    L.DomEvent.on(b, 'click', e => { L.DomEvent.stop(e); hsGpsStart(); HSG.follow = !HSG.follow; b.classList.toggle('on', HSG.follow); if (HSG.follow && HSG.last) m.setView([HSG.last.lat, HSG.last.lng], Math.max(m.getZoom(), 14)); else if (HSG.follow) toast('Finding your location…'); });
    HSG.btn = b; return b; } });
  new C().addTo(m);
  m.on('dragstart', () => { if (HSG.follow) { HSG.follow = false; HSG.btn && HSG.btn.classList.remove('on'); } });
}
{ const base = mountHotspots; mountHotspots = function () {
    base();
    if (HS.map && !HS._gpsCtl) { HS._gpsCtl = true; hsAddGpsControl(HS.map); }
    if (HS.map) { hsGpsStart(); setTimeout(hsGpsInfo, 60); }
  }; }
// readout under the map
{ const base = viewHotspots; viewHotspots = function () { return base().replace('<div class="row" style="margin-top:8px;gap:8px"><button class="btn" data-hsfind="1">', '<div id="hsGps" class="hsgps small"></div><div class="row" style="margin-top:8px;gap:8px"><button class="btn" data-hsfind="1">'); }; }
// opening a hot spot or showing a waypoint makes it the target
{ const base = hsOpen; hsOpen = function (i, pan) { base(i, pan); const h = HS.list[i]; if (h && HS.open === i) hsSetTarget(h.lat, h.lng, `#${i + 1} ${h.name || HS_KIND[h.kind].name}`); }; }
document.addEventListener('click', e => {
  const t = e.target.closest('[data-hsgo],[data-hstgtoff],[data-hstrackclr]'); if (!t) return;
  if (t.dataset.hsgo) { const p = hsWpts().find(x => x.id === t.dataset.hsgo); if (p) hsSetTarget(p.lat, p.lng, '★ ' + p.name); return; }
  e.preventDefault();
  if (t.dataset.hstgtoff) { HSG.target = null; hsGpsInfo(); }
  if (t.dataset.hstrackclr) { HSG.track = []; if (HSG.trackLine && HS.map) HS.map.removeLayer(HSG.trackLine); HSG.trackLine = null; hsGpsInfo(); }
});
// stop GPS when leaving the tab (battery)
{ const base = render; render = function () { base.apply(this, arguments); if (state.tab !== 'hot') hsGpsStop(); }; }
