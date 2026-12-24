// ===== What's biting by area: 30 fishing areas from Alaska to Tierra del Fuego (same guide as flytyingrecipes.org).
// Month-by-month ratings, where and how to fish each species, and the flies to tie, with links into Fly Bench.
// Data: biting.json (built from the shared regional guide). A card on the Forecast screen; the full view is #biting. =====
FEATURES.push({ g: 'Forecast screen', k: 'biting', name: 'What’s biting by area', help: 'Seasons, fish and flies for 30 areas across the Americas' });
var BITE = { data: null, map: '', loading: false, failed: false, open: {} };
var BITE_MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
var BITE_TAG = ['Off', 'Slow', 'Good', 'Prime'], BITE_BAR = ['#3b4f63', '#8aa0b2', '#f2b84b', '#3fd0b5'];
var BITE_GROUPS = ['North America', 'Caribbean & Central America', 'South America'];
var BITE_APP = 'https://app.flytyingrecipes.org/';
(function () {
  const css = `.bt-tag{display:inline-block;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;padding:3px 8px;border-radius:999px}
.bt-t3{background:var(--accent);color:#06221c}.bt-t2{background:var(--accent2);color:#2a1c00}.bt-t1{background:var(--panel2);color:var(--muted);box-shadow:inset 0 0 0 1px var(--line)}.bt-t0{color:var(--muted);box-shadow:inset 0 0 0 1px var(--line)}
.bt-sp{padding:11px 0;border-top:1px solid var(--line)}.bt-sp:first-of-type{border-top:0}
.bt-bars{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:2px;align-items:end;height:34px;margin:6px 0 4px}
.bt-bars div{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:2px;height:100%}
.bt-bars i{display:block;width:100%;border-radius:2px}.bt-bars span{font-size:9px;line-height:1;color:var(--muted)}
.bt-bars .now i{outline:2px solid var(--text);outline-offset:1px}.bt-bars .now span{color:var(--text);font-weight:700}
.bt-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.bt-chip{font-size:12.5px;font-weight:600;padding:5px 9px;border-radius:999px;background:var(--panel2);color:var(--accent);text-decoration:none;border:1px solid var(--line)}
.bt-chip.no{color:var(--muted);font-weight:500}
.bt-map{position:relative;width:100%;max-width:440px;margin:6px auto 0;aspect-ratio:560/611}
.bt-pin{position:absolute;transform:translate(-50%,-50%);width:30px;height:30px;padding:0;border:0;background:transparent;display:flex;align-items:center;justify-content:center;cursor:pointer}
.bt-pin span{display:block;width:10px;height:10px;border-radius:99px;background:var(--accent2);box-shadow:0 0 0 2px var(--bg)}
.bt-pin.on span{width:18px;height:18px;background:var(--accent);box-shadow:0 0 0 4px rgba(63,208,181,.35),0 0 0 2px var(--bg)}
.bt-clamp{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.bt-more{border:0;background:none;color:var(--accent);font:600 13px inherit;font-family:inherit;padding:8px 0;min-height:40px;cursor:pointer}`;
  const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
})();

function biteLoad() {
  if (BITE.data || BITE.loading) return; BITE.loading = true;
  fetch('biting.json').then(r => r.json()).then(j => { BITE.data = j.regions; BITE.map = j.map; BITE.loading = false; if (state.tab === 'forecast' || state.tab === 'biting') { const y = window.scrollY; render(); window.scrollTo(0, y); } })
    .catch(() => { BITE.loading = false; BITE.failed = true; });
}
function biteShort(n) { return n.replace(/\s*\(.*\)$/, ''); }
function biteFly(f) { return f[3] ? BITE_APP + 'fly/' + f[3] + '/' : ''; }
// The area: the one picked, else the nearest to the current spot, else the saved location
function biteArea() {
  const D = BITE.data; if (!D) return null;
  const pick = state.settings.biteArea && D.find(r => r.id === state.settings.biteArea); if (pick) return pick;
  const sp = typeof spot === 'function' ? spot() : null, loc = (sp && sp.lat != null) ? [sp.lat, sp.lng] : [state.settings.loc.lat, state.settings.loc.lng];
  let best = D[0], bd = 1e9; D.forEach(r => { const d = distKm(loc, [r.la, r.lo]); if (d < bd) { bd = d; best = r; } }); return best;
}
function biteSorted(r, m) { return r.s.slice().sort((a, b) => +b.m[m] - +a.m[m]); }
function biteBars(s, m) {
  return `<div class="bt-bars" role="img" aria-label="${esc(s.n)} by month: ${s.m.split('').map((x, j) => BITE_MN[j].slice(0, 3) + ' ' + BITE_TAG[+x]).join(', ')}">${s.m.split('').map((x, j) => `<div${j === m ? ' class="now"' : ''}><i style="height:${5 + (+x) * 8}px;background:${BITE_BAR[+x]}"></i><span>${'JFMAMJJASOND'[j]}</span></div>`).join('')}</div>`;
}
function biteChips(fl) { return `<div class="bt-chips">${fl.map(f => { const u = biteFly(f); return u ? `<a class="bt-chip" href="${u}" target="_blank" rel="noopener">${esc(f[0])} ↗</a>` : `<span class="bt-chip no">${esc(f[0])}</span>`; }).join('')}</div>`; }

