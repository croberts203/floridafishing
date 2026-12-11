// ===== Hotspots, part 3: public fishing information, the kind Top Spot maps print — artificial reefs (NOAA national
// database + Florida FWC), oyster bars and seagrass flats, bait & tackle shops — plus a note on every spot saying which
// fish use it and their best months. All from public agencies and OpenStreetMap; nothing copied from Top Spot. =====
Object.assign(HS_KIND, {
  artreef: { icon: '🪸', name: 'Artificial reef', tip: 'Public reef site. Mark the high spot on your sounder, anchor up-current and drop baits back to it; drift it first to see where the fish are stacked.' },
  oyster: { icon: '🦪', name: 'Oyster bar', tip: 'Oyster bars hold redfish, trout, sheepshead and black drum. Fish the down-current edge and the cuts through the bar on a moving tide; at high water fish work up onto the bar.' },
  grass: { icon: '🌿', name: 'Grass flat', tip: 'Seagrass holds shrimp and baitfish. Work the edges and the sand potholes in the grass — early and late, and on the higher half of the tide.' },
});
Object.assign(HS_WEIGHT.shore, { artreef: 30, oyster: 80, grass: 72 });
Object.assign(HS_WEIGHT.surf, { artreef: 20, oyster: 50, grass: 50 });
Object.assign(HS_WEIGHT.pier, { artreef: 20, oyster: 45, grass: 45 });
Object.assign(HS_WEIGHT.boat, { artreef: 92, oyster: 74, grass: 70 });
HS_CURRENT_KINDS.push('oyster'); HS_SLACK_KINDS.push('artreef');

// which structure each fish uses (Top Spot-style "what bites here")
var HS_AFF = {
  redfish: ['oyster', 'grass', 'point', 'jetty', 'trough', 'dam', 'bridge'], trout: ['grass', 'ledge', 'oyster', 'point', 'hole'], flounder: ['ledge', 'jetty', 'hole', 'oyster', 'bridge', 'artreef', 'trough'],
  sheepshead: ['jetty', 'bridge', 'pier', 'oyster', 'artreef', 'wreck', 'rock'], blackdrum: ['bridge', 'oyster', 'hole', 'jetty', 'pier'], pompano: ['trough', 'beach', 'pier'], whiting: ['trough', 'beach', 'pier'],
  bluefish: ['trough', 'jetty', 'point', 'pier'], cobia: ['artreef', 'wreck', 'obstruction', 'pier'], tarpon: ['bridge', 'point', 'trough', 'jetty'], spanish: ['trough', 'pier', 'jetty', 'beach'],
  jack: ['jetty', 'bridge', 'artreef', 'wreck'], tripletail: ['obstruction', 'artreef', 'bridge'], king: ['artreef', 'wreck', 'ledge', 'hump', 'pier'], mahi: [], reef: ['artreef', 'wreck', 'reef', 'ledge', 'rock', 'obstruction'],
  seabass: ['artreef', 'wreck', 'reef', 'rock', 'ledge'], tautog: ['rock', 'jetty', 'wreck', 'artreef', 'bridge'], scup: ['rock', 'artreef', 'wreck'], fluke: ['ledge', 'hole', 'artreef', 'wreck', 'jetty'],
  striper: ['point', 'jetty', 'bridge', 'rock', 'trough', 'dam'], weakfish: ['hole', 'ledge', 'bridge', 'grass'], snook: ['bridge', 'jetty', 'point', 'trough', 'dam', 'oyster'], bonefish: ['grass'], permit: ['grass', 'wreck', 'artreef'],
  mangrove: ['bridge', 'jetty', 'artreef', 'wreck', 'reef', 'rock'], calico: ['reef', 'rock', 'artreef'], calhalibut: ['ledge', 'trough', 'hole'], surfperch: ['trough', 'beach', 'pier', 'jetty'], rockfish: ['reef', 'rock', 'artreef', 'wreck'], lingcod: ['reef', 'rock', 'ledge'],
  bass: ['point', 'hump', 'ledge', 'grass', 'dam', 'bridge', 'access'], bream: ['grass', 'point', 'access'], redear: ['grass', 'hole', 'point'], crappie: ['bridge', 'ledge', 'hump', 'access'], catfish: ['hole', 'dam', 'bridge', 'ledge'],
  smallmouth: ['rock', 'point', 'hump', 'ledge', 'rapids'], walleye: ['hump', 'ledge', 'point', 'dam', 'rock'], perch: ['hump', 'ledge', 'grass'], pike: ['grass', 'point'], musky: ['grass', 'point', 'hump'],
  rainbow: ['rapids', 'hole', 'dam'], brown: ['rapids', 'hole', 'dam', 'bridge'], brook: ['rapids', 'hole'], laketrout: ['hump', 'ledge', 'reef'], striperfw: ['point', 'dam', 'hump'], whitebass: ['point', 'dam', 'hump'], carp: ['grass', 'access'],
};
function hsAff(spId, kind) { const a = HS_AFF[spId]; return !a ? 1 : a.includes(kind) ? 1.25 : .8; }
{ const base = hsHeat; hsHeat = function (h, x, plan) { const r = base(h, x, plan); if (plan) { const a = hsAff(plan.sp.id, h.kind); r.heat = Math.min(100, r.heat * a); if (a > 1) r.fit = (r.fit ? r.fit + ', ' : '') + plan.sp.name.toLowerCase() + ' use this'; } return r; }; }

