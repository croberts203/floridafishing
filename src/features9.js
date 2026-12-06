// ---------- Share a forecast card: a 1080x1080 picture of the day's bite, for texting fishing buddies ----------
async function shareBite() {
  const d = window.SHARE_BITE; if (!d) return;
  const W = 1080, H = 1080, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = '#0b1d2b'; g.fillRect(0, 0, W, H);
  const src = Art.photo && Art.photo(d.id);
  if (src) {
    try {
      const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src + '.webp'; });
      const ph = 610, sc = Math.max(W / img.width, ph / img.height), w = img.width * sc, h = img.height * sc;
      g.drawImage(img, (W - w) / 2, (ph - h) / 2, w, h);
      const gr = g.createLinearGradient(0, 380, 0, 620); gr.addColorStop(0, 'rgba(11,29,43,0)'); gr.addColorStop(1, 'rgba(11,29,43,1)');
      g.fillStyle = gr; g.fillRect(0, 380, W, 240);
    } catch (e) { /* draw without the photo */ }
  }
  const font = (w, s) => `${w} ${s}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  g.fillStyle = '#9fb6c6'; g.font = font(600, 34); g.fillText(fmtD(d.day) + ' · ' + d.spot, 64, 660);
  g.fillStyle = '#ffffff'; let fs = 72; g.font = font(800, fs); while (g.measureText(d.fish).width > W - 360 && fs > 36) { fs -= 4; g.font = font(800, fs); } g.fillText(d.fish, 64, 745);
  g.fillStyle = '#9fb6c6'; g.font = font(600, 32); g.fillText('Best bite', 64, 820);
  g.fillStyle = '#ffffff'; g.font = font(700, 54); g.fillText(fmtT(d.start) + ' – ' + fmtT(d.end), 64, 882);
  // score badge
  const col = d.score >= 70 ? '#3fd0b5' : d.score >= 50 ? '#7bd88f' : d.score >= 30 ? '#f2b84b' : '#e07a5f';
  g.fillStyle = col; g.beginPath(); g.arc(W - 170, 800, 106, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#06221c'; g.textAlign = 'center'; g.font = font(800, 96); g.fillText(String(d.score), W - 170, 832);
  g.font = font(700, 26); g.fillText((d.rt || '').toUpperCase(), W - 170, 870); g.textAlign = 'left';
  // footer
  g.fillStyle = '#123247'; g.fillRect(0, H - 120, W, 120);
  g.fillStyle = '#3fd0b5'; g.font = font(800, 40); g.fillText('Fish Bite Forecast', 64, H - 50);
  g.fillStyle = '#cfe0ea'; g.font = font(600, 32); g.textAlign = 'right'; g.fillText('fishforecast.net', W - 64, H - 52); g.textAlign = 'left';
  const blob = await new Promise(ok => cv.toBlob(ok, 'image/png'));
  const name = 'bite-forecast-' + String(d.fish).toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.png';
  const file = new File([blob], name, { type: 'image/png' });
  const text = `${d.fish} at ${d.spot}, ${fmtD(d.day)}: best bite ${fmtT(d.start)}–${fmtT(d.end)} (${d.score}/100). fishforecast.net`;
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text }); return; }
    if (navigator.share) { await navigator.share({ text, url: 'https://fishforecast.net' }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  toast('Forecast picture saved — send it to your fishing buddies');
}
document.addEventListener('click', e => { if (e.target.closest('[data-share]')) shareBite(); });
