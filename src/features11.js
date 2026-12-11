// ===== Hotspots, part 2: fish it NOW. For any time of day it reads the forecast conditions (light, tide and current,
// water temperature, clarity, wind, barometer), works out how deep the target fish should be, heats up the hot spots
// that match, and says what to throw to get a lure to that depth. =====

// typical depth band in feet and where in the water column: b = on the bottom / structure, m = suspended, t = near the top
var HS_DEPTH = {
  bass: [2, 20, 'b'], bream: [2, 8, 'm'], redear: [3, 12, 'b'], crappie: [6, 25, 'm'], 'panfish-other': [1, 8, 'm'], catfish: [5, 30, 'b'], shad: [3, 15, 'm'],
  trout: [2, 10, 'm'], flounder: [3, 25, 'b'], redfish: [1, 8, 'b'], blackdrum: [4, 25, 'b'], sheepshead: [4, 25, 'b'], pompano: [2, 8, 'b'], whiting: [3, 12, 'b'],
  bluefish: [3, 20, 'm'], cobia: [5, 60, 'm'], tarpon: [4, 30, 'm'], spanish: [5, 40, 't'], jack: [5, 60, 'm'], tripletail: [2, 30, 't'], king: [30, 120, 'm'],
  mahi: [0, 40, 't'], reef: [40, 200, 'b'], smallmouth: [5, 25, 'b'], walleye: [8, 35, 'b'], perch: [8, 30, 'b'], pike: [4, 15, 'm'], musky: [6, 20, 'm'],
  rainbow: [3, 20, 'm'], brown: [4, 25, 'm'], brook: [1, 6, 'm'], laketrout: [30, 120, 'b'], salmongl: [20, 100, 'm'], striperfw: [10, 40, 'm'], whitebass: [5, 25, 'm'],
  carp: [2, 10, 'b'], striper: [5, 40, 'm'], fluke: [10, 60, 'b'], seabass: [40, 120, 'b'], tautog: [15, 60, 'b'], albie: [0, 30, 't'], weakfish: [5, 30, 'm'],
  scup: [15, 60, 'b'], snook: [2, 15, 'm'], bonefish: [1, 4, 'b'], permit: [2, 25, 'm'], mangrove: [5, 60, 'b'], calico: [10, 60, 'b'], yellowtail: [60, 200, 'm'],
  calhalibut: [5, 40, 'b'], surfperch: [2, 10, 'b'], rockfish: [30, 150, 'b'], lingcod: [40, 200, 'b'], salmonpac: [20, 80, 'm'], pachalibut: [60, 300, 'b'], ulua: [5, 40, 'm'],
};
// structure that fish use when the water is moving, and structure they slide into when it isn't
const HS_CURRENT_KINDS = ['ledge', 'jetty', 'bridge', 'trough', 'point', 'rapids', 'hump', 'dam'];
const HS_SLACK_KINDS = ['hole', 'wreck', 'obstruction', 'reef', 'rock'];
// which forecast waters count for each way of fishing
function hsWaters(c) {
  if (c.water !== 'ocean') return ['fresh', 'greatlakes'];
  return { shore: ['inshore', 'surf'], surf: ['surf', 'inshore'], pier: ['surf', 'inshore', 'nearshore'], boat: ['inshore', 'nearshore', 'offshore'] }[c.from];
}

