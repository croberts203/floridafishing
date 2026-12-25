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
  // T (water): tides on salt water (0.6 smallest range of the week .. 1.0 biggest) or river flow (1.0 normal .. 0.5 blown out)
  function score(r, p, t, w, T) {
    var m = new Date(t + 12 * HR).getUTCMonth(), se = season(r, p, m);
    if (!se.S) return { n: 0, label: label(0), fish: se.fish, month: m };
    var M = moonF(t + 12 * HR), W = wxF(w, p[4] === 'fresh');
    var mix = T == null ? 0.30 + 0.25 * M + 0.45 * W : 0.27 + 0.18 * M + 0.37 * W + 0.18 * T;
    // Strong wind shuts down fly fishing whatever else is right: from 20 mph on salt, 25 on fresh
    var lim = p[4] === 'fresh' ? 25 : 20, cap = w && w.wind > lim ? Math.max(0.45, 1 - (w.wind - lim) / 25) : 1;
    var n = Math.max(1, Math.round(100 * Math.pow(se.S, 0.75) * mix * cap));
    return { n: n, label: label(n), lvl: lvl(n), fish: se.fish, month: m, M: M, W: W, T: T };
  }
  // NOAA high/low predictions for 8 days (feet above MLLW). Resolves to [{t, h, type}] or null
  function noaa(id) {
    var k = 'n' + id, c = cache[k]; if (c && Date.now() - c.at < 6 * HR) return c.p;
    var d = new Date(Date.now() - DAY), bd = d.getUTCFullYear() + ('0' + (d.getUTCMonth() + 1)).slice(-2) + ('0' + d.getUTCDate()).slice(-2);
    var pr = fetch('https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=predictions&interval=hilo&datum=MLLW&time_zone=gmt&units=english&format=json&application=flytyingrecipes&range=216&begin_date=' + bd + '&station=' + id)
      .then(function (r) { return r.json(); }).then(function (j) { if (!j.predictions) throw new Error('no tides'); return j.predictions.map(function (x) { return { t: Date.parse(x.t.replace(' ', 'T') + ':00Z'), h: +x.v, type: x.type }; }); });
    cache[k] = { at: Date.now(), p: pr }; pr.catch(function () { delete cache[k]; }); return pr;
  }
  // Ocean model hourly sea level for spots with no station. Resolves to [hourly {t, h}] per spot (null where the model has no sea cell)
  function model(list) {
    var key = 'm' + list.map(function (p) { return p[2] + ',' + p[3]; }).join(';'), c = cache[key]; if (c && Date.now() - c.at < 6 * HR) return c.p;
    var u = 'https://marine-api.open-meteo.com/v1/marine?latitude=' + list.map(function (p) { return p[2]; }).join(',') + '&longitude=' + list.map(function (p) { return p[3]; }).join(',') + '&hourly=sea_level_height_msl&timezone=GMT&past_days=1&forecast_days=8&cell_selection=sea';
    var pr = fetch(u).then(function (r) { if (!r.ok) throw new Error('marine ' + r.status); return r.json(); }).then(function (j) {
      if (!Array.isArray(j)) j = [j];
      return j.map(function (x) { var H = x.hourly && x.hourly.sea_level_height_msl; if (!H || H.filter(function (v) { return v != null; }).length < 48) return null; return x.hourly.time.map(function (t, i) { return { t: Date.parse(t + 'Z'), h: H[i] }; }).filter(function (o) { return o.h != null; }); });
    });
    cache[key] = { at: Date.now(), p: pr }; pr.catch(function () { delete cache[key]; }); return pr;
  }
  // Tides for an area's spots: [{src, ext (NOAA only), rng: per-day range for the 7 days}] or null for fresh water / no data
  function tides(list, days) {
    var sea = list.map(function (p) { return p[4] !== 'fresh'; });
    var noStation = list.filter(function (p, i) { return sea[i] && !p[7]; });
    var mp = noStation.length ? model(noStation).catch(function () { return []; }) : Promise.resolve([]);
    return Promise.all([mp].concat(list.map(function (p, i) { return sea[i] && p[7] ? noaa(p[7]).catch(function () { return null; }) : Promise.resolve(null); }))).then(function (all) {
      var M = all[0], mi = 0;
      return list.map(function (p, i) {
        if (!sea[i]) return null;
        var d = days[i], src, pts, ext = null;
        if (p[7]) { ext = all[i + 1]; if (!ext) return null; src = 'noaa'; pts = ext; } else { pts = M[mi++]; if (!pts) return null; src = 'model'; }
        var rng = d.days.map(function (x) { var hs = pts.filter(function (o) { return o.t >= x.t0 && o.t < x.t0 + DAY; }).map(function (o) { return o.h; }); return hs.length > 1 ? Math.max.apply(null, hs) - Math.min.apply(null, hs) : null; });
        var mx = Math.max.apply(null, rng.filter(function (v) { return v != null; }).concat([0])), mn = Math.min.apply(null, rng.filter(function (v) { return v != null; }).concat([mx]));
        if (src === 'model' && mx < 0.15) return null; // too small to matter (or the model is guessing)
        return { src: src, ext: ext, stn: p[7], rng: rng, T: rng.map(function (v) { return v == null || mx <= mn ? null : 0.6 + 0.4 * (v - mn) / (mx - mn); }) };
      });
    });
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
  // US rivers: live USGS gauge flow against that gauge's normal for the month. Resolves to per-spot {src:'usgs', cfs, med, hi, trend, T[7]} or null
  function flows(list) {
    var ids = list.map(function (p) { return p[8] ? p[8][0] : null; }), uniq = ids.filter(function (x, i) { return x && ids.indexOf(x) === i; });
    if (!uniq.length) return Promise.resolve(list.map(function () { return null; }));
    var key = 'g' + uniq.join(','), c = cache[key];
    var pr = c && Date.now() - c.at < HR ? c.p : fetch('https://waterservices.usgs.gov/nwis/iv/?format=json&parameterCd=00060&period=P2D&sites=' + uniq.join(','))
      .then(function (r) { if (!r.ok) throw new Error('usgs ' + r.status); return r.json(); }).then(function (j) {
        var o = {}; j.value.timeSeries.forEach(function (ts) { var v = ts.values[0].value.map(function (x) { return { t: Date.parse(x.dateTime), q: +x.value }; }).filter(function (x) { return x.q >= 0; }); if (v.length) o[ts.sourceInfo.siteCode[0].value] = v; }); return o; });
    if (!c || pr !== c.p) { cache[key] = { at: Date.now(), p: pr }; pr.catch(function () { delete cache[key]; }); }
    return pr.then(function (o) {
      var m = new Date().getMonth();
      return list.map(function (p) {
        var g = p[8], v = g && o[g[0]]; if (!v) return null;
        var now = v[v.length - 1], ago = v.filter(function (x) { return x.t <= now.t - 22 * HR; }).pop() || v[0];
        var med = g[1][m], hi = g[2][m]; if (!med || !hi) return null;
        var q = now.q, F = q <= 0.4 * med ? 0.85 : q <= 1.3 * med ? 1 : q <= hi ? 0.95 : q <= 1.5 * hi ? 0.75 : 0.5;
        var rise = ago.q > 0 ? q / ago.q : 1, trend = rise > 1.15 ? 'rising' : rise < 0.87 ? 'falling' : 'steady';
        if (rise > 1.4) F *= 0.8; else if (rise < 0.85 && q > med) F = Math.min(1, F * 1.05);
        var lvl = q <= 0.4 * med ? 'very low' : q <= 0.75 * med ? 'low' : q <= 1.3 * med ? 'normal' : q <= hi ? 'a bit high' : q <= 1.5 * hi ? 'high' : 'very high';
        return { src: 'usgs', gid: g[0], cfs: q, med: med, hi: hi, trend: trend, lvl: lvl, T: [0, 1, 2, 3, 4, 5, 6].map(function (k) { return 0.85 + (F - 0.85) * Math.max(0, 1 - k / 3); }) };
      });
    });
  }
  // Best two windows: moon overhead/underfoot (2 h) and moonrise/set (1 h), better when they meet dawn or dusk
  function times(p, t0, tide) {
    var a = Astro.day(t0, p[2], p[3]), c = [];
    a.transits.forEach(function (x) { c.push({ s: x.t - HR, e: x.t + HR, v: 2, why: x.type === 'over' ? 'moon overhead' : 'moon underfoot' }); });
    if (a.moonrise) c.push({ s: a.moonrise - HR / 2, e: a.moonrise + HR / 2, v: 1, why: 'moonrise' });
    if (a.moonset) c.push({ s: a.moonset - HR / 2, e: a.moonset + HR / 2, v: 1, why: 'moonset' });
    if (a.sunrise) c.push({ s: a.sunrise - HR / 2, e: a.sunrise + 1.5 * HR, v: 1.2, why: 'first light' });
    if (a.sunset) c.push({ s: a.sunset - 1.5 * HR, e: a.sunset + HR / 2, v: 1.2, why: 'last light' });
    c.forEach(function (w) {
      [a.sunrise, a.sunset].forEach(function (s) { if (s && w.why.indexOf('light') < 0 && w.s < s + HR && w.e > s - HR) { w.v += 1.5; w.why += (s === a.sunrise ? ' + sunrise' : ' + sunset'); } });
    });
    // Moving water: NOAA times only (the model can be an hour off). A window inside 1-5 h after a high or low gets a lift
    var ext = tide && tide.src === 'noaa' && tide.ext ? tide.ext : null;
    if (ext) c.forEach(function (w) { var mid = (w.s + w.e) / 2; for (var i = 0; i < ext.length; i++) { var dt = mid - ext[i].t; if (dt > HR && dt < 5 * HR) { w.v += 0.6; w.why += ext[i].type === 'H' ? ' + outgoing tide' : ' + incoming tide'; break; } } });
    c.forEach(function (w) { var mid = (w.s + w.e) / 2; if (a.dawn && a.dusk && (mid < a.dawn || mid > a.dusk)) w.v -= 1; }); // fly fishing is a daylight game
    c = c.filter(function (w) { return w.s >= t0 - HR && w.e <= t0 + DAY + HR; }).sort(function (x, y) { return y.v - x.v; });
    var pick = [];
    c.forEach(function (w) { if (pick.length < 2 && !pick.some(function (q) { return w.s < q.e && w.e > q.s; })) pick.push(w); });
    var todayExt = ext ? ext.filter(function (e) { return e.t >= t0 && e.t < t0 + DAY; }) : [];
    return { win: pick.sort(function (x, y) { return x.s - y.s; }), phase: a.phaseName, illum: a.illum, sunrise: a.sunrise, sunset: a.sunset, tides: todayExt };
  }
  function clock(t, off) { var d = new Date(t + off * 1000), h = d.getUTCHours(), m = d.getUTCMinutes(); return ((h % 12) || 12) + ':' + (m < 10 ? '0' : '') + m + (h < 12 ? 'a' : 'p'); }
  function dayName(t0, off, k) { if (k === 0) return 'Today'; return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(t0 + off * 1000 + 12 * HR).getUTCDay()]; }
  function wxWord(c) { return c == null ? '' : c === 0 ? 'Clear' : c <= 2 ? 'Partly cloudy' : c === 3 ? 'Cloudy' : c <= 48 ? 'Fog' : c <= 57 ? 'Drizzle' : c <= 67 ? 'Rain' : c <= 77 ? 'Snow' : c <= 82 ? 'Showers' : c <= 86 ? 'Snow showers' : 'Storms'; }
  function trend(dp) { return dp < -1.5 ? 'falling' : dp > 1.5 ? 'rising' : 'steady'; }
  function km(a, b, c, d) { var R = 6371, r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2); return 2 * R * Math.asin(Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y)); }
  function nearest(D, lat, lng) { var best = null, bd = 1e9; D.forEach(function (r) { (r.sp || []).forEach(function (p, i) { var d = km(lat, lng, p[2], p[3]); if (d < bd) { bd = d; best = { r: r, i: i, km: d }; } }); }); return best; }
  return { flows: flows, tides: tides, score: score, season: season, weather: weather, plainDays: plainDays, times: times, clock: clock, dayName: dayName, wxWord: wxWord, trend: trend, label: label, lvl: lvl, nearest: nearest, km: km };
})();
var BCAST = { wx: {}, td: {}, spot: null };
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
  if (!w) { BCAST.wx[r.id] = { st: 'loading' }; BiteCast.weather(r.sp).then(d => { BCAST.wx[r.id] = { st: 'ok', d }; bcTd(r); bcRerender(); }).catch(() => { BCAST.wx[r.id] = { st: 'fail' }; bcTd(r); bcRerender(); }); return null; }
  return w.st === 'ok' ? w.d : null;
}
function bcTd(r) {
  if (BCAST.td[r.id]) return; BCAST.td[r.id] = { st: 'loading' };
  Promise.all([BiteCast.tides(r.sp, r.sp.map((p, i) => bcDays(r, i))).catch(() => []), BiteCast.flows(r.sp).catch(() => [])]).then(([t, f]) => { const d = r.sp.map((p, i) => t[i] || f[i] || null); BCAST.td[r.id] = { st: 'ok', d }; bcRerender(); }).catch(() => { BCAST.td[r.id] = { st: 'fail' }; });
}
function bcTide(r, i) { const t = BCAST.td[r.id]; return t && t.st === 'ok' ? t.d[i] : null; }
function bcSlug(n) { return n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s*\(.*\)/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
function bcBestK(days) { return days.reduce((b, x, j) => x.n > days[b].n ? j : b, 0); }
function bcRerender() { if (state.tab === 'biting' || state.tab === 'forecast') { const y = window.scrollY; render(); window.scrollTo(0, y); } }
function bcDays(r, i) { const W = bcWx(r); return W && W[i] ? W[i] : BiteCast.plainDays(r.sp[i]); }
function bcScores(r, i) { const d = bcDays(r, i), td = bcTide(r, i); return { off: d.off, td, days: d.days.map((x, k) => Object.assign({ t0: x.t0, w: x.wind != null ? x : null }, BiteCast.score(r, r.sp[i], x.t0, x.wind != null ? x : null, td ? td.T[k] : null))) }; }
function bcNum(n) { return `<span class="bc-num" style="background:${BC_COL[BiteCast.lvl(n)]}${n ? '' : ';color:var(--muted);box-shadow:inset 0 0 0 1px var(--line);background:transparent'}">${n || '–'}</span>`; }
// The spot list + the open spot's 7-day forecast
function bcAreaCard(r) {
  if (!r.sp || !r.sp.length) return '';
  const me = (() => { const sp = typeof spot === 'function' ? spot() : null; return sp && sp.lat != null ? [sp.lat, sp.lng] : null; })();
  const rows = r.sp.map((p, i) => ({ p, i, sc: bcScores(r, i), km: me ? distKm(me, [p[2], p[3]]) : null })).sort((a, b) => b.sc.days[0].n - a.sc.days[0].n);
  const open = BCAST.spot && BCAST.spot.r === r.id ? BCAST.spot.i : rows[0].i;
  const W = BCAST.wx[r.id], note = !W || W.st === 'loading' ? 'Loading the weather…' : W.st === 'fail' ? 'Weather didn’t load, so these use season and moon only.' : 'Season × moon × wind and pressure, plus tides or river flow where measured.';
  return `${bcSpotCard(r, open)}<div class="card"><h2>Bite forecast: ${r.sp.length} spots</h2><div class="small muted" style="margin-bottom:4px">Best today first. ${note}</div>
  ${rows.map(x => `<button class="bc-row${x.i === open ? ' on' : ''}" data-bcspot="${r.id}|${x.i}">${bcNum(x.sc.days[0].n)}<span style="flex:1;min-width:0"><b>${esc(x.p[0])}</b><span class="bc-wtag">${esc(x.p[4])}</span><span class="small muted" style="display:block">${esc(x.p[1])} · ${esc(x.sc.days[0].label)}${(() => { const b = bcBestK(x.sc.days); return b && x.sc.days[b].n > x.sc.days[0].n + 2 ? ' · best ' + BiteCast.dayName(x.sc.days[b].t0, x.sc.off, b) + ' ' + x.sc.days[b].n : ''; })()}${x.km != null && x.km < 400 ? ' · ' + Math.round(x.km * 0.621) + ' mi' : ''}</span>
  <span class="bc-strip" aria-hidden="true">${x.sc.days.map(d => `<i style="background:${BC_COL[BiteCast.lvl(d.n)]}"></i>`).join('')}</span></span><span class="muted">›</span></button>`).join('')}</div>`;
}
function bcSpotCard(r, i) {
  const p = r.sp[i]; if (!p) return '';
  const sc = bcScores(r, i), d0 = sc.days[0], t = BiteCast.times(p, d0.t0, sc.td), w = d0.w, m = d0.month, td = sc.td;
  const fish = BiteCast.season(r, p, m).fish;
  return `<div class="card" id="bcSpot"><div class="muted small">${esc(p[1])} · ${esc(r.n)}</div><div class="hrow" style="gap:10px;margin-top:2px">${bcNum(d0.n)}<h2 style="flex:1;margin:0">${esc(p[0])}</h2></div>
  <div class="small" style="margin-top:8px">${esc(p[6])}</div><button class="bt-more" data-bcshare="${r.id}/${bcSlug(p[0])}" data-bcname="${esc(p[0])}" style="padding:4px 0;min-height:32px">↗ Share this spot</button>
  <div class="bc-days" role="list">${sc.days.map((d, k) => `<div class="bc-day" role="listitem"${d.n && k === bcBestK(sc.days) ? ' title="Best day this week"' : ''} style="${d.n && k === bcBestK(sc.days) ? 'outline:3px solid var(--text);outline-offset:2px;' : ''}background:${d.n ? BC_COL[BiteCast.lvl(d.n)] : 'var(--panel2)'};${d.n ? '' : 'color:var(--muted)'}"><span>${BiteCast.dayName(d.t0, sc.off, k)}</span><b>${d.n || '–'}</b><span>${esc(d.label.replace(' season', ''))}</span></div>`).join('')}</div>
  <div class="small"><b>Best times today:</b> ${t.win.map(x => `${BiteCast.clock(x.s, sc.off)}–${BiteCast.clock(x.e, sc.off)} <span class="muted">(${esc(x.why)})</span>`).join(', ') || '—'}</div>
  <div class="small muted" style="margin-top:4px">${esc(t.phase)} (${Math.round(t.illum * 100)}%)${w ? ` · ${esc(BiteCast.wxWord(w.code))}, high ${Math.round(w.hi)}° · wind to ${Math.round(w.wind)} mph · pressure ${BiteCast.trend(w.dp)}` : ''}</div>
  ${td && td.src === 'usgs' ? `<div class="small" style="margin-top:4px"><b>River flow:</b> ${Math.round(td.cfs).toLocaleString()} cfs, ${td.trend} · ${esc(td.lvl)} for ${BITE_MN[new Date().getMonth()]} (normal ≈ ${td.med.toLocaleString()} cfs) <span class="muted">· USGS gauge ${esc(td.gid)}</span></div>` : ''}
  ${td && td.src !== 'usgs' ? `<div class="small" style="margin-top:4px"><b>Tides:</b> ${td.src === 'noaa' ? (t.tides.map(e => `${e.type === 'H' ? 'High' : 'Low'} ${BiteCast.clock(e.t, sc.off)} (${e.h.toFixed(1)} ft)`).join(' · ') || '—') + ` <span class="muted">· NOAA station ${esc(td.stn)}</span>` : `${d0.T != null && d0.T > 0.85 ? 'Big' : d0.T != null && d0.T < 0.75 ? 'Small' : 'Average'} tides today for this week <span class="muted">· ocean model, no times (it can be an hour off)</span>`}</div>` : ''}
  ${fish.map(s => { const v = +s.m[m]; return `<div class="bt-sp"><div class="hrow"><b style="flex:1">${esc(s.n)}</b><span class="bt-tag bt-t${v}">${BITE_TAG[v]}</span></div>${v ? biteChips(s.f.slice(0, 4)) : '<div class="small muted">Out of season this month.</div>'}</div>`; }).join('')}
  <div class="small muted" style="margin-top:6px">Times are local to the spot. Check access and local rules before you go. Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>)${td && td.src === 'noaa' ? ', tides by NOAA' : td && td.src === 'usgs' ? ', river flow by USGS' : td ? ', tide model via Open-Meteo' : ''}.</div></div>`;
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

// Spot links: fishforecast.net/#spot=<area>/<spot-slug>
document.addEventListener('click', e => {
  const t = e.target.closest('[data-bcshare]'); if (!t) return; e.preventDefault();
  const u = location.origin + location.pathname + '#spot=' + t.dataset.bcshare, title = t.dataset.bcname + ' bite forecast';
  if (navigator.share) navigator.share({ title, url: u }).catch(() => {});
  else if (navigator.clipboard) navigator.clipboard.writeText(u).then(() => { t.textContent = 'Link copied ✓'; }).catch(() => { t.textContent = u; });
  else t.textContent = u;
});
function bcFromHash() {
  const m = (location.hash || '').match(/^#spot=([a-z]+)\/([a-z0-9-]+)$/); if (!m) return false;
  const go = () => { const r = BITE.data.find(x => x.id === m[1]); if (!r) return; const i = r.sp.findIndex(p => bcSlug(p[0]) === m[2]); if (i < 0) return;
    state.settings.biteArea = r.id; BCAST.spot = { r: r.id, i }; state.tab = 'biting'; history.replaceState(null, '', location.pathname + location.search); render();
    setTimeout(() => { const el = document.getElementById('bcSpot'); if (el) el.scrollIntoView({ block: 'start' }); }, 50); };
  if (BITE.data) go(); else { biteLoad(); const iv = setInterval(() => { if (BITE.data) { clearInterval(iv); go(); } else if (BITE.failed) clearInterval(iv); }, 200); }
  return true;
}
window.addEventListener('hashchange', bcFromHash);
setTimeout(bcFromHash, 0);
