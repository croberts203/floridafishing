// ===== Hotspots, part 5: inlets & passes, creek and river mouths (OpenStreetMap), and a check of each public reef's
// listed depth against NOAA's depth model. =====
Object.assign(HS_KIND, {
  inlet: { icon: '🌀', name: 'Inlet / pass', tip: 'Inlets and passes funnel bait and fish on every tide. Fish the edges and the rip line where the tide meets the open water — the outgoing tide carries bait out to waiting fish; the incoming brings clean water in. Watch for boat traffic and rough water at the mouth.' },
  mouth: { icon: '🏞️', name: 'Creek / river mouth', tip: 'Creek and river mouths dump bait into the main water, best on a falling tide or after rain. Fish the edge of the current where it meets the main water and the drop where the channel cuts out.' },
});
Object.assign(HS_WEIGHT.shore, { inlet: 84, mouth: 82 }); Object.assign(HS_WEIGHT.surf, { inlet: 80, mouth: 60 });
Object.assign(HS_WEIGHT.pier, { inlet: 60, mouth: 50 }); Object.assign(HS_WEIGHT.boat, { inlet: 82, mouth: 78 });
HS_CURRENT_KINDS.push('inlet', 'mouth');
[['redfish', 'inlet', 'mouth'], ['trout', 'mouth'], ['flounder', 'inlet', 'mouth'], ['tarpon', 'inlet', 'mouth'], ['snook', 'inlet', 'mouth'], ['striper', 'inlet', 'mouth'], ['spanish', 'inlet'],
 ['bluefish', 'inlet'], ['jack', 'inlet'], ['blackdrum', 'inlet', 'mouth'], ['sheepshead', 'inlet'], ['weakfish', 'inlet', 'mouth'], ['bass', 'mouth'], ['catfish', 'mouth'], ['walleye', 'mouth'],
 ['whitebass', 'mouth'], ['striperfw', 'mouth'], ['smallmouth', 'mouth'], ['rainbow', 'mouth'], ['brown', 'mouth'], ['pike', 'mouth'], ['crappie', 'mouth'], ['salmonpac', 'mouth'], ['salmongl', 'mouth'], ['tautog', 'inlet'], ['albie', 'inlet']]
  .forEach(([id, ...k]) => { if (HS_AFF[id]) HS_AFF[id].push(...k); else HS_AFF[id] = k; });
// creek mouths fire on a falling tide
{ const base = hsHeat; hsHeat = function (h, x, plan) { const r = base(h, x, plan); if (h.kind === 'mouth' && x && x.smp && x.smp.ts && !x.smp.ts.flood && x.smp.ts.fr > .15) { r.heat = Math.min(100, r.heat * 1.15); r.fit = (r.fit ? r.fit + ', ' : '') + 'falling tide flushes bait out'; } return r; }; }