// ---- the forecast spot to borrow conditions from: the nearest saved spot to the map, else the selected one ----
function hsSpot() {
  const sel = spot(); if (!HS.map) return sel;
  const ctr = HS.map.getCenter(); let best = null;
  spots().filter(s => s.lat != null).forEach(s => { const d = distM(ctr.lat, ctr.lng, s.lat, s.lng); if (!best || d < best.d) best = { s, d }; });
  return best && best.d < 40000 ? best.s : sel;
}
var HSC = { key: '', res: null };
function hsCtx() {
  const c0 = hsCfg(), spt = hsSpot(), t0 = midnight(HS.t || Date.now()), day = getDay(t0, spt), c = condAt(spt, t0);
  const i = Math.max(0, Math.min(day.samples.length - 1, Math.round(((HS.t || Date.now()) - day.t0) / Engine.STEP))), smp = day.samples[i];
  const ws = hsWaters(c0), k = [spt.id, t0, ws.join(), state.fly ? 1 : 0, JSON.stringify(c)].join('|');
  if (HSC.key !== k) {
    const pool = SPECIES.filter(s => ws.some(w => speciesFits(s, { ...spt, water: w })));
    const opts = { fly: state.fly, usePatterns: state.settings.usePatterns, catches: state.catches, region: spotRegion(spt) };
    HSC.res = pool.map(s => Engine.scoreSpecies(day, s, c, opts)); HSC.key = k;
  }
  const at = r => r.series[i] ? r.series[i].v : 0;
  // which fish live at the depths on the screen? (hot spots found, else the depth model grid)
  const dep = HS.list.length ? HS.list.filter(h => h.dhi != null).map(h => (h.dlo + h.dhi) / 2) : HS.grid ? HS.grid.v.filter(v => v != null && v < 0).map(v => ft(-v)) : [];
  const fitArea = r => { if (dep.length < 3) return 1; const [lo, hi, col] = HS_DEPTH[r.sp.id] || [0, 999, 'b']; if (col === 't') return .8; const n = dep.filter(d => d >= lo * .7 && d <= hi * 1.3).length; return .3 + .7 * n / dep.length; };
  const rank = r => at(r) * fitArea(r);
  const ranked = HSC.res.slice().sort((a, b) => rank(b) - rank(a));
  const r = (HS.sp && HS.sp !== 'auto' && HSC.res.find(x => x.sp.id === HS.sp)) || ranked[0];
  const sf = safety({ ...spt, water: c0.from === 'boat' && c0.water === 'ocean' ? 'nearshore' : spt.water }, t0);
  const current = c0.water === 'river' ? .7 : smp && smp.ts ? smp.cs : .3;
  return { cfg: c0, spt, t0, day, i, smp, c, ranked, r, v: r ? at(r) : 0, sf, current, at }; // the advisory is shown as a warning, not folded into the fish score
}
function hsDefaultTime() {
  const today = midnight(Date.now()), d0 = state.day0 || today;
  if (d0 === today) return Math.round(Date.now() / Engine.STEP) * Engine.STEP;
  try { const x = hsCtxAt(d0 + 12 * Engine.HR); return x.r ? x.r.bestStart + Engine.STEP * 4 : d0 + 7 * Engine.HR; } catch (e) { return d0 + 7 * Engine.HR; }
}
function hsCtxAt(t) { const keep = HS.t; HS.t = t; try { return hsCtx(); } finally { HS.t = keep; } }

