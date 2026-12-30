(function(){
var API='https://rkxzfzzjzrnkiyopbdke.supabase.co/functions/v1/noaa-tides',H=36e5,D=864e5,$=function(i){return document.getElementById(i)},P,stn,data={},view=0,rows=[];
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function clock(t){return new Date(t).toLocaleTimeString('en-US',{timeZone:P.tz,hour:'numeric',minute:'2-digit'})}
function dayName(t,o){return new Date(t).toLocaleDateString('en-US',Object.assign({timeZone:P.tz},o||{weekday:'short',month:'short',day:'numeric'}))}
function parts(t){return Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:P.tz,year:'numeric',month:'numeric',day:'numeric'}).formatToParts(new Date(t)).map(function(x){return[x.type,+x.value]}))}
// midnight in the place's own time zone, for any date
function mid(y,m,d){var t=Date.UTC(y,m-1,d);for(var i=0;i<3;i++){var q=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:P.tz,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric'}).formatToParts(new Date(t)).map(function(x){return[x.type,+x.value]}));t+=Date.UTC(y,m-1,d)-Date.UTC(q.year,q.month-1,q.day,q.hour,q.minute)}return t}
function ymd(t){return new Date(t).toISOString().slice(0,10).replace(/-/g,'')}
function get(u){return fetch(API+u).then(function(r){return r.json().then(function(j){if(!r.ok||j.error)throw new Error(j.error||r.status);return j})})}
// high and low tides from a to b (NOAA sends at most 31 days at a time)
function load(id,a,b){var s=[],t=Date.parse(new Date(a-D).toISOString().slice(0,10)+'T00:00:00Z');for(;t<b+D;t+=30*D)s.push([t,Math.min(30,Math.ceil((b+D-t)/D))]);
return Promise.all(s.map(function(x){return get('?station='+id+'&begin='+ymd(x[0])+'&days='+x[1])})).then(function(L){var seen={};return[].concat.apply([],L.map(function(j){return j.predictions||[]})).map(function(p){return{t:Date.parse(p.t.replace(' ','T')+':00Z'),h:+p.v,H:p.type==='H'}}).filter(function(e){return isFinite(e.t)&&isFinite(e.h)&&!seen[e.t]&&(seen[e.t]=1)}).sort(function(x,y){return x.t-y.t})})}
// height between two tides: a smooth curve through NOAA's highs and lows
function at(E,t){for(var i=1;i<E.length;i++)if(E[i].t>=t&&E[i-1].t<=t){var a=E[i-1],b=E[i];return a.h+(b.h-a.h)*(1-Math.cos(Math.PI*(t-a.t)/(b.t-a.t)))/2}return null}
function ft(h){var s=(Math.abs(h)<.05?0:h).toFixed(1);return s.replace('-','\u2212')+' ft'}
function kind(e){return e.H?'High':'Low'}
function inn(ms){var m=Math.max(1,Math.round(ms/6e4)),h=Math.floor(m/60);return(h?h+' h ':'')+m%60+' min'}
function now(E){var t=Date.now(),n=E.filter(function(e){return e.t>t}).slice(0,4),h=at(E,t);if(!n.length)return;
$('now').innerHTML='<p class="m">Now in '+esc(P.name)+', '+clock(t)+'</p><p class="big">Tide is '+(n[0].H?'rising':'falling')+(h==null?'':', about '+ft(h))+'</p><p><b>'+kind(n[0])+' tide at '+clock(n[0].t)+'</b>, in '+inn(n[0].t-t)+' ('+ft(n[0].h)+')</p><p class="m">Then '+n.slice(1).map(function(e){return kind(e).toLowerCase()+' '+clock(e.t)}).join(', ')+'.</p>'}
function chart(){var r=rows[view];if(!r)return;var a=r.t0,b=r.t1,E=data.E,W=innerWidth<600?400:720,HH=250,L=44,B=212,T=34,pts=[],lo=Infinity,hi=-Infinity,i,t,v;
E.forEach(function(e){if(e.t>=rows[0].t0-D&&e.t<=rows[rows.length-1].t1+D){lo=Math.min(lo,e.h);hi=Math.max(hi,e.h)}});var pad=(hi-lo)*.12||.5;lo-=pad;hi+=pad;
var X=function(t){return L+(W-L-8)*(t-a)/(b-a)},Y=function(h){return B-(B-T)*(h-lo)/(hi-lo)};
for(t=a;t<=b;t+=6e5){v=at(E,t);if(v!=null)pts.push(X(t).toFixed(1)+','+Y(v).toFixed(1))}
var s='<svg viewBox="0 0 '+W+' '+HH+'" role="img" aria-label="Tide curve for '+dayName(a+12*H)+': '+r.tides.map(function(e){return kind(e)+' '+clock(e.t)+' '+ft(e.h)}).join(', ')+'"><g font-family="system-ui,sans-serif" font-size="17">';
var su=r.sun;if(su.sunrise&&su.sunset&&su.sunset>su.sunrise){[[a,su.sunrise],[su.sunset,b]].forEach(function(n){s+='<rect x="'+X(n[0])+'" y="'+T+'" width="'+Math.max(0,X(n[1])-X(n[0]))+'" height="'+(B-T)+'" fill="var(--mut)" opacity=".16"/>'})}
var st=hi-lo>9?4:hi-lo>4?2:hi-lo>1.8?1:.5;for(v=Math.ceil(lo/st)*st;v<=hi;v+=st)s+='<line x1="'+L+'" x2="'+(W-8)+'" y1="'+Y(v)+'" y2="'+Y(v)+'" stroke="var(--line)"/><text x="'+(L-7)+'" y="'+(Y(v)+6)+'" text-anchor="end" fill="var(--mut)">'+String(Math.abs(v)<1e-9?0:+v.toFixed(1)).replace('-','\u2212')+'</text>';
[0,6,12,18].forEach(function(h){var x=a+(b-a)*h/24;s+='<text x="'+Math.max(L,X(x))+'" y="'+(B+25)+'" text-anchor="'+(h?'middle':'start')+'" fill="var(--mut)">'+['12 AM','6 AM','Noon','6 PM'][h/6]+'</text>'});
if(pts.length)s+='<polygon points="'+L+','+B+' '+pts.join(' ')+' '+pts[pts.length-1].split(',')[0]+','+B+'" fill="var(--a)" opacity=".18"/><polyline points="'+pts.join(' ')+'" fill="none" stroke="var(--a)" stroke-width="3"/>';
r.tides.forEach(function(e){var x=X(e.t),y=Y(e.h);s+='<circle cx="'+x+'" cy="'+y+'" r="5" fill="var(--a)"/><text x="'+Math.min(W-46,Math.max(L+40,x))+'" y="'+(e.H?y-12:y-12)+'" text-anchor="middle" font-weight="700" fill="var(--fg)" stroke="var(--card)" stroke-width="4" paint-order="stroke">'+clock(e.t)+'</text>'});
t=Date.now();if(t>a&&t<b)s+='<line x1="'+X(t)+'" x2="'+X(t)+'" y1="'+T+'" y2="'+B+'" stroke="#c2410c" stroke-width="2.5"/><text x="'+Math.min(W-30,Math.max(L+20,X(t)))+'" y="'+(T-12)+'" text-anchor="middle" font-weight="700" fill="var(--fg)">Now</text>';
$('chart').innerHTML=s+'</g></svg>';$('cd').textContent=dayName(a+12*H,{weekday:'long',month:'long',day:'numeric'});$('pd').disabled=view<1;$('nd').disabled=view>=rows.length-1}
function draw(){var span=function(r){return r.tides.length>1?Math.max.apply(0,r.tides.map(function(e){return e.h}))-Math.min.apply(0,r.tides.map(function(e){return e.h})):0},sp=rows.map(span).sort(function(a,b){return b-a}),cut=sp[Math.floor(sp.length*.2)]||99;
$('tbl').innerHTML='<div class="tw"><table class="tt"><thead><tr><th>Day</th><th>High and low tides</th><th>Sun</th></tr></thead><tbody>'+rows.map(function(r){return'<tr'+(span(r)>=cut?' class="hi"':'')+'><td><b>'+dayName(r.t0+12*H,{weekday:'short'})+'</b> <br>'+dayName(r.t0+12*H,{month:'short',day:'numeric'})+'</td><td>'+r.tides.map(function(e){return'<span class="ht">'+(e.H?'High':'<span class="lo">Low</span>')+' '+clock(e.t)+' <i>'+ft(e.h)+'</i></span>'}).join('<br>')+'</td><td class="ht">'+(r.sun.sunrise?clock(r.sun.sunrise):'')+' <br>'+(r.sun.sunset?clock(r.sun.sunset):'')+'<br><span class="m">'+r.sun.phaseName+'</span></td></tr>'}).join('')+'</tbody></table></div><p class="m">Shaded days have the biggest difference between high and low water. Tides usually run strongest then.</p>';
var A=[].concat.apply([],rows.map(function(r){return r.tides.map(function(e){return{e:e,day:r.sun.sunrise&&e.t>r.sun.sunrise&&e.t<r.sun.sunset}})})).filter(function(x){return x.e.t>Date.now()});
var li=function(L){return'<ul>'+L.map(function(x){return'<li>'+dayName(x.e.t)+', '+clock(x.e.t)+' ('+ft(x.e.h)+')</li>'}).join('')+'</ul>'};
var lows=A.filter(function(x){return!x.e.H&&x.day}).sort(function(x,y){return x.e.h-y.e.h}).slice(0,4),highs=A.filter(function(x){return x.e.H}).sort(function(x,y){return y.e.h-x.e.h}).slice(0,4);
$('best').innerHTML=(lows.length?'<h3>Lowest tides in daylight</h3><p class="m">Good for shelling, tide pools, wading and finding structure.</p>'+li(lows):'')+(highs.length?'<h3>Highest tides</h3><p class="m">Low roads, docks and marsh edges are likeliest to flood around these.</p>'+li(highs):'');chart()}
function show(){var v=$('mo').value,p=parts(Date.now()),a,b,i;if(v==='n'){a=[p.year,p.month,p.day];b=14}else{var q=v.split('-');a=[+q[0],+q[1],1];b=new Date(Date.UTC(+q[0],+q[1],0)).getUTCDate()}
var days=[];for(i=0;i<b;i++){var u=new Date(Date.UTC(a[0],a[1]-1,a[2]+i)),w=new Date(Date.UTC(a[0],a[1]-1,a[2]+i+1));days.push([mid(u.getUTCFullYear(),u.getUTCMonth()+1,u.getUTCDate()),mid(w.getUTCFullYear(),w.getUTCMonth()+1,w.getUTCDate())])}
var id=stn.id,key=id+v;show.key=key;$('msg').textContent='Loading tides from NOAA\u2026';
return load(id,days[0][0],days[days.length-1][1]).then(function(E){if(show.key!==key)return;if(!E.length)throw new Error('none');data.E=E;
rows=days.map(function(d){return{t0:d[0],t1:d[1],tides:E.filter(function(e){return e.t>=d[0]&&e.t<d[1]}),sun:Astro.day(d[0],P.lat,P.lng)}});view=0;var t=Date.now();rows.forEach(function(r,i){if(t>=r.t0&&t<r.t1)view=i});
$('msg').innerHTML='NOAA station <a href="https://tidesandcurrents.noaa.gov/noaatidepredictions.html?id='+esc(id)+'">'+esc(stn.name)+' ('+esc(id)+')</a>. Heights are feet above the average lowest tide (MLLW).';
$('title').textContent=v==='n'?'Next 14 days':'Tide table for '+dayName(days[0][0]+15*D,{month:'long',year:'numeric'});$('live').hidden=false;if(v==='n')now(E);draw()})}
function fail(){$('live').hidden=!rows.length;$('msg').innerHTML='The tide times could not be loaded. <button type="button" id="again">Try again</button> or see them at <a href="https://tidesandcurrents.noaa.gov/noaatidepredictions.html?id='+esc((stn||P).id)+'">NOAA</a>.';$('again').onclick=start;if(!rows.length)$('now').innerHTML='<p class="m">No tide times yet.</p>'}
function start(){$('msg').textContent='Loading tides from NOAA\u2026';(stn?Promise.resolve():get('?nearest='+P.lat.toFixed(4)+','+P.lng.toFixed(4)).then(function(j){var L=j.stations||[];if(!L.length)throw new Error('none');
stn=L.filter(function(s){return s.id===P.id})[0]||L[0];$('st').innerHTML=L.map(function(s){return'<option value="'+esc(s.id)+'"'+(s.id===stn.id?' selected':'')+'>'+esc(s.name)+'</option>'}).join('');$('st').onchange=function(){stn=L.filter(function(s){return s.id===$('st').value})[0];$('mo').value='n';show().catch(fail)}})).then(show).catch(fail)}
window.tidePage=function(p){P=p;var q=parts(Date.now()),o='<option value="n">Next 14 days</option>',i;for(i=0;i<12;i++){var d=new Date(Date.UTC(q.year,q.month-1+i,15));o+='<option value="'+d.getUTCFullYear()+'-'+(d.getUTCMonth()+1)+'">'+d.toLocaleDateString('en-US',{timeZone:'UTC',month:'long',year:'numeric'})+'</option>'}
$('mo').innerHTML=o;$('mo').onchange=function(){show().catch(fail)};$('pd').onclick=function(){if(view)view--;chart()};$('nd').onclick=function(){if(view<rows.length-1)view++;chart()};$('pr').onclick=function(){window.print()};
setInterval(function(){if(!document.hidden&&data.E&&$('mo').value==='n'){now(data.E);chart()}},6e4);start()}
})();
