// Rebuilds src/tide_places.json, the facts behind the tide chart pages (tides/). Run it only to add a place or refresh the figures:
//   mkdir /tmp/t && cd /tmp/t && npm init -y && npm i @neaps/tide-database @neaps/tide-predictor && cp <repo>/src/tide_places.build.mjs . && node tide_places.build.mjs <repo>/src/tide_places.json
// Station ids, positions, harmonics and offsets are NOAA CO-OPS public-domain data, read through the open tide-database package.
// The figures here are only averages for the text. The tide tables on the pages always come live from NOAA.
import * as D from '@neaps/tide-database';
import { createTidePredictor } from '@neaps/tide-predictor';
import fs from 'node:fs';
const E = 'America/New_York', C = 'America/Chicago', P = 'America/Los_Angeles';
// [name, state, NOAA station, time zone, slug of its fishing times page ('' = none)]
const PLACES = [
  ['Jacksonville Beach', 'FL', '8720291', E, 'jacksonville-fl'], ['Mayport', 'FL', '8720218', E, 'jacksonville-fl'], ['Jacksonville', 'FL', '8720226', E, 'jacksonville-fl'], ['Fernandina Beach', 'FL', '8720030', E, 'jacksonville-fl'],
  ['St. Augustine', 'FL', '8720587', E, 'st-augustine-fl'], ['Daytona Beach', 'FL', '8721120', E, 'daytona-beach-fl'], ['Cocoa Beach', 'FL', '8721649', E, 'titusville-fl'], ['Sebastian Inlet', 'FL', '8722004', E, 'sebastian-inlet-fl'],
  ['Stuart', 'FL', '8722357', E, 'stuart-fl'], ['Miami', 'FL', '8723170', E, 'miami-fl'], ['Islamorada', 'FL', '8723808', E, 'islamorada-fl'], ['Key West', 'FL', '8724580', E, 'key-west-fl'],
  ['Naples', 'FL', '8725110', E, 'naples-fl'], ['Fort Myers', 'FL', '8725520', E, 'fort-myers-fl'], ['Sarasota', 'FL', '8726083', E, 'sarasota-fl'], ['Tampa Bay', 'FL', '8726520', E, 'tampa-bay-fl'], ['Clearwater Beach', 'FL', '8726724', E, 'tampa-bay-fl'],
  ['Crystal River', 'FL', '8727343', E, 'crystal-river-fl'], ['Cedar Key', 'FL', '8727520', E, 'crystal-river-fl'], ['Apalachicola', 'FL', '8728690', E, 'apalachicola-fl'], ['Panama City Beach', 'FL', '8729210', C, 'destin-fl'],
  ['Destin', 'FL', '8729511', C, 'destin-fl'], ['Pensacola', 'FL', '8729840', C, 'pensacola-fl'], ['Gulf Shores', 'AL', '8731269', C, 'gulf-shores-al'],
  ['Tybee Island', 'GA', '8670870', E, 'savannah-ga'], ['Savannah', 'GA', '8670681', E, 'savannah-ga'], ['Hilton Head', 'SC', '8669167', E, 'hilton-head-sc'], ['Charleston', 'SC', '8665530', E, 'charleston-sc'], ['Myrtle Beach', 'SC', '8661070', E, ''],
  ['Wrightsville Beach', 'NC', '8658163', E, 'wilmington-nc'], ['Outer Banks', 'NC', '8652226', E, 'outer-banks-nc'], ['Virginia Beach', 'VA', '8639168', E, 'virginia-beach-va'], ['Ocean City', 'MD', '8570283', E, 'ocean-city-md'],
  ['Cape May', 'NJ', '8536110', E, 'cape-may-nj'], ['Montauk', 'NY', '8510560', E, 'montauk-ny'], ['Newport', 'RI', '8452660', E, 'newport-ri'], ['Chatham, Cape Cod', 'MA', '8447435', E, 'cape-cod-ma'],
  ['Galveston', 'TX', '8771450', C, 'galveston-tx'], ['Port Aransas', 'TX', '8775237', C, 'port-aransas-tx'], ['South Padre Island', 'TX', '8779748', C, 'south-padre-island-tx'], ['San Diego', 'CA', '9410170', P, 'san-diego-ca'],
];
const all = D.allStations.filter(s => s.kind === 'tide' && String(s.id).startsWith('noaa/')), byId = new Map(all.map(s => [s.id, s]));
const FT = 3.28084, HR = 36e5, YEAR = 2027, Y0 = Date.UTC(YEAR, 0, 1), Y1 = Date.UTC(YEAR + 1, 0, 1);
function ext(s, a, b) { // high and low tides, feet above MLLW, the way NOAA works them out for main and secondary stations
  const ref = s.offsets ? byId.get(s.offsets.reference) : s; if (!ref) return null;
  const hc = ref.harmonic_constituents; if (!hc || !hc.length || !ref.datums || ref.datums.MLLW == null) return null;
  const off = (ref.datums.MSL ?? ref.datums.MTL) - ref.datums.MLLW;
  const o = s.offsets && { height: { high: 1, low: 1, type: 'ratio' }, time: s.offsets.time };
  return createTidePredictor(hc, { offset: off }).getExtremesPrediction({ start: new Date(a), end: new Date(b), ...(o ? { offsets: o } : {}) }).map(e => {
    let h = e.level; if (s.offsets) { const k = e.high ? s.offsets.height.high : s.offsets.height.low; h = s.offsets.height.type === 'fixed' ? h + k : h * k; }
    return { t: +e.time, h: h * FT, H: e.high };
  });
}
const med = a => { a = [...a].sort((x, y) => x - y); return a[a.length >> 1]; };
const ranges = x => x.slice(1).map((e, i) => Math.abs(e.h - x[i].h));
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const km = (a, b) => Math.hypot(a.latitude - b.latitude, (a.longitude - b.longitude) * Math.cos(a.latitude * Math.PI / 180)) * 111.2;
const out = [];
for (const [name, st, id, tz, times] of PLACES) {
  const s = byId.get('noaa/' + id); if (!s) throw new Error('no station ' + id);
  const x = ext(s, Y0, Y1), r = ranges(x), one = 1 - (x.filter(e => e.H).length / 365 - 1) / .93; // share of days with a single high tide
  const daily = {}; x.forEach(e => { const d = Math.floor((e.t - 5 * HR) / 864e5); (daily[d] = daily[d] || []).push(e.h); });
  const dr = Object.values(daily).filter(a => a.length > 1).map(a => Math.max(...a) - Math.min(...a)).sort((a, b) => a - b);
  const m0 = ext(s, Y0, Y0 + 60 * 864e5), near = [], seen = new Set([s.name.toLowerCase(), name.toLowerCase()]);
  for (const [o, d] of all.filter(o => o !== s).map(o => [o, km(s, o)]).filter(v => v[1] < 32).sort((a, b) => a[1] - b[1])) {
    if (near.length >= 8) break;
    const key = o.name.toLowerCase(); if (seen.has(key) || d < .8 || !o.quality?.accepted || !/^\d{7}$/.test(o.source.id) || near.some(n => km(n.o, o) < 1.2)) continue;
    const y = ext(o, Y0 - 864e5, Y0 + 61 * 864e5); if (!y) continue;
    const lag = H => { const b = y.filter(e => e.H === H), v = m0.filter(e => e.H === H).map(e => { let q = null; for (const f of b) if (q == null || Math.abs(f.t - e.t) < Math.abs(q)) q = f.t - e.t; return q / 6e4; }); const m = med(v); return med(v.map(z => Math.abs(z - m))) > 25 ? null : Math.round(m); };
    const hi = lag(true), lo = lag(false); if (hi == null || lo == null || Math.abs(hi - lo) > 90) continue;
    if (/beach/i.test(o.name) && !o.name.includes('(') && Math.abs(hi) > 60) continue; // a "beach" gauge that sits on the river behind it would mislead
    seen.add(key); near.push({ o, n: o.name, id: o.source.id, km: +d.toFixed(1), hi, lo, r: +mean(ranges(y)).toFixed(1) });
  }
  out.push({ name, st, id, station: s.name, lat: +s.latitude.toFixed(4), lng: +s.longitude.toFixed(4), tz, times, range: +mean(r).toFixed(1), small: +dr[Math.floor(dr.length * .03)].toFixed(1), big: +dr[Math.floor(dr.length * .97)].toFixed(1), single: +Math.max(0, Math.min(1, one)).toFixed(2), near: near.map(({ o, ...n }) => n) });
}
fs.writeFileSync(process.argv[2], '[\n' + out.map(o => JSON.stringify(o)).join(',\n') + '\n]\n');
for (const o of out) console.log(o.name, '|', o.station, '| range', o.range, `(${o.small}-${o.big})`, 'single', o.single, '|', o.near.map(n => `${n.n} ${n.hi}/${n.lo} ${n.r}`).join('; '));