// ---- how deep should the fish be right now? ----
function hsDepthPlan(x) {
  if (!x.r) return null;
  const s = x.r.sp, [lo, hi, col] = HS_DEPTH[s.id] || (x.cfg.water === 'ocean' ? [4, 30, 'b'] : [3, 20, 'b']);
  const why = []; let p = .5;
  const lb = x.smp ? x.smp.lbin : 'Midday', sky = x.c.sky, wt = +x.c.wtemp, [, oLo, oHi] = s.temp;
  if (lb === 'Dawn' || lb === 'Dusk') { p -= .3; why.push(`${lb === 'Dawn' ? 'first' : 'last'} light pulls fish up shallow to feed`); }
  else if (lb === 'Night') { p -= .2; why.push('at night fish roam shallower'); }
  else if ((lb === 'Midday' || lb === 'Morning' || lb === 'Afternoon') && (sky === 'sun' || sky === 'partly')) { p += lb === 'Midday' ? .3 : .15; why.push('bright sun pushes fish deeper and tight to cover'); }
  else if (sky === 'overcast' || sky === 'rain') { p -= .12; why.push('cloud cover keeps fish shallower and roaming'); }
  if (isFinite(wt) && wt) {
    if (wt < oLo) { p += .25; why.push(`water is cool (${Math.round(wt)}°F) — fish slide to deeper, steadier water and bite slower`); }
    else if (wt > oHi) { p += .25; why.push(`water is warm (${Math.round(wt)}°F) — fish drop to cooler, deeper water`); }
    else why.push(`water temperature (${Math.round(wt)}°F) is in their comfort range — they’ll be active`);
  }
  if (x.c.clarity === 'clear') { p += .15; why.push('clear water: fish sit deeper and spook easily'); }
  else if (x.c.clarity === 'muddy') { p -= .2; why.push('muddy water: fish hold shallow and close to cover'); }
  if (x.c.pressure === 'ff' || x.c.pressure === 'f') { p -= .1; why.push('falling barometer — fish move up and feed'); }
  else if (x.c.pressure === 'pf') { p += .2; why.push('after a front fish tuck tight to deep structure'); }
  if (x.current > .6 && x.cfg.water !== 'lake') why.push('strong moving water — fish face into it on the down-current side of structure');
  else if (x.current < .2 && x.smp && x.smp.ts) why.push('slack water — fish drift off the edges into the deeper spots');
  p = Math.max(0, Math.min(1, p));
  let mid = lo + p * (hi - lo), w = Math.max(3, (hi - lo) * .35);
  if (x.cfg.from === 'surf') { mid = Math.min(mid, 10); w = Math.min(w, 5); }
  let a = Math.max(0, mid - w / 2), b = mid + w / 2;
  const r5 = v => v < 12 ? Math.round(v) : Math.round(v / 5) * 5; a = r5(a); b = Math.max(a + 2, r5(b));
  const where = col === 't' ? 'near the surface' : col === 'm' ? 'suspended, often just off the bottom or over structure' : 'on or near the bottom';
  return { a, b, col, where, why, sp: s };
}

// ---- how good is each hot spot at this time? ----
function hsHeat(h, x, plan) {
  if (!plan) return { heat: 0, fit: '' };
  const W = HS_WEIGHT[x.cfg.from][h.kind] || 40; let f = W / 100, fit = '';
  if (h.dlo != null && h.dhi != null) {
    const gap = h.dhi < plan.a ? plan.a - h.dhi : h.dlo > plan.b ? h.dlo - plan.b : 0;
    let df = Math.exp(-gap / Math.max(5, plan.b * .3)); if (plan.col === 't') df = .6 + .4 * df;
    f *= df; fit = gap === 0 ? 'depth matches' : h.dhi < plan.a ? 'a bit shallow for now' : 'a bit deep for now';
  } else f *= .85;
  if (HS_CURRENT_KINDS.includes(h.kind)) f *= .8 + .4 * x.current;
  if (HS_SLACK_KINDS.includes(h.kind)) f *= 1.1 - .25 * x.current;
  const lb = x.smp ? x.smp.lbin : '';
  if ((lb === 'Dawn' || lb === 'Dusk') && ['trough', 'point', 'beach', 'jetty', 'access'].includes(h.kind)) f *= 1.12;
  if (lb === 'Night' && ['pier', 'bridge', 'dam'].includes(h.kind)) { f *= 1.15; fit += (fit ? ', ' : '') + 'lights and shadow lines draw fish at night'; }
  const heat = Math.max(0, Math.min(100, x.v * (.3 + .8 * Math.min(1.15, f))));
  return { heat, fit };
}
function heatColor(v) { return v >= 60 ? '#e0262b' : v >= 42 ? '#f07a1a' : v >= 25 ? '#d9a63a' : '#7d8a96'; }

