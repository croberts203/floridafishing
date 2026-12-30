// ===== Bite alerts in the iPhone and Android apps =====
// Browser notifications don't exist inside the apps. Instead the page works out each alert rule for the next 7 days
// and hands the list to the phone (FBNative.notifySet in mobile/App.js), which shows them on time with no signal.
// Runs again each time the app is open, so the list follows the newest forecast.
var PHONE_ALERTS = !!(window.FBNative && window.FBNative.notifySet);
var PHONEAL = { ok: false, canAsk: true, sig: '', timer: 0, count: null };
function phoneAlertStatus() {
  FBNative.notifyStatus().then(s => { const ch = ALERT.push !== s.on; ALERT.push = s.on; PHONEAL.canAsk = s.canAsk; if (ch) render(); if (s.on) phoneAlertsSoon(); }).catch(() => { });
}
async function phoneAlertsOn() {
  try {
    const s = await FBNative.notifyEnable(); ALERT.push = s.on; PHONEAL.canAsk = s.canAsk;
    if (s.on) { toast('Notifications are on for this phone'); PHONEAL.sig = ''; phoneAlertsSoon(); }
    render();
  } catch (e) { toast('Couldn’t turn on notifications'); }
}
function phoneAlertLine() {
  if (ALERT.push) return `<div class="small" style="margin-top:6px">✅ Notifications are on for this phone.${PHONEAL.count ? ` ${PHONEAL.count} coming up in the next 7 days.` : ''} <a href="#" data-pushtest="1">Send a test</a></div>`;
  if (!PHONEAL.canAsk) return `<div class="small" style="margin-top:6px">Notifications are off for this app.</div><button class="btn" data-phoneset="1" style="margin-top:8px">Open Settings</button>`;
  return '<button class="btn" data-pushon="1" style="margin-top:10px">Turn on notifications on this phone</button>';
}
// One alert rule on one day: the best species and 2-hour window, lowered for rough water like the week planner
function ruleBest(rule, sp, t0) {
  let pool = SPECIES.filter(s => speciesFits(s, sp));
  if (rule.species && rule.species !== 'auto') pool = pool.filter(s => s.id === rule.species);
  if (!pool.length) return null;
  const day = getDay(t0, sp), c = condAt(sp, t0), opts = { fly: !!rule.fly, usePatterns: state.settings.usePatterns, catches: state.catches, region: spotRegion(sp) };
  const best = pool.map(s => Engine.scoreSpecies(day, s, c, opts)).sort((a, b) => b.day - a.day)[0];
  return best ? { best, v: best.day * safety(sp, t0).f } : null;
}
// When to send it: 2 hours before the window, but for a bite before 7 AM, 7 PM the evening before. Morning summaries: 5:30 AM.
function alertTime(rule, t0, start) {
  if (rule.days === 'daily') return t0 + 5.5 * 36e5;
  return start - t0 < 7 * 36e5 ? t0 - 5 * 36e5 : start - 2 * 36e5;
}
function phoneAlertList(rules, now = Date.now()) {
  const out = [], today = midnight(now), mine = spots();
  for (const rule of rules || []) {
    if (!rule.enabled || !rule.spot) continue;
    const sp = mine.find(s => s.id === rule.spot.id); if (!sp || sp.lat == null) continue;
    for (let i = 0; i < 7; i++) {
      const t0 = midnight(today + i * 864e5 + 36e5), dow = wall(t0 + 432e5).getDay();
      if (rule.days === 'weekend' && dow !== 0 && dow !== 6) continue;
      const b = ruleBest(rule, sp, t0); if (!b || !b.best.bestStart) continue;
      if (rule.days !== 'daily' && b.v < rule.min_score) continue;
      const at = alertTime(rule, t0, b.best.bestStart); if (at <= now) continue;
      const tz = spotTz(sp) || undefined, tm = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZone: tz });
      const n = Math.round(b.v), when = new Date(b.best.bestStart).toLocaleDateString([], { weekday: 'long', timeZone: tz });
      out.push({ at, title: `${b.best.sp.name} at ${sp.name}: ${n} (${Engine.rating(n)[0].toLowerCase()})`,
        body: `Best bite ${when} ${tm(b.best.bestStart)} to ${tm(b.best.bestEnd)}. Check the latest forecast and advisories before you go.`, hash: '#forecast' });
    }
  }
  return out.sort((a, b) => a.at - b.at).slice(0, 40);
}
function phoneAlertsSoon(ms = 2500) { if (!PHONE_ALERTS) return; clearTimeout(PHONEAL.timer); PHONEAL.timer = setTimeout(phoneAlertsSync, ms); }
async function phoneAlertsSync() {
  if (!PHONE_ALERTS || !PHONEAL.ok || ALERT.rules == null || !ALERT.push) return; // ok = rules really loaded; with no signal, keep what's already set
  try {
    const list = phoneAlertList(ALERT.rules), sig = JSON.stringify(list); if (sig === PHONEAL.sig) return;
    const r = await FBNative.notifySet(list); PHONEAL.sig = sig;
    if (PHONEAL.count !== r.scheduled) { PHONEAL.count = r.scheduled; if (state.tab === 'settings') render(); }
  } catch (e) { console.warn('phone alerts', e); }
}
if (PHONE_ALERTS) {
  const start = () => { loadAlerts(); phoneAlertsSoon(12000); }; // give tides and weather a moment to arrive
  setTimeout(start, 4000); setInterval(phoneAlertsSync, 5 * 60e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { phoneAlertStatus(); phoneAlertsSoon(6000); } });
}
