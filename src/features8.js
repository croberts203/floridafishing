// ===== Hatch Match (freshwater): photo of the bugs in the river -> what's hatching -> flies to tie =====
// The feature lives in Fly Bench (app.flytyingrecipes.org/hatchmatch/) and is loaded from there, so both apps
// always run the same version. Same Supabase project and login, so Hatch Match Pro unlocks in both.
var HM_APP = 'https://app.flytyingrecipes.org';
var HM_WATERS = ['fresh', 'greatlakes'];
var HMX = { st: 'idle', inst: null };
function hatchOn(sp) { return WEB && featOn('hatchmatch') && sp && HM_WATERS.includes(sp.water); }
function hatchCard(sp) {
  if (!hatchOn(sp)) return '';
  return `<button class="hmcta" data-hatch="1" aria-label="Open Hatch Match"><span class="hmcta-t"><b>Hatch Match</b><span>What are the fish eating here? Photograph the bugs and get the flies to tie for today's water.</span></span><span class="hmcta-go">Scan bugs</span></button>`;
}
function hmLoadAssets() {
  if (HMX.st === 'ok') return Promise.resolve();
  if (HMX.p) return HMX.p;
  const css = href => new Promise(res => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = l.onerror = res; document.head.appendChild(l); });
  const js = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('load ' + src)); document.head.appendChild(s); });
  HMX.st = 'loading';
  HMX.p = Promise.all([
    css('https://fonts.googleapis.com/css2?family=Manrope:wght@500;700;800&family=Nunito+Sans:opsz,wght@6..12,400;6..12,600;6..12,700&display=swap'),
    css(HM_APP + '/hatchmatch/hm-base.css'), css(HM_APP + '/hatchmatch/hatchmatch.css'),
    js(HM_APP + '/hatchmatch/data.js'), js(HM_APP + '/billing.js'),
  ]).then(() => { HMX.st = 'ok'; }).catch(e => { HMX.st = 'error'; HMX.p = null; throw e; });
  return HMX.p;
}
// Conditions this app already knows for the day, handed to Hatch Match so the user doesn't enter them twice.
function hmCond() {
  const c = cond(), sp = spot();
  const sky = { sun: 'sun', partly: 'partly', overcast: 'overcast', rain: 'rain' }[c.sky] || '';
  return { sky, clarity: ['clear', 'stained', 'muddy'].includes(c.clarity) ? c.clarity : '', waterF: c.wtemp || null, wind: c.wind ?? null, source: 'Fish Bite Forecast for ' + (sp ? sp.name : 'this spot') };
}
async function openHatch() {
  let ov = document.getElementById('hmov');
  if (!ov) {
    ov = document.createElement('div'); ov.id = 'hmov'; ov.className = 'hmov';
    ov.innerHTML = `<div class="hmov-bar"><button class="hmov-back" data-hmclose="1">‹ Forecast</button><span class="hmov-t">Hatch Match <small>by Fly Bench</small></span></div><div class="hmov-body"><div id="hmroot"><p class="small muted" style="padding:20px">Loading Hatch Match…</p></div></div>`;
    document.body.appendChild(ov);
    ov.addEventListener('click', e => { if (e.target.closest('[data-hmclose]')) closeHatch(); });
  }
  ov.style.display = 'flex'; document.documentElement.classList.add('hmlock');
  history.pushState({ hm: 1 }, '');
  try { await hmLoadAssets(); } catch (e) { document.getElementById('hmroot').innerHTML = '<p class="small" style="padding:20px">Couldn’t load Hatch Match. Check your connection and try again.</p>'; return; }
  const root = document.getElementById('hmroot');
  const requireUser = () => { closeHatch(); state.tab = 'settings'; render(); window.scrollTo(0, 0); toast('Sign in (same account as Fly Bench) to use photo ID'); };
  if (window.TTBilling && !TTBilling._init) { TTBilling._init = true; TTBilling.init({ sb: Cloud.sb, user: Cloud.user, requireUser, toast }); }
  if (!HMX.inst) {
    const { mountHatchMatch } = await import(HM_APP + '/hatchmatch/hatchmatch.js');
    const sp = spot(), still = sp.water === 'greatlakes' || (typeof fwKindOf === 'function' && ['lake', 'pond', 'reservoir'].includes(fwKindOf(sp)));
    HMX.inst = mountHatchMatch(root, { sb: Cloud.sb, user: Cloud.user, embedded: true, toast, requireUser, billing: window.TTBilling, cond: hmCond(),
      region: sp.lat != null && window.HM ? HM.regionFromLatLng(sp.lat, sp.lng) : undefined, water: still ? 'still' : undefined,
      openFly: id => { const known = (FLYDATA.rows || []).some(r => r.flies && String(r.flies.id) === String(id)); if (known) openFly(id); else window.open(HM_APP + '/#fly=' + id, '_blank', 'noopener'); } });
    HMX.uid = Cloud.user && Cloud.user.id;
  } else {
    const uid = Cloud.user && Cloud.user.id;
    if (uid !== HMX.uid) { HMX.uid = uid; HMX.inst.setUser(Cloud.user); if (window.TTBilling) TTBilling.setUser(Cloud.user); }
    HMX.inst.attach(root);
  }
}
function closeHatch(fromPop) {
  const ov = document.getElementById('hmov'); if (!ov || ov.style.display === 'none') return;
  ov.style.display = 'none'; document.documentElement.classList.remove('hmlock');
  if (!fromPop && history.state && history.state.hm) history.back();
}
window.addEventListener('popstate', () => closeHatch(true));
document.addEventListener('click', e => { const t = e.target.closest('[data-hatch]'); if (t) { e.preventDefault(); openHatch(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !document.querySelector('.hm-pay')) closeHatch(); });
if (location.hash === '#hatch') setTimeout(() => { history.replaceState(null, '', location.pathname + location.search); openHatch(); }, 600);