// ---- what to throw to reach that depth ----
const HS_OZ = [1 / 16, 1 / 8, 3 / 16, 1 / 4, 3 / 8, 1 / 2, 5 / 8, 3 / 4, 1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 16];
function oz(v) {
  const n = HS_OZ.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
  const fr = { 0.0625: '1/16', 0.125: '1/8', 0.1875: '3/16', 0.25: '1/4', 0.375: '3/8', 0.5: '1/2', 0.625: '5/8', 0.75: '3/4', 1.25: '1¼', 1.5: '1½', 2.5: '2½' }[n];
  return (fr || String(n)) + ' oz';
}
function hsLures(x, plan, h) {
  if (!plan) return [];
  const s = plan.sp, salt = x.cfg.water === 'ocean', boat = x.cfg.from === 'boat';
  let d = (plan.a + plan.b) / 2;
  if (h && h.dhi != null && plan.col === 'b') d = Math.min(Math.max(d, h.dlo), h.dhi); // bottom fish: fish the bottom that's actually there
  if (h && h.dhi != null) d = Math.min(d, h.dhi);
  d = Math.max(1, Math.round(d));
  const cf = 1 + .9 * x.current + (boat && +x.c.wind > 12 ? .2 : 0); // more weight in current and wind drift
  const out = [], add = (name, detail) => out.push({ name, detail });
  if (state.fly) {
    if (d > 35) { add('Too deep for most fly lines', 'Fish the shallower edge of this spot, or try it at first light when fish come up.'); return out; }
    const [line, ips] = d <= 3 ? ['Floating line', 0] : d <= 6 ? ['Intermediate line', 1.75] : d <= 15 ? ['Type 3 sinking line', 3.5] : ['Type 6 / T-14 sink tip', 6.5];
    add(line, ips ? `Count about ${Math.round(d * 12 / ips)} seconds after the cast to reach ~${d} ft, then strip.` : `With a weighted fly, ${d <= 1.5 ? 'unweighted for the skinniest water' : 'let it settle a few seconds before stripping'}.`);
    if (s.fly && s.fly.flies) add('Flies', s.fly.flies.slice(0, 3).join(', '));
    return out;
  }
  const lowLight = x.smp && /Dawn|Dusk|Night/.test(x.smp.lbin);
  if (plan.col === 't' || (lowLight && plan.a <= 4)) add(salt ? 'Topwater or popping cork' : 'Topwater', salt ? 'Walk-the-dog plug, popper, or a popping cork over a shrimp — fish are looking up.' : 'Popper, walking bait or buzzbait — fish are looking up.');
  if (BAIT_FIRST[s.id] || plan.col === 'b') {
    if (x.cfg.from === 'surf') { const w = +x.c.wind || 10; add('Surf bottom rig', `${w < 10 ? '2–3' : w < 18 ? '4' : '5–6'} oz pyramid${w >= 18 ? ' or sputnik' : ''} sinker on a double-drop rig; cast to the slough.`); }
    else add(salt ? 'Bottom rig (bait)' : 'Bottom rig', `${oz(Math.max(.5, d / 12 * cf))} egg or bank sinker${salt ? ' on a fish-finder (Carolina) rig' : ''} — enough to hold the bottom in ${d} ft${x.current > .6 ? ' with this current' : ''}.`);
  }
  if (d > 40 && boat) add('Vertical / butterfly jig', `About ${Math.round(d * cf * .9 / 10) * 10} g (${oz(d * cf * .9 / 28.35)}) to stay straight under the boat in ${d} ft. Drop to the bottom, then work up 10–20 ft.`);
  else if (salt) add('Bucktail or jig head + soft plastic', `${oz(Math.max(1 / 8, d / 40 * cf))} to reach ${d} ft${x.current > .6 ? ' in this current' : ''}. If you can’t feel bottom, go one size heavier.`);
  else {
    const rig = d <= 6 ? ['Weightless or 1/16 oz Texas rig / wacky worm', 'Slow fall around shallow cover.'] : d <= 12 ? [`${oz(d <= 9 ? 1 / 8 : 3 / 16)} Texas rig`, 'Pitch to cover and edges.'] : d <= 20 ? ['3/8–1/2 oz Carolina rig or football jig', `Drag it along the ${d} ft contour.`] : [`${oz(d <= 30 ? 3 / 8 : 1 / 2)} drop shot or ${oz(d <= 30 ? 1 / 2 : 3 / 4)} jig`, `Fish it vertically or drag it slowly at ${d} ft.`];
    add(rig[0], rig[1]);
  }
  // diving plugs: cast, or troll with a snap weight (the 50/50 rule: ~10 ft deeper per ounce, 50 ft lead + 50 ft behind)
  if (plan.col !== 't' && d <= 16) add(salt ? 'Diving plug' : 'Crankbait', d <= 3 ? (salt ? 'Shallow-running twitchbait' : 'Square-bill (1–3 ft)') + ' along the edge.' : d <= 6 ? `Shallow diver rated 4–6 ft${salt ? ' or a suspending twitchbait' : ''}.` : d <= 10 ? 'Medium diver rated 8–10 ft.' : 'Deep diver rated 12–16 ft; use lighter line to get the full depth.');
  else if (d <= 60 && (plan.col === 'm' || (!salt && boat))) { const extra = Math.max(1, Math.ceil((d - 15) / 10)); add('Troll a diver + snap weight', `15 ft diving plug with a ${extra} oz snap weight: 50 ft of line out, clip the weight on, let out 50 ft more ≈ ${d} ft at about 2 mph.`); }
  return out.slice(0, 4);
}
function hsColorChips(x, plan) {
  try { const p = colorPicks(plan.sp, x.spt, HS.t, x.c); return p.list.slice(0, 3).map(s => `<span class="cchip"><i style="background:${/chartreuse/i.test(s) ? '#c7e83a' : /black|dark/i.test(s) ? '#222' : /gold|copper|root/i.test(s) ? '#b9802f' : /pink/i.test(s) ? '#f08fb0' : /white|pearl|silver|glow|clear/i.test(s) ? '#eef0f0' : /green|olive|watermelon/i.test(s) ? '#6b7b3a' : /tan|natural|shrimp/i.test(s) ? '#d7b98c' : /purple/i.test(s) ? '#5a3a7a' : /orange|craw|fire/i.test(s) ? '#e0782f' : '#8aa'}"></i>${esc(s)}</span>`).join(''); } catch (e) { return ''; }
}

