// Checks run on every push (GitHub Actions) and locally: node src/test.js
// 1) index.html / sw.js / bite-alerts core.js are exactly what src/ builds (nobody edited generated files)
// 2) the page script parses   3) the forecast engine scores a sample day sensibly
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..'); let fail = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ff-'));
const coreBefore = fs.readFileSync(path.join(root, 'supabase/functions/bite-alerts/core.js'), 'utf8');
execFileSync(process.execPath, [path.join(__dirname, 'build.js'), tmp]);
const coreAfter = fs.readFileSync(path.join(root, 'supabase/functions/bite-alerts/core.js'), 'utf8');
for (const f of ['index.html', 'sw.js', 'manifest.webmanifest'])
  ok(fs.readFileSync(path.join(tmp, f), 'utf8') === fs.readFileSync(path.join(root, f), 'utf8'), `${f} matches src/ (edit src/ and run "node src/build.js", never the generated file)`);
ok(coreBefore === coreAfter, 'supabase/functions/bite-alerts/core.js matches src/');
execFileSync(process.execPath, [path.join(root, 'tackle/build.js'), path.join(tmp, 'tackle')]);
const tk = fs.readFileSync(path.join(tmp, 'tackle/index.html'), 'utf8');
ok(tk === fs.readFileSync(path.join(root, 'tackle/index.html'), 'utf8'), 'tackle/index.html matches tackle/src/ (run "node tackle/build.js")');
try { [...tk.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach(m => new vm.Script(m[1])); ok(true, 'Tackle Box script parses'); } catch (e) { ok(false, 'Tackle Box script parses: ' + e.message); }
const html = fs.readFileSync(path.join(tmp, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
try { scripts.forEach(s => new vm.Script(s)); ok(scripts.length > 0, `page script parses (${Math.round(scripts.join('').length / 1024)} KB)`); } catch (e) { ok(false, 'page script parses: ' + e.message); }
(async () => {
  const { Engine, SPECIES, speciesFits, regionOf, TIDE_CACHE } = await import(path.join(root, 'supabase/functions/bite-alerts/core.js'));
  const sp = { id: 'mayport', name: 'Mayport', water: 'inshore', lat: 30.398, lng: -81.428, station: { id: '8720218' } };
  const t0 = Date.UTC(2026, 10, 24) + 5 * 3600e3;
  TIDE_CACHE['8720218'] = Array.from({ length: 16 }, (_, i) => ({ t: t0 + (i - 4) * 6.2 * 3600e3, h: i % 2 ? .2 : 4.8, type: i % 2 ? 'L' : 'H' }));
  const day = Engine.buildDay(t0, sp, { lat: sp.lat, lng: sp.lng });
  const pool = SPECIES.filter(s => speciesFits(s, sp));
  const res = pool.map(s => Engine.scoreSpecies(day, s, { pressure: 'f', wind: 8, sky: 'partly', clarity: 'stained', wtemp: 64 }, { region: regionOf(sp.lat, sp.lng, sp.water) }));
  ok(pool.length >= 8 && pool.every(s => s.waters.includes('inshore')), `Mayport species list looks right (${pool.length})`);
  ok(res.every(r => r.day >= 0 && r.day <= 100 && r.series.length === 96), 'scores are 0-100 with 96 time steps');
  ok(day.ast.sunrise && day.ast.sunset && day.ast.sunset > day.ast.sunrise, 'sunrise/sunset computed');
  ok(!SPECIES.some(s => !Array.isArray(s.temp) || s.temp.length !== 4), 'every species has a temperature range');
  // advisories written in the forecast text must be flagged on the right days (safety)
  const hh = vm.runInNewContext('(' + fs.readFileSync(path.join(__dirname, 'natl.js'), 'utf8').match(/function headlineHazards[\s\S]*?\n}/)[0] + ')');
  const days = (t, from = '2026-12-27') => ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30'].map(d => { const r = hh([t], from, d); return r.gale ? 'G' : r.sca ? 'S' : '-'; }).join('');
  const cases = [['SMALL CRAFT ADVISORY IN EFFECT THROUGH MONDAY MORNING', 'SS--'], ['SMALL CRAFT ADVISORY IN EFFECT FROM 7 PM EST THIS EVENING THROUGH MONDAY MORNING', 'SS--'],
    ['SMALL CRAFT ADVISORY IN EFFECT FROM MONDAY EVENING THROUGH TUESDAY AFTERNOON', '-SS-'], ['GALE WARNING IN EFFECT UNTIL 6 AM EST TUESDAY', 'GGG-'], ['SMALL CRAFT ADVISORY IN EFFECT UNTIL 10 PM EST THIS EVENING', 'S---'],
    ['SMALL CRAFT SHOULD EXERCISE CAUTION', '----'], ['SMALL CRAFT ADVISORY IN EFFECT', 'S---'], ['TROPICAL STORM WARNING IN EFFECT', 'G---']];
  cases.forEach(([t, want]) => ok(days(t) === want, `advisory days: ${t} → ${days(t)}`));
  // rules: right Florida region, right season, and dated changes switch on by themselves
  const rc = vm.createContext({ natState: () => null, spot: () => null });
  vm.runInContext('const WEB_BUILD=true;' + ['regs.js', 'regs_se.js'].map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n') + fs.readFileSync(path.join(__dirname, 'app_web.js'), 'utf8').match(/function rulesState.*/)[0] + ';this.R={harvestLabel,flRegion,flRule,regStatus,ruleOn,SE_REGS,rulesState,st:(id,ymd,sp)=>regStatus(id,new Date(ymd+"T12:00:00").getTime(),sp)}', rc);
  const R = rc.R, at = (lat, lng, water = 'inshore') => ({ lat, lng, water });
  [['Mayport', 30.398, -81.428, 'ne'], ['Palatka', 29.65, -81.63, 'ne'], ['Ponce Inlet', 29.08, -80.92, 'ne'], ['Titusville', 28.62, -80.80, 'irl'], ['Stuart', 27.2, -80.2, 'irl'], ['Miami', 25.77, -80.14, 'se'], ['Key West', 24.55, -81.78, 'sw'], ['Islamorada', 24.92, -80.63, 'sw'], ['Flamingo', 25.14, -80.92, 'sw'],
    ['Naples', 26.13, -81.81, 'sw'], ['Fort Myers', 26.64, -81.87, 'ch'], ['Sarasota', 27.33, -82.55, 'sb'], ['Tampa', 27.9, -82.45, 'tb'], ['Cedar Key', 29.13, -83.04, 'bb'], ['Steinhatchee', 29.67, -83.4, 'bb'], ['Ochlockonee Bay', 29.98, -84.4, 'bb'], ['Apalachicola', 29.72, -84.98, 'pan'], ['Pensacola', 30.35, -87.2, 'pan']]
    .forEach(([n, la, ln, want]) => { const g = R.flRegion(at(la, ln)); ok(g && g.id === want, `FWC region: ${n} → ${g && g.id}`); });
  ok(!R.st('redfish', '2026-12-28', at(28.62, -80.80)).open, 'redfish cannot be kept in the Indian River Lagoon');
  ok(R.st('redfish', '2026-12-28', at(30.398, -81.428)).open, 'redfish open in Northeast Florida');
  ok(!R.st('trout', '2027-02-10', at(30.35, -87.2)).open && R.st('trout', '2027-03-01', at(30.35, -87.2)).open, 'Panhandle seatrout closed in February only');
  ok(!R.st('trout', '2026-12-31', at(28.62, -80.80)).open && R.st('trout', '2027-01-01', at(28.62, -80.80)).open, 'Indian River Lagoon seatrout reopens Jan 1');
  ok(!R.st('snook', '2027-01-31', at(25.77, -80.14)).open && R.st('snook', '2027-02-01', at(25.77, -80.14)).open && !R.st('snook', '2027-02-01', at(27.9, -82.45)).open, 'snook seasons differ by coast');
  // never call a fish OPEN without a confirmed rule
  const lab = (id, d, sp) => R.harvestLabel(R.st(id, d, sp));
  ok(lab('bonefish', '2026-12-29', at(24.55, -81.78)) === 'RELEASE ONLY', 'bonefish can never be kept in Florida');
  ok(lab('permit', '2027-05-10', at(24.92, -80.63)) === 'CLOSED' && lab('permit', '2027-08-01', at(24.92, -80.63)) === 'OPEN', 'permit closed Apr 1 to Jul 31 in the Keys');
  ok(lab('permit', '2027-05-10', at(25.70, -80.23)) === 'CLOSED' && lab('permit', '2027-05-10', at(25.79, -80.12)) === 'OPEN' && lab('permit', '2027-05-10', at(26.13, -81.81)) === 'OPEN', 'permit zone line: south Biscayne Bay in, Miami Beach and Naples out');
  ok(/^13"/.test(R.flRule('seabass', at(30.398, -81.428)).size) && /^10"/.test(R.flRule('seabass', at(29.13, -83.04)).size), 'black sea bass size differs by coast');
  ok(lab('tautog', '2026-12-29', at(30.398, -81.428)) === 'CHECK FIRST' && lab('snook', '2026-12-29', at(30.398, -81.428)) === 'CLOSED' && lab('reef', '2026-12-29', at(30.398, -81.1, 'offshore')) === 'CHECK FIRST', 'fish with no confirmed rule say Check first, never Open');
  const ga = d => R.ruleOn(R.SE_REGS.GA.sp.redfish, new Date(d + 'T12:00:00').getTime()).bag;
  ok(ga('2026-12-31') === '5 per person' && ga('2027-01-01') === '3 per person', 'Georgia redfish limit changes on Jan 1, 2027');
  ok(R.rulesState(at(41.5, -82.7)) === null && R.rulesState(at(27.9, -82.45)) === 'FL', 'an unknown state never gets Florida rules');
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(fail ? `\n${fail} check(s) failed` : '\nall checks passed'); process.exit(fail ? 1 : 0);
})();