// Forecast-screen card: the area's top three for this month
function bitingCard() {
  if (!WEB || !featOn('biting')) return '';
  biteLoad();
  const r = biteArea(), m = new Date().getMonth();
  if (!r) return BITE.failed ? '' : `<div class="card"><h2>What’s biting by area</h2><div class="small muted">Loading…</div></div>`;
  const top = biteSorted(r, m).filter(s => +s.m[m] >= 2).slice(0, 3);
  return `<div class="card"><div class="hrow"><div style="flex:1"><div class="muted small">${BITE_MN[m]} · ${esc(r.c)}</div><h2 style="margin:2px 0 0">What’s biting: ${esc(r.n)}</h2></div></div>
  ${top.length ? top.map(s => `<div class="bt-sp"><div class="hrow"><b style="flex:1">${esc(s.n)}</b><span class="bt-tag bt-t${+s.m[m]}">${BITE_TAG[+s.m[m]]}</span></div><div class="small muted bt-clamp" style="margin-top:4px">${esc(s.w)}</div>${biteChips(s.f.slice(0, 3))}</div>`).join('') : '<div class="small muted" style="margin-top:6px">A quiet month here. Use it to restock the fly box.</div>'}
  <button class="btn ghost" data-biteopen="1" style="margin-top:10px">Map &amp; all ${BITE.data.length} areas ›</button></div>`;
}