// ---- the "fish it now" panel above the map: controls (built once) + a live part that follows the slider ----
function hsNowHtml() {
  if (!HS.t || midnight(HS.t) !== (state.day0 || midnight(Date.now()))) HS.t = hsDefaultTime();
  let x; try { x = hsCtx(); } catch (e) { return ''; }
  const opts = x.ranked.slice(0, 40).map(r => `<option value="${r.sp.id}"${HS.sp === r.sp.id ? ' selected' : ''}>${esc(r.sp.name)}</option>`).join('');
  const isToday = x.t0 === midnight(Date.now());
  return `<div class="hsnow">
   <div class="row" style="gap:8px;align-items:center"><select id="hsSp" style="flex:1"><option value="auto"${!HS.sp || HS.sp === 'auto' ? ' selected' : ''}>Best bet (changes with the time)</option>${opts}</select></div>
   <div class="row" style="gap:8px;align-items:center;margin-top:8px"><span class="small muted" style="flex:0 0 auto">${isToday ? 'Today' : new Date(x.t0 + 43200e3).toLocaleDateString([], { weekday: 'short' })}</span>
    <input type="range" id="hsT" min="0" max="${x.day.samples.length - 1}" value="${x.i}" style="flex:1">
    ${isToday ? '<button class="btn sm ghost" data-hsnow="1" style="flex:0 0 auto">Now</button>' : ''}<button class="btn sm ghost" data-hsbest="1" style="flex:0 0 auto">Best time</button></div>
   <div id="hsNowDyn">${hsNowDyn()}</div></div>`;
}
function hsNowDyn() {
  let x; try { x = hsCtx(); } catch (e) { return ''; }
  const plan = hsDepthPlan(x); HS.plan = plan; HS.x = x;
  const lb = x.smp ? x.smp.lbin : '', tide = x.smp && x.smp.ts ? Engine.stageLabel(x.smp.ts).toLowerCase() + ' tide' : '';
  const bits = [lb && ({ Dawn: 'first light', Dusk: 'last light' }[lb] || lb.toLowerCase()), tide, x.c.wtemp ? `water ${Math.round(+x.c.wtemp)}°F` : '', x.c.clarity && x.c.clarity + ' water', x.c.wind != null ? `wind ${x.c.windDir != null ? compass(x.c.windDir) + ' ' : ''}${Math.round(+x.c.wind)} mph` : '', { ff: 'barometer falling fast', f: 'barometer falling', r: 'barometer rising', pf: 'post-front', s: 'steady barometer' }[x.c.pressure]].filter(Boolean);
  return `<div class="row" style="gap:8px;align-items:center;margin-top:6px"><b style="font-size:17px">${fmtT(HS.t)}</b><span class="score s${Engine.rating(x.v)[1]}" style="flex:0 0 auto;width:auto;min-width:38px;text-align:center" title="Bite score at this time">${Math.round(x.v)}</span><span class="small">${x.r ? esc(x.r.sp.name) : ''} · ${Engine.rating(x.v)[0].toLowerCase()} bite</span></div>
   <div class="small muted" style="margin-top:2px">${esc(bits.join(' · '))} — conditions from ${esc(x.spt.name)}</div>${x.sf.why && x.cfg.from === 'boat' ? `<div class="small" style="color:var(--bad);margin-top:3px"><b>⚠️ ${esc(x.sf.why)}</b> — check the marine forecast before you go out.</div>` : ''}
   ${plan ? `<div class="hstarget"><div><b>🎯 Fish ${plan.a}–${plan.b} ft</b>, ${esc(plan.where)}</div><div class="small muted">${esc(plan.why.slice(0, 3).join('; '))}.</div>
    <div class="cchips" style="margin-top:4px">${hsColorChips(x, plan)}</div></div>` : ''}`;
}
// recolor the numbers, re-rank the "hot now" list and update the panel without rebuilding the map
function hsReheat(full) {
  if (!HS.list.length) { if (full) hsPanel(); return; }
  if (full) hsPanel();
  const x = HS.x, plan = HS.plan; if (!x) return;
  HS.list.forEach(h => Object.assign(h, hsHeat(h, x, plan)));
  hsDrawStatic(); const el = $('#hsList'); if (el) el.innerHTML = hsListHtml();
}
function hsPanel() { const el = $('#hsNowDyn'); if (el) el.innerHTML = hsNowDyn(); }
function hsSetTime(t) { HS.t = t; const x = HS.x, el = $('#hsT'); if (x && el) el.value = Math.max(0, Math.min(x.day.samples.length - 1, Math.round((t - x.day.t0) / Engine.STEP))); hsReheat(true); }

document.addEventListener('input', e => {
  if (e.target.id !== 'hsT' || !HS.x) return;
  const s = HS.x.day.samples[+e.target.value]; if (!s) return;
  HS.t = s.t; clearTimeout(HS._tt); HS._tt = setTimeout(() => hsReheat(true), 60);
});
document.addEventListener('change', e => { if (e.target.id === 'hsSp') { HS.sp = e.target.value; hsReheat(true); } });
document.addEventListener('click', e => {
  const t = e.target.closest('[data-hsnow],[data-hsbest]'); if (!t) return; e.preventDefault();
  if (t.dataset.hsnow) return hsSetTime(Math.round(Date.now() / Engine.STEP) * Engine.STEP);
  const x = HS.x; if (!x || !x.r) return;
  const w = Engine.windows(x.r, x.day, 3).sort((a, b) => b.peak - a.peak)[0]; hsSetTime(w ? w.pk : x.r.bestStart);
});