// best months for a fish here: regional season data where we have it, else from typical water temperature by month
const HS_MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function hsMonths(s, spt) {
  const reg = spotRegion(spt), salt = !['fresh', 'greatlakes'].includes(spt.water), lat = spt.lat != null ? spt.lat : 30.3;
  const good = HS_MON.map((_, m) => {
    if (s.seasons && s.seasons[reg]) return s.seasons[reg][m] >= 7;
    if (s.season && ['SA', 'GULF', 'SF'].includes(reg)) return s.season[m] >= 7;
    const wt = WATER_TEMP[salt ? 'salt' : 'fresh'][m] - (lat - 30.3) * 1.4; return wt >= s.temp[1] - 4 && wt <= s.temp[2] + 4;
  });
  if (good.every(Boolean)) return 'all year';
  const runs = []; for (let m = 0; m < 12; m++) if (good[m] && !good[(m + 11) % 12]) { let e = m; while (good[(e + 1) % 12] && runs.length < 6 && (e + 1) % 12 !== m) e = (e + 1) % 12; runs.push(m === e ? HS_MON[m] : HS_MON[m] + '–' + HS_MON[e]); }
  return runs.join(', ') || '';
}
// the fish that use this spot: right structure, right depth, found in these waters
function hsWhoBites(h, x) {
  if (!x || !HSC.res) return '';
  const list = HSC.res.map(r => r.sp).filter(s => {
    const a = HS_AFF[s.id]; if (!a || !a.includes(h.kind)) return false;
    const [lo, hi] = HS_DEPTH[s.id] || [0, 999]; return h.dhi == null || (h.dhi >= lo * .7 && (h.dlo || 0) <= hi * 1.3);
  }).sort((a, b) => x.at(HSC.res.find(r => r.sp === b)) - x.at(HSC.res.find(r => r.sp === a))).slice(0, 5);
  return list.map(s => { const m = hsMonths(s, x.spt); return `<b>${esc(s.name)}</b>${m ? ` <span class="muted">(${m})</span>` : ''}`; }).join(' · ');
}
// with "Best bet", plan the lures for the best fish at THIS spot (a reef gets reef fish, a grass flat gets trout and reds)
function hsSpotPlan(h, x, plan) {
  if (!x || !HSC.res || (HS.sp && HS.sp !== 'auto')) return plan;
  const fits = HSC.res.filter(r => { const a = HS_AFF[r.sp.id]; if (!a || !a.includes(h.kind)) return false; const [lo, hi] = HS_DEPTH[r.sp.id] || [0, 999]; return h.dhi == null || (h.dhi >= lo * .7 && (h.dlo || 0) <= hi * 1.3); }).sort((a, b) => x.at(b) - x.at(a));
  if (!fits.length || (plan && fits[0].sp.id === plan.sp.id)) return plan;
  return hsDepthPlan({ ...x, r: fits[0], v: x.at(fits[0]) }) || plan;
}
{ const base = hsDetail; hsDetail = function (h, x, plan0) { const plan = hsSpotPlan(h, x, plan0), who = hsWhoBites(h, x); const extra = (h.info ? `<div class="small muted" style="margin-top:4px">${esc(h.info)}</div>` : '') + (who ? `<div class="small" style="margin-top:6px">🐟 Fish here: ${who}</div>` : ''); return extra + base(h, x, plan); }; }

