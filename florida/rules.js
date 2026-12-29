// Built by src/season_pages.js. Do not edit.
function dayState(r, y) {
  if (r.noKeep) return 'release';
  if (r.check) return 'check';
  if (r.next && y >= r.next.from) r = Object.assign({}, r, r.next);
  if (r.windows || r.closedThrough) {
    if ((r.windows || []).some(w => y >= w[0] && y <= w[1])) return 'open';
    return (r.windows || []).some(w => y < w[0]) || (r.closedThrough && y <= r.closedThrough) ? 'closed' : 'check';
  }
  const p = y.split('-').map(Number);
  return closedUntil(r.closed, new Date(p[0], p[1] - 1, p[2], 12)) ? 'closed' : 'open';
}
function addDay(y, n) { const p = y.split('-').map(Number), d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)); return d.toISOString().slice(0, 10); }
function niceDay(y) { const p = y.split('-').map(Number); return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][p[1] - 1] + ' ' + p[2] + ', ' + p[0]; }
function status(r, y) { const s = dayState(r, y); for (let i = 1; i < 380; i++) if (dayState(r, addDay(y, i)) !== s) return { s, last: addDay(y, i - 1), then: dayState(r, addDay(y, i)), on: addDay(y, i) }; return { s }; }
function statusText(st) {
  if (st.s === 'release') return ['Release only', 'This fish may not be kept here.'];
  if (st.s === 'check') return ['Check FWC', 'We have no confirmed open date for today. Do not keep one until FWC says it is open.'];
  if (st.s === 'open') return ['Open', st.last ? 'Last open day: ' + niceDay(st.last) + '.' : 'Open all year.'];
  return ['Closed', st.then === 'open' ? 'Opens ' + niceDay(st.on) + '.' : 'Closed through ' + niceDay(st.last) + '.'];
}
function checkFish(r, len, st) {
  const L = len + '"';
  if (st.s === 'release') return [0, 'Let it go. This fish may not be kept here.'];
  if (st.s === 'closed') return [0, 'Let it go. The season is closed here today.'];
  if (r.min && len < r.min) return [0, 'Let it go. ' + L + ' is under the ' + r.min + '" minimum.'];
  if (r.max && len > r.max && !r.over) return [0, 'Let it go. ' + L + ' is over the ' + r.max + '" maximum.'];
  if (st.s === 'check') return [0, 'The size is fine, but we have no confirmed open date for today. Check FWC first.'];
  if (r.max && len > r.max) return [1, L + ' is over the slot. ' + r.over];
  return [1, (r.min ? 'Legal size' : 'No size limit') + ', and the season is open. Limit: ' + r.bag + '.'];
}
function closedUntil(ranges, t) {
  const d = new Date(t), md = (d.getMonth() + 1) * 100 + d.getDate();
  for (const [sm, sd, em, ed] of ranges || []) {
    const a = sm * 100 + sd, b = em * 100 + ed;
    if (a <= b ? (md >= a && md <= b) : (md >= a || md <= b)) return em === 2 && ed >= 28 ? 'the end of February' : `${['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][em]} ${ed}`;
  }
  return null;
}
function flRegion(sp) {
  if (!sp || sp.lat == null || sp.water === 'fresh') return null;
  const { lat, lng } = sp, N = .075;
  const atl = lat >= 28 ? lng > -82.15 : lat >= 26 ? lng > -81.2 : lat >= 25.35 ? lng > -80.87 : false;
  const pick = (list) => { // [[id, southern edge], ...] north to south
    for (let i = 0; i < list.length; i++) if (lat >= list[i][1] || i === list.length - 1) {
      const near = i && list[i - 1][1] - lat < N ? list[i - 1][0] : lat - list[i][1] < N && list[i + 1] ? list[i + 1][0] : null;
      return { id: list[i][0], near };
    }
  };
  if (atl) {
    if (lat >= 28 && lng < -81.05) return { id: 'ne', near: null }; // St. Johns River
    return pick([['ne', 29.0293], ['irl', 26.97], ['se', 25.35], ['sw', -90]]);
  }
  if (lat < 25.35 && lng > -80.87) return { id: 'sw', near: lat > 25.15 ? 'se' : null };
  const W = -84.3467; // 84°20.8' W, near Alligator Point
  if (lat > 28.6 && lng < -83.9) {
    const och = lat > 29.94 && lng > -84.55; // Ochlockonee Bay and River count as Big Bend
    const west = lng < W && !och;
    return { id: west ? 'pan' : 'bb', near: Math.abs(lng - W) < N || (och && lng < W) ? (west ? 'bb' : 'pan') : null };
  }
  return pick([['bb', 28.1558], ['tb', 27.4986], ['sb', 27.0788], ['ch', 26.2538], ['sw', -90]]);
}
const inFLBox = sp => !!sp && sp.lat != null && sp.lat > 24 && sp.lng > -87.52 && sp.lng < -79 && (sp.lat < 30.55 || (sp.lat < 30.71 && sp.lng > -82.1));
const TODAY=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const $=i=>document.getElementById(i);
const pill=(st)=>{const t=statusText(st);return '<span class="pill '+st.s+'">'+t[0]+'</span> <span class="when">'+t[1]+'</span>'};
function stale(d){const n=Math.round((Date.parse(TODAY)-Date.parse(d))/864e5),e=$('stale');if(e&&n>90){e.hidden=false;e.textContent='These rules were last checked '+n+' days ago. Confirm them with FWC before you keep a fish.'}}
function locate(cb){const m=$('locmsg');if(!navigator.geolocation){m.textContent='This browser can’t share a location. Pick a region instead.';return}m.textContent='Finding your region…';navigator.geolocation.getCurrentPosition(p=>{const s={lat:p.coords.latitude,lng:p.coords.longitude,water:'inshore'};if(!inFLBox(s)){m.textContent='You don’t seem to be in Florida. Pick the region you will fish.';return}const g=flRegion(s);cb(g.id==='sw'&&s.lat<25.3?'keys':g.id);m.textContent=g.near?'You are close to a region line, so check the FWC map. Your location stays on this device.':'Closest region picked. Your location stays on this device.'},()=>{m.textContent='Your location wasn’t shared. Pick a region instead.'},{timeout:15000})}
function fishPage(Z,checked){stale(checked);document.querySelectorAll('[data-z]').forEach(e=>{e.innerHTML=pill(status(Z[e.dataset.z],TODAY))});
const z=$('zone'),l=$('len'),o=$('res'),go=()=>{const v=parseFloat(l.value);if(!(v>0)){o.className='res';o.textContent='Enter the length in inches.';return}const r=checkFish(Z[z.value],v,status(Z[z.value],TODAY));o.className='res '+(r[0]?'yes':'no');o.textContent=r[1]};if(z){z.onchange=go;l.oninput=go}
const b=$('loc');if(b)b.onclick=()=>locate(k=>{z.value=k==='keys'?'sw':k;if(l.value)go()})}
function hubPage(H,checked){stale(checked);const z=$('zone'),go=()=>{H.forEach((f,i)=>{const r=f[z.value];$('s'+i).innerHTML=pill(status(r,TODAY));$('z'+i).textContent=r.size;$('b'+i).textContent=r.bag});const S=[...document.querySelectorAll('.fish')],rk={open:0,release:2,closed:1,check:3};S.sort((a,b)=>rk[status(H[a.dataset.i][z.value],TODAY).s]-rk[status(H[b.dataset.i][z.value],TODAY).s]||a.dataset.i-b.dataset.i).forEach(e=>e.parentNode.appendChild(e))};z.onchange=go;go();$('loc').onclick=()=>locate(k=>{z.value=k;go()})}