// Full view (#biting)
function viewBiting() {
  biteLoad();
  const r = biteArea(), m = new Date().getMonth(), D = BITE.data;
  const back = `<button class="btn ghost" data-biteback="1" style="margin:0 0 10px">‹ Back to forecast</button>`;
  if (!r) return back + `<div class="card">${BITE.failed ? 'The area guide didn’t load. Check your connection and try again.' : 'Loading the area guide…'}</div>`;
  const X0 = -2.9670597283903604, Y1 = 1.5450740711745032, SC = 229.18311805232926;
  const pins = D.map(x => { const px = (x.lo * Math.PI / 180 - X0) * SC / 560 * 100, py = (Y1 - 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * x.la * Math.PI / 180))) * SC / 611 * 100; return `<button class="bt-pin${x.id === r.id ? ' on' : ''}" data-bitepin="${x.id}" title="${esc(x.n)}" aria-label="Show ${esc(x.n)}" aria-pressed="${x.id === r.id}" style="left:${px.toFixed(2)}%;top:${py.toFixed(2)}%"><span></span></button>`; }).join('');
  const sel = `<label for="biteSel">Fishing area</label><select id="biteSel">${BITE_GROUPS.map(g => `<optgroup label="${esc(g)}">${D.filter(x => x.g === g).map(x => `<option value="${x.id}"${x.id === r.id ? ' selected' : ''}>${esc(x.n)}</option>`).join('')}</optgroup>`).join('')}</select>`;
  const sp = biteSorted(r, m);
  const seen = {}, tie = [];
  sp.filter(s => +s.m[m] >= 2).forEach(s => s.f.forEach(f => { const k = f[0].toLowerCase(); if (seen[k]) { if (!seen[k].fish.includes(biteShort(s.n))) seen[k].fish.push(biteShort(s.n)); return; } seen[k] = { f, fish: [biteShort(s.n)] }; tie.push(seen[k]); }));
  const cards = sp.map(s => { const k = r.id + '|' + s.n, o = !!BITE.open[k], v = +s.m[m];
    return `<div class="card"><div class="hrow"><h2 style="flex:1;margin:0">${esc(s.n)}</h2><span class="bt-tag bt-t${v}">${BITE_TAG[v]}</span></div><div class="small muted" style="margin-top:2px">Peak ${esc(s.p)}</div>${biteBars(s, m)}
    <div class="small${o ? '' : ' bt-clamp'}" style="margin-top:4px"><b>Where:</b> ${esc(s.w)}</div><div class="small${o ? '' : ' bt-clamp'}" style="margin-top:4px"><b>How:</b> ${esc(s.h)}</div>${o ? `<div class="small muted" style="margin-top:4px"><b>Tackle:</b> ${esc(s.t)}</div>` : ''}
    <button class="bt-more" data-biteopenk="${esc(k)}" aria-expanded="${o}">${o ? 'Less ↑' : 'More: where, how & tackle ↓'}</button>${biteChips(s.f)}${s.u ? `<div class="small" style="margin-top:8px"><a href="${BITE_APP}fish/${s.u}/" target="_blank" rel="noopener">Every ${esc(biteShort(s.n).toLowerCase())} fly in Fly Bench ›</a></div>` : ''}</div>`; }).join('');
  return back + `<div class="card"><div class="muted small">${BITE_MN[m]} · ${esc(r.c)}</div><h2 style="margin:2px 0 6px">What’s biting: ${esc(r.n)}</h2><div class="small">${esc(r.i)}</div>${sel}
  <div class="bt-map"><svg viewBox="0 0 560 611" aria-hidden="true" style="position:absolute;inset:0;width:100%;height:100%"><path d="${BITE.map}" fill="var(--panel2)" stroke="var(--line)" stroke-width="0.8" stroke-linejoin="round"/></svg>${pins}</div>
  <div class="small muted" style="text-align:center;margin-top:4px">Tap a dot to switch areas · ${D.length} areas from Alaska to Tierra del Fuego</div></div>
  ${tie.length ? `<div class="card"><h2>Tie these now</h2><div class="small muted" style="margin-bottom:6px">Flies for the fish biting in ${esc(r.n)} this month</div>${tie.slice(0, 6).map(t => { const u = biteFly(t.f); return `<div class="pick"><div class="nm"><b>${u ? `<a href="${u}" target="_blank" rel="noopener">${esc(t.f[0])} ↗</a>` : esc(t.f[0])}</b><span class="small muted">${esc([t.f[1], t.f[2]].filter(Boolean).join(' · '))}</span><div class="small muted">For ${esc(t.fish.join(', '))}${u ? '' : ' · recipe coming soon'}</div></div></div>`; }).join('')}</div>` : ''}
  ${cards}<div class="small muted" style="margin:4px 2px 12px">Seasons from guides, fly shops and fishing publications (${r.src} sources for this area). Always check local rules before you fish.</div>`;
}

function biteSet(id) { state.settings.biteArea = id; Store.saveSettings(); const y = window.scrollY; render(); window.scrollTo(0, y); }
document.addEventListener('click', e => {
  const t = e.target.closest('[data-biteopen],[data-biteback],[data-bitepin],[data-biteopenk]'); if (!t) return;
  e.preventDefault();
  if (t.dataset.biteopen) { state.tab = 'biting'; render(); window.scrollTo(0, 0); }
  else if (t.dataset.biteback) { state.tab = 'forecast'; render(); window.scrollTo(0, 0); }
  else if (t.dataset.bitepin) biteSet(t.dataset.bitepin);
  else if (t.dataset.biteopenk) { const k = t.dataset.biteopenk; BITE.open[k] = !BITE.open[k]; const y = window.scrollY; render(); window.scrollTo(0, y); }
});
document.addEventListener('change', e => { if (e.target && e.target.id === 'biteSel') biteSet(e.target.value); });
window.addEventListener('hashchange', () => { if (location.hash === '#biting') { state.tab = 'biting'; history.replaceState(null, '', location.pathname + location.search); render(); window.scrollTo(0, 0); } });
if (location.hash === '#biting') setTimeout(() => { state.tab = 'biting'; history.replaceState(null, '', location.pathname + location.search); render(); }, 0);

// Hook into the forecast screen and the tab renderer
{ const baseView = viewForecast; viewForecast = function () { const h = baseView.apply(this, arguments), card = bitingCard(); if (!card) return h; const at = h.indexOf('<div class="card"><div class="banner">'); return at > 0 ? h.slice(0, at) + card + h.slice(at) : h + card; }; }
{ const base = render; render = function () {
  if (WEB && state.tab === 'biting') {
    if (!featOn('biting')) { state.tab = 'forecast'; return base.apply(this, arguments); }
    document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === 'forecast'));
    $('main').innerHTML = viewBiting(); if (window.Stats) Stats.track('tab_biting'); return;
  }
  return base.apply(this, arguments);
}; }