// ---- public data sources ----
const HS_NOAA_REEFS = 'https://coast.noaa.gov/arcgis/rest/services/Hosted/ArtificialReefs/FeatureServer/0';
const HS_FWC_REEFS = 'https://gis.myfwc.com/mapping/rest/services/Open_Data/Artificial_Reef_Locations_in_Florida/MapServer/12';
const HS_FWC_OYSTER = 'https://gis.myfwc.com/hosting/rest/services/Open_Data/Oyster_Beds_Statewide/MapServer';
const HS_FWC_GRASS = 'https://gis.myfwc.com/hosting/rest/services/Open_Data/Seagrass_Statewide/MapServer';
const HS_NAT_GRASS = 'https://coast.noaa.gov/arcgis/rest/services/MarineCadastre/Seagrasses/MapServer';
const inFL = b => b.getSouth() < 31.1 && b.getNorth() > 24.3 && b.getWest() < -79.8 && b.getEast() > -87.7;
function hsQuery(url, b, extra, ms) {
  const env = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].map(v => v.toFixed(4)).join(',');
  return hsFetch(`${url}/query?where=1%3D1&geometry=${env}&geometryType=esriGeometryEnvelope&inSR=4326&outSR=4326&spatialRel=esriSpatialRelIntersects&outFields=*&f=json${extra || ''}`, null, ms || 12000).then(r => r.json()).then(j => j.features || []);
}
async function hsReefs(b) {
  const k = 'ff.reef.' + [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()].map(v => v.toFixed(3)).join(','), saved = lsGet(k, null); if (saved) return saved;
  const [nat, fl] = await Promise.all([hsQuery(HS_NOAA_REEFS, b, '&returnGeometry=true&resultRecordCount=600').catch(() => []), inFL(b) ? hsQuery(HS_FWC_REEFS, b, '&returnGeometry=true&resultRecordCount=600').catch(() => []) : []]);
  const out = [];
  fl.forEach(f => { const a = f.attributes, lat = a.Lat_DD ?? (f.geometry || {}).y, lng = a.Long_DD ?? (f.geometry || {}).x; if (lat == null) return;
    out.push({ lat, lng, kind: 'artreef', name: a.Name ? 'Reef: ' + a.Name : 'Artificial reef', dlo: a.Depth && a.Relief ? Math.max(0, a.Depth - a.Relief) : a.Depth, dhi: a.Depth || null, depth: a.Depth ? `${a.Depth} ft${a.Relief ? `, ${a.Relief} ft relief` : ''}` : '', info: [a.Description || a.MatDescrip, a.Tonnage ? a.Tonnage + ' tons' : '', a.DeployDate ? 'deployed ' + String(a.DeployDate).replace(/^00\/00\//, '') : '', a.Jurisdiction ? a.Jurisdiction + ' waters' : ''].filter(Boolean).join(' · ') + ' — FWC Artificial Reef Program' }); });
  nat.forEach(f => { const a = f.attributes, g = f.geometry || {}; if (g.y == null || out.some(o => distM(o.lat, o.lng, g.y, g.x) < 60)) return;
    const d = +a.waterdepthfeet || null; out.push({ lat: g.y, lng: g.x, kind: 'artreef', name: a.reefname ? 'Reef: ' + a.reefname : 'Artificial reef', dlo: d, dhi: d, depth: d ? `${d} ft` : '', info: [a.reefcomposition, a.reefyear ? 'built ' + a.reefyear : ''].filter(Boolean).join(' · ') + ' — NOAA artificial reef database' }); });
  lsSet(k, out); return out;
}
// polygon layers → a few representative points (largest patch in each ~400 m cell)
function hsPolyPts(feats, kind, name, max) {
  const cells = {};
  feats.forEach(f => { const rings = (f.geometry || {}).rings; if (!rings || !rings[0]) return; const r = rings[0]; let la = 0, lo = 0; r.forEach(p => { lo += p[0]; la += p[1]; }); la /= r.length; lo /= r.length;
    const area = +(f.attributes.Shape_Area || f.attributes.SHAPE_Area || f.attributes['SHAPE.STArea()'] || r.length), key = Math.round(la / .004) + ',' + Math.round(lo / .004);
    if (!cells[key] || cells[key].area < area) cells[key] = { lat: la, lng: lo, area, kind, name, info: [f.attributes.COMMENTS || f.attributes.DESCRIPT || f.attributes.SEAGRASS || '', f.attributes.SOURCEDATE ? 'mapped ' + f.attributes.SOURCEDATE : ''].filter(Boolean).join(' · ') + (kind === 'oyster' ? ' — FWC oyster beds' : ' — seagrass mapping (FWC / NOAA)') }; });
  return Object.values(cells).sort((a, b) => b.area - a.area).slice(0, max);
}
async function hsHabitat(b) {
  if (!inFL(b)) { const g = await hsQuery(HS_NAT_GRASS + '/0', b, '&returnGeometry=true&maxAllowableOffset=0.0005&resultRecordCount=200').catch(() => []); return hsPolyPts(g, 'grass', 'Grass flat', 10); }
  const [oy, gr] = await Promise.all([hsQuery(HS_FWC_OYSTER + '/17', b, '&returnGeometry=true&maxAllowableOffset=0.0002&resultRecordCount=400').catch(() => []), hsQuery(HS_FWC_GRASS + '/15', b, '&returnGeometry=true&maxAllowableOffset=0.0005&resultRecordCount=200').catch(() => [])]);
  return hsPolyPts(oy, 'oyster', 'Oyster bar', 12).concat(hsPolyPts(gr, 'grass', 'Grass flat', 10));
}
// add the public spots to "Find hot spots" (inshore habitat only for ocean & bay water)
{ const base = hsOsm; hsOsm = async function (from, water) {
    const list = await base(from, water).catch(e => { HS._osmErr = e; return null; });
    if (!HS.map || hsCfg().water !== water) { if (list === null) throw HS._osmErr; return list; }
    const b = HS.map.getBounds(), [reefs, hab] = await Promise.all([water === 'ocean' ? hsReefs(b).catch(() => []) : [], water === 'ocean' && HS.map.getZoom() >= 11 ? hsHabitat(b).catch(() => []) : []]);
    if (list === null && !reefs.length && !hab.length) throw HS._osmErr;
    return (list || []).concat(reefs, hab);
  }; }

// ---- map layers: reefs as markers, grass and oyster as shaded overlays ----
const HSExport = url => L.TileLayer.extend({ getTileUrl(c) { const R = 20037508.342789244, s = 2 * R / Math.pow(2, c.z), x0 = -R + c.x * s, y1 = R - c.y * s; return `${url}/export?bbox=${x0},${y1 - s},${x0 + s},${y1}&bboxSR=102100&imageSR=102100&size=256,256&format=png32&transparent=true&f=image`; } });
{ const base = hsRefresh; hsRefresh = async function () {
    const m = HS.map; if (!m) return base(); const c = hsCfg();
    if (!HS.hab) HS.hab = { grass: new (HSExport(HS_NAT_GRASS))('', { opacity: .55, maxZoom: 18, attribution: 'Seagrass: NOAA/FWC' }), fgrass: new (HSExport(HS_FWC_GRASS))('', { opacity: .55, maxZoom: 18 }), oyster: new (HSExport(HS_FWC_OYSTER))('', { opacity: .85, maxZoom: 18, attribution: 'Oysters: FWC' }) };
    const on = c.show.habitat && c.water === 'ocean' && m.getZoom() >= 11, fl = inFL(m.getBounds());
    [['grass', on && !fl], ['fgrass', on && fl], ['oyster', on && fl]].forEach(([k, want]) => { if (want && !m.hasLayer(HS.hab[k])) HS.hab[k].addTo(m); else if (!want && m.hasLayer(HS.hab[k])) m.removeLayer(HS.hab[k]); });
    if (c.show.reefs && c.water === 'ocean' && m.getZoom() >= 9) hsReefs(m.getBounds()).then(list => { if (!hsCfg().show.reefs) return; const g = L.layerGroup();
      list.forEach(p => L.marker([p.lat, p.lng], { icon: L.divIcon({ html: '<div class="hsreef">🪸</div>', className: 'mpinwrap', iconSize: [22, 22], iconAnchor: [11, 11] }) })
        .bindPopup(`<b>${esc(p.name)}</b>${p.depth ? `<br>${esc(p.depth)}` : ''}<br><span class="small">${esc(p.info || '')}</span><br><span class="gps">${gpsText(p.lat, p.lng)}</span><br><button class="btn sm" data-hsreefwpt="${p.lat},${p.lng}" style="margin-top:6px">★ Save waypoint</button>`).addTo(g));
      hsLayer('reefs', g); }).catch(() => { });
    else hsLayer('reefs', null);
    return base();
  }; }
{ const base = hsCfg; hsCfg = function () { const c = base(); c.show = { reefs: true, habitat: true, ...c.show }; return c; }; }
document.addEventListener('click', e => {
  const t = e.target.closest('[data-hsreefwpt]'); if (!t) return; e.preventDefault();
  const [la, lo] = t.dataset.hsreefwpt.split(',').map(Number);
  const pop = t.closest('.leaflet-popup-content'), name = pop && pop.querySelector('b') ? pop.querySelector('b').textContent : 'Reef';
  hsAddWpt({ lat: la, lng: lo, name, note: 'Artificial reef', kind: 'artreef', depth: '' });
});
