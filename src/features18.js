// ===== Bite forecasts for ~400 named spots inside the 30 areas (features17). Engine shared with flytyingrecipes.org =====
// Spot bite forecast: season (the area's month ratings for the fish at this spot) x moon x weather (Open-Meteo).
// Needs Astro (sun & moon). Spot: [name, state, lat, lng, water, [species index], tip]
var BiteCast = (function () {
  var HR = 3600000, DAY = 864e5, cache = {};
  var LABEL = [[75, 'Excellent'], [55, 'Good'], [35, 'Fair'], [1, 'Slow'], [0, 'Off season']];
  function label(n) { for (var i = 0; i < LABEL.length; i++) if (n >= LABEL[i][0]) return LABEL[i][1]; return 'Off season'; }
  function lvl(n) { return n >= 75 ? 4 : n >= 55 ? 3 : n >= 35 ? 2 : n >= 1 ? 1 : 0; }
  // Season: average of the two best-rated fish at the spot this month (0..1), and the fish in order
  function season(r, p, month) {
    var fish = p[5].map(function (i) { return r.s[i]; }).filter(Boolean).sort(function (a, b) { return +b.m[month] - +a.m[month]; });
    var v = fish.slice(0, 2).map(function (s) { return +s.m[month]; });
    if (!v.length || !v[0]) return { S: 0, fish: fish };
    var extra = Math.max(0, fish.filter(function (s) { return +s.m[month] >= 2; }).length - 2); // more fish in season, more chances
    return { S: Math.min(1, (v[0] + (v[1] == null ? v[0] * 0.8 : v[1])) / 2 / 3 + 0.05 * extra), fish: fish };
  }
  function moonF(t) { var p = Astro.moonIllum(t).phase; return 0.55 + 0.45 * Math.abs(Math.cos(2 * Math.PI * p)); }
  function wxF(w, fresh) {
    if (!w) return 0.75;
    var wind = w.wind <= 10 ? 1 : w.wind >= 25 ? 0.25 : 1 - (w.wind - 10) / 15 * 0.75;
    if (fresh) wind = 0.5 + wind / 2;
    var dp = w.dp, pr = dp < -8 ? 0.7 : dp < -1.5 ? 1 : dp <= 1.5 ? 0.85 : dp <= 5 ? 0.65 : 0.5;
    return (wind + pr) / 2 * (w.rain > 20 ? 0.8 : 1);
  }
  function score(r, p, t, w) {
    var m = new Date(t + 12 * HR).getUTCMonth(), se = season(r, p, m);
    if (!se.S) return { n: 0, label: label(0), fish: se.fish, month: m };
    var M = moonF(t + 12 * HR), W = wxF(w, p[4] === 'fresh');
    var n = Math.max(1, Math.round(100 * Math.pow(se.S, 0.75) * (0.30 + 0.25 * M + 0.45 * W)));
    return { n: n, label: label(n), lvl: lvl(n), fish: se.fish, month: m, M: M, W: W };
  }
  // Weather for up to ~20 spots in one call. Resolves to [{off, days:[{t0, wind, dp, rain, hi, code}]}] (7 days from today, spot-local)
  function weather(list) {
    var key = list.map(function (p) { return p[2] + ',' + p[3]; }).join(';');
    var c = cache[key]; if (c && Date.now() - c.at < 3 * HR) return c.p;
    var u = 'https://api.open-meteo.com/v1/forecast?latitude=' + list.map(function (p) { return p[2]; }).join(',') + '&longitude=' + list.map(function (p) { return p[3]; }).join(',') +
      '&hourly=pressure_msl&daily=wind_speed_10m_max,precipitation_sum,temperature_2m_max,weather_code&wind_speed_unit=mph&temperature_unit=fahrenheit&timezone=auto&past_days=1&forecast_days=7';
    var pr = fetch(u).then(function (r) { if (!r.ok) throw new Error('wx ' + r.status); return r.json(); }).then(function (j) {
      if (!Array.isArray(j)) j = [j];
      return j.map(function (x) {
        var off = x.utc_offset_seconds || 0, P = x.hourly.pressure_msl, d = x.daily, out = [];
        function mean(k) { var s = 0, n = 0; for (var i = k * 24; i < k * 24 + 24 && i < P.length; i++) if (P[i] != null) { s += P[i]; n++; } return n ? s / n : null; }
        for (var k = 1; k < d.time.length; k++) {
          var a = mean(k - 1), b = mean(k), t0 = Date.parse(d.time[k] + 'T00:00:00Z') - off * 1000;
          out.push({ t0: t0, wind: d.wind_speed_10m_max[k], rain: d.precipitation_sum[k] || 0, hi: d.temperature_2m_max[k], code: d.weather_code[k], dp: a != null && b != null ? b - a : 0 });
        }
        return { off: off, days: out };
      });
    });
    cache[key] = { at: Date.now(), p: pr };
    pr.catch(function () { delete cache[key]; });
    return pr;
  }
  // Fallback days when the weather didn't load: spot-local midnights from the longitude
  function plainDays(p) {
    var off = Math.round(p[3] / 15) * 3600, now = Date.now() + off * 1000, d = new Date(now), t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - off * 1000, out = [];
    for (var k = 0; k < 7; k++) out.push({ t0: t + k * DAY });
    return { off: off, days: out, nowx: true };
  }
  // Best two windows: moon overhead/underfoot (2 h) and moonrise/set (1 h), better when they meet dawn or dusk
  function times(p, t0) {
    var a = Astro.day(t0, p[2], p[3]), c = [];
    a.transits.forEach(function (x) { c.push({ s: x.t - HR, e: x.t + HR, v: 2, why: x.type === 'over' ? 'moon overhead' : 'moon underfoot' }); });
    if (a.moonrise) c.push({ s: a.moonrise - HR / 2, e: a.moonrise + HR / 2, v: 1, why: 'moonrise' });
    if (a.moonset) c.push({ s: a.moonset - HR / 2, e: a.moonset + HR / 2, v: 1, why: 'moonset' });
    if (a.sunrise) c.push({ s: a.sunrise - HR / 2, e: a.sunrise + 1.5 * HR, v: 1.2, why: 'first light' });
    if (a.sunset) c.push({ s: a.sunset - 1.5 * HR, e: a.sunset + HR / 2, v: 1.2, why: 'last light' });
    c.forEach(function (w) {
      [a.sunrise, a.sunset].forEach(function (s) { if (s && w.why.indexOf('light') < 0 && w.s < s + HR && w.e > s - HR) { w.v += 1.5; w.why += (s === a.sunrise ? ' + sunrise' : ' + sunset'); } });
    });
    c.forEach(function (w) { var mid = (w.s + w.e) / 2; if (a.dawn && a.dusk && (mid < a.dawn || mid > a.dusk)) w.v -= 1; }); // fly fishing is a daylight game
    c = c.filter(function (w) { return w.s >= t0 - HR && w.e <= t0 + DAY + HR; }).sort(function (x, y) { return y.v - x.v; });
    var pick = [];
    c.forEach(function (w) { if (pick.length < 2 && !pick.some(function (q) { return w.s < q.e && w.e > q.s; })) pick.push(w); });
    return { win: pick.sort(function (x, y) { return x.s - y.s; }), phase: a.phaseName, illum: a.illum, sunrise: a.sunrise, sunset: a.sunset };
  }
  function clock(t, off) { var d = new Date(t + off * 1000), h = d.getUTCHours(), m = d.getUTCMinutes(); return ((h % 12) || 12) + ':' + (m < 10 ? '0' : '') + m + (h < 12 ? 'a' : 'p'); }
  function dayName(t0, off, k) { if (k === 0) return 'Today'; return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(t0 + off * 1000 + 12 * HR).getUTCDay()]; }
  function wxWord(c) { return c == null ? '' : c === 0 ? 'Clear' : c <= 2 ? 'Partly cloudy' : c === 3 ? 'Cloudy' : c <= 48 ? 'Fog' : c <= 57 ? 'Drizzle' : c <= 67 ? 'Rain' : c <= 77 ? 'Snow' : c <= 82 ? 'Showers' : c <= 86 ? 'Snow showers' : 'Storms'; }
  function trend(dp) { return dp < -1.5 ? 'falling' : dp > 1.5 ? 'rising' : 'steady'; }
  function km(a, b, c, d) { var R = 6371, r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2); return 2 * R * Math.asin(Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y)); }
  function nearest(D, lat, lng) { var best = null, bd = 1e9; D.forEach(function (r) { (r.sp || []).forEach(function (p, i) { var d = km(lat, lng, p[2], p[3]); if (d < bd) { bd = d; best = { r: r, i: i, km: d }; } }); }); return best; }
  return { score: score, season: season, weather: weather, plainDays: plainDays, times: times, clock: clock, dayName: dayName, wxWord: wxWord, trend: trend, label: label, lvl: lvl, nearest: nearest, km: km };
})();
var BCAST = { wx: {}, spot: null };
var BC_COL = ['#3b4f63', '#8aa0b2', '#f2b84b', '#3fd0b5', '#7af0d8'];
(function () {
  const css = `.bc-row{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:none;border:0;border-top:1px solid var(--line);padding:10px 0;color:var(--text);font:inherit;cursor:pointer}
.bc-row:first-of-type{border-top:0}.bc-row.on{background:var(--panel2);border-radius:10px;padding:10px 8px}
.bc-num{flex:none;width:40px;height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:15px;color:#06221c}
.bc-strip{display:flex;gap:2px;margin-top:4px}.bc-strip i{display:block;width:12px;height:6px;border-radius:2px}
.bc-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin:10px 0}
.bc-day{border-radius:10px;padding:6px 2px;text-align:center;font-size:11px;line-height:1.25;color:#06221c}.bc-day b{display:block;font-size:16px}
.bc-dot{position:absolute;transform:translate(-50%,-50%);width:6px;height:6px;border-radius:99px;background:#fff;box-shadow:0 0 0 1.5px var(--bg);pointer-events:none}
.bc-wtag{font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);border:1px solid var(--line);border-radius:99px;padding:1px 6px;margin-left:6px}`;
  const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
})();
function bcWx(r) {
  const w = BCAST.wx[r.id];
  if (!w) { BCAST.wx[r.id] = { st: 'loading' }; BiteCast.weather(r.sp).then(d => { BCAST.wx[r.id] = { st: 'ok', d }; bcRerender(); }).catch(() => { BCAST.wx[r.id] = { st: 'fail' }; bcRerender(); }); return null; }
  return w.st === 'ok' ? w.d : null;
}
function bcRerender() { if (state.tab === 'biting' || state.tab === 'forecast') { const y = window.scrollY; render(); window.scrollTo(0, y); } }
function bcDays(r, i) { const W = bcWx(r); return W && W[i] ? W[i] : BiteCast.plainDays(r.sp[i]); }
function bcScores(r, i) { const d = bcDays(r, i); return { off: d.off, days: d.days.map(x => Object.assign({ t0: x.t0, w: x.wind != null ? x : null }, BiteCast.score(r, r.sp[i], x.t0, x.wind != null ? x : null))) }; }
function bcNum(n) { return `<span class="bc-num" style="background:${BC_COL[BiteCast.lvl(n)]}${n ? '' : ';color:var(--muted);box-shadow:inset 0 0 0 1px var(--line);background:transparent'}">${n || '–'}</span>`; }
// The spot list + the open spot's 7-day forecast
function bcAreaCard(r) {
  if (!r.sp || !r.sp.length) return '';
  const me = (() => { const sp = typeof spot === 'function' ? spot() : null; return sp && sp.lat != null ? [sp.lat, sp.lng] : null; })();
  const rows = r.sp.map((p, i) => ({ p, i, sc: bcScores(r, i), km: me ? distKm(me, [p[2], p[3]]) : null })).sort((a, b) => b.sc.days[0].n - a.sc.days[0].n);
  const open = BCAST.spot && BCAST.spot.r === r.id ? BCAST.spot.i : rows[0].i;
  const W = BCAST.wx[r.id], note = !W || W.st === 'loading' ? 'Loading the weather…' : W.st === 'fail' ? 'Weather didn’t load, so these use season and moon only.' : 'Season × moon × wind and pressure, updated every few hours.';
  return `${bcSpotCard(r, open)}<div class="card"><h2>Bite forecast: ${r.sp.length} spots</h2><div class="small muted" style="margin-bottom:4px">Best today first. ${note}</div>
  ${rows.map(x => `<button class="bc-row${x.i === open ? ' on' : ''}" data-bcspot="${r.id}|${x.i}">${bcNum(x.sc.days[0].n)}<span style="flex:1;min-width:0"><b>${esc(x.p[0])}</b><span class="bc-wtag">${esc(x.p[4])}</span><span class="small muted" style="display:block">${esc(x.p[1])} · ${esc(x.sc.days[0].label)}${x.km != null && x.km < 400 ? ' · ' + Math.round(x.km * 0.621) + ' mi' : ''}</span>
  <span class="bc-strip" aria-hidden="true">${x.sc.days.map(d => `<i style="background:${BC_COL[BiteCast.lvl(d.n)]}"></i>`).join('')}</span></span><span class="muted">›</span></button>`).join('')}</div>`;
}
function bcSpotCard(r, i) {
  const p = r.sp[i]; if (!p) return '';
  const sc = bcScores(r, i), d0 = sc.days[0], t = BiteCast.times(p, d0.t0), w = d0.w, m = d0.month;
  const fish = BiteCast.season(r, p, m).fish;
  return `<div class="card" id="bcSpot"><div class="muted small">${esc(p[1])} · ${esc(r.n)}</div><div class="hrow" style="gap:10px;margin-top:2px">${bcNum(d0.n)}<h2 style="flex:1;margin:0">${esc(p[0])}</h2></div>
  <div class="small" style="margin-top:8px">${esc(p[6])}</div>
  <div class="bc-days" role="list">${sc.days.map((d, k) => `<div class="bc-day" role="listitem" style="background:${d.n ? BC_COL[BiteCast.lvl(d.n)] : 'var(--panel2)'};${d.n ? '' : 'color:var(--muted)'}"><span>${BiteCast.dayName(d.t0, sc.off, k)}</span><b>${d.n || '–'}</b><span>${esc(d.label.replace(' season', ''))}</span></div>`).join('')}</div>
  <div class="small"><b>Best times today:</b> ${t.win.map(x => `${BiteCast.clock(x.s, sc.off)}–${BiteCast.clock(x.e, sc.off)} <span class="muted">(${esc(x.why)})</span>`).join(', ') || '—'}</div>
  <div class="small muted" style="margin-top:4px">${esc(t.phase)} (${Math.round(t.illum * 100)}%)${w ? ` · ${esc(BiteCast.wxWord(w.code))}, high ${Math.round(w.hi)}° · wind to ${Math.round(w.wind)} mph · pressure ${BiteCast.trend(w.dp)}` : ''}</div>
  ${fish.map(s => { const v = +s.m[m]; return `<div class="bt-sp"><div class="hrow"><b style="flex:1">${esc(s.n)}</b><span class="bt-tag bt-t${v}">${BITE_TAG[v]}</span></div>${v ? biteChips(s.f.slice(0, 4)) : '<div class="small muted">Out of season this month.</div>'}</div>`; }).join('')}
  <div class="small muted" style="margin-top:6px">Times are local to the spot. Spot points are approximate; check access and local rules before you go.</div></div>`;
}
function bcDots(r) {
  const X0 = -2.9670597283903604, Y1 = 1.5450740711745032, SC = 229.18311805232926;
  return (r.sp || []).map(p => { const px = (p[3] * Math.PI / 180 - X0) * SC / 560 * 100, py = (Y1 - 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * p[2] * Math.PI / 180))) * SC / 611 * 100; return `<span class="bc-dot" style="left:${px.toFixed(2)}%;top:${py.toFixed(2)}%"></span>`; }).join('');
}
// Wrap the area view: spot dots on the map, spot forecasts after the area card
{ const base = viewBiting; viewBiting = function () {
  let h = base.apply(this, arguments); const r = biteArea(); if (!r || !r.sp) return h;
  h = h.replace('</svg>', '</svg>' + bcDots(r)).replace(/Tap a dot to switch areas · (\d+) areas/, 'Tap a dot to switch areas · $1 areas, ' + BITE.data.reduce((n, x) => n + (x.sp || []).length, 0) + ' spots');
  const at = h.indexOf('<div class="card"><h2>Tie these now'), cut = at > 0 ? at : h.indexOf('<div class="card"><div class="hrow"><h2', 200);
  const card = bcAreaCard(r);
  return cut > 0 ? h.slice(0, cut) + card + h.slice(cut) : h + card;
}; }
// Forecast-screen card: the nearest spot's bite today
{ const base = bitingCard; bitingCard = function () {
  const h = base.apply(this, arguments); if (!h || !BITE.data) return h;
  const sp = typeof spot === 'function' ? spot() : null, loc = sp && sp.lat != null ? [sp.lat, sp.lng] : [state.settings.loc.lat, state.settings.loc.lng];
  const n = BiteCast.nearest(BITE.data, loc[0], loc[1]); if (!n || n.km > 300) return h;
  const sc = bcScores(n.r, n.i).days[0];
  const line = `<button class="bc-row" data-bcspot="${n.r.id}|${n.i}" data-bcgo="1" style="margin-top:6px;border-top:1px solid var(--line)">${bcNum(sc.n)}<span style="flex:1"><span class="small muted">Nearest bite forecast · ${Math.round(n.km * 0.621)} mi</span><b style="display:block">${esc(n.r.sp[n.i][0])}: ${esc(sc.label)} today</b></span><span class="muted">›</span></button>`;
  const at = h.lastIndexOf('<button class="btn ghost" data-biteopen');
  return at > 0 ? h.slice(0, at) + line + h.slice(at) : h;
}; }
document.addEventListener('click', e => {
  const t = e.target.closest('[data-bcspot]'); if (!t) return; e.preventDefault();
  const [rid, i] = t.dataset.bcspot.split('|'); BCAST.spot = { r: rid, i: +i };
  if (t.dataset.bcgo) { state.settings.biteArea = rid; Store.saveSettings(); state.tab = 'biting'; render(); }
  else { const y = window.scrollY; render(); window.scrollTo(0, y); }
  const el = document.getElementById('bcSpot'); if (el) el.scrollIntoView({ block: 'start', behavior: t.dataset.bcgo ? 'auto' : 'smooth' });
  if (window.Stats) Stats.track('bite_spot');
});