// ---- OpenStreetMap: named inlets/passes, and where named creeks and rivers end (their mouths) ----
async function hsWaterways() {
  if (!HS.map || HS.map.getZoom() < 11) return [];
  const b = HS.map.getBounds(), bb = [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()].map(v => v.toFixed(4)).join(','), k = 'ff.ww.' + bb;
  const saved = lsGet(k, null); if (saved && saved.t > Date.now() - 30 * 864e5) return saved.list;
  const query = `[out:json][timeout:25];(way["waterway"~"^(river|stream|tidal_channel)$"]["name"](${bb}););out tags geom 400;(nwr["natural"="strait"](${bb});nwr["name"~" (Inlet|Pass|Cut|Passage)$"]["natural"~"^(water|bay|strait|coastline)$"](${bb});nwr["name"~" (Inlet|Pass)$"]["place"](${bb});nwr["name"~" (Inlet|Pass)$"]["water"](${bb}););out center tags 60;`;
  const j = await Promise.any(HS_OVERPASS.map(h => hsFetch(h + '?data=' + encodeURIComponent(query), null, 14000).then(r => r.ok ? r.json() : Promise.reject()).then(x => x && Array.isArray(x.elements) && !/error/i.test(x.remark || '') ? x : Promise.reject())));
  const ways = j.elements.filter(e => e.type === 'way' && e.geometry && e.tags && e.tags.waterway), out = [];
  // group the pieces of each named waterway; its mouth is a downstream end that no other piece continues from
  const allStarts = new Set(ways.map(w => w.geometry[0].lat.toFixed(5) + ',' + w.geometry[0].lon.toFixed(5))), byName = {};
  ways.forEach(w => (byName[w.tags.name] = byName[w.tags.name] || []).push(w));
  const key = p => p.lat.toFixed(5) + ',' + p.lon.toFixed(5), inside = p => p.lat > b.getSouth() + .002 && p.lat < b.getNorth() - .002 && p.lon > b.getWest() + .002 && p.lon < b.getEast() - .002;
  Object.entries(byName).forEach(([name, list]) => {
    const starts = new Set(list.map(w => key(w.geometry[0])));
    list.forEach(w => {
      const end = w.geometry[w.geometry.length - 1]; if (starts.has(key(end)) || allStarts.has(key(end)) || !inside(end)) return;
      // does it run into another named waterway (a confluence) or into open water?
      const into = ways.find(o => o.tags.name !== name && o.geometry.some(p => Math.abs(p.lat - end.lat) < 2e-4 && Math.abs(p.lon - end.lon) < 2e-4));
      const big = w.tags.waterway === 'river';
      out.push({ lat: end.lat, lng: end.lon, kind: 'mouth', name: `${big ? 'River' : 'Creek'} mouth: ${name}`, info: into ? `Where ${name} meets ${into.tags.name}` : `Where ${name} opens into the main water` });
    });
  });
  j.elements.filter(e => e.type !== 'way' || !e.tags || !e.tags.waterway).forEach(e => {
    const t = e.tags || {}, lat = e.lat ?? (e.center || {}).lat, lng = e.lon ?? (e.center || {}).lon; if (lat == null || t.highway || t.building || t.amenity || t.shop) return;
    if (out.some(o => o.kind === 'inlet' && distM(o.lat, o.lng, lat, lng) < 800)) return;
    out.push({ lat, lng, kind: 'inlet', name: t.name ? `Inlet: ${t.name}` : 'Inlet / pass', info: 'Mapped inlet or pass — © OpenStreetMap' });
  });
  // keep it to a sensible number: mouths spread out, all inlets
  const keep = [];
  out.sort((a, b) => (a.kind === 'inlet' ? 0 : 1) - (b.kind === 'inlet' ? 0 : 1)).forEach(p => { if (keep.length < 25 && !keep.some(k => distM(k.lat, k.lng, p.lat, p.lng) < 250)) keep.push(p); });
  lsSet(k, { t: Date.now(), list: keep }); return keep;
}
{ const base = hsOsm; hsOsm = async function (from, water) {
    const [a, w] = await Promise.all([base(from, water).then(x => ({ ok: x }), e => ({ err: e })), hsWaterways().catch(() => [])]);
    if (a.err && !w.length) throw a.err;
    return (a.ok || []).concat(w);
  }; }

// ---- check each public reef's listed depth against the depth model ----
{ const base = hsFind; hsFind = async function () {
    await base();
    const reefs = HS.list.filter(h => h.kind === 'artreef' && h.dhi != null && !h.checked); if (!reefs.length) return;
    try {
      const v = await hsSamples(reefs.map(h => [h.lng, h.lat]));
      reefs.forEach((h, i) => { h.checked = true; if (v[i] == null || v[i] >= 0) return; const m = Math.round(ft(-v[i]));
        if (Math.abs(m - h.dhi) > Math.max(10, h.dhi * .25)) h.info = (h.info ? h.info + ' ' : '') + `⚠️ Listed at ${h.dhi} ft, but the depth model shows ~${m} ft here — the position or depth may be off; confirm on your sounder.`;
        else h.info = (h.info ? h.info + ' ' : '') + `✓ Depth model agrees (~${m} ft).`; });
      const el = $('#hsList'); if (el) el.innerHTML = hsListHtml();
    } catch (e) { }
  }; }
