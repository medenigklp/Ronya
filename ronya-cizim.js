/* RONYA KİMYA — ŞEKİL ÇİZİCİ (geometri ve fen şekilleri)
   Bu dosya testamed'deki çizicilerden kendiliğinden üretilir (ronya_build.py). Elle değiştirme; kaynağı güncelle.
   Kullanım: geoOpen(eskiÇizim|null, (pngAdresi, çizim, mm)=>{...}) · fenOpen(...) — çizim sonradan yeniden açılabilir. */
(function(){
"use strict";
if(window.RZ_CIZIM) return;
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function toast(m,err){ let t=$('rz-toast'); if(!t){ t=document.createElement('div'); t.id='rz-toast'; t.setAttribute('role','status'); document.body.appendChild(t); } t.textContent=m; t.className=err?'err on':'on'; clearTimeout(t._h); t._h=setTimeout(()=>{ t.className=err?'err':''; },2400); }
function rdAction(title,desc,rows){ const ov=document.createElement('div'); ov.className='rz-sheet';
  ov.innerHTML='<div class="rz-sheetb" role="dialog" aria-label="'+esc(title)+'"><b>'+esc(title)+'</b>'+(desc?'<p>'+esc(desc)+'</p>':'')+rows.map((r,i)=>'<button type="button" data-i="'+i+'">'+esc(r.t)+(r.s?'<small>'+esc(r.s)+'</small>':'')+'</button>').join('')+'<button type="button" class="rz-x" data-x="1">Vazgeç</button></div>';
  document.body.appendChild(ov); ov.addEventListener('click',e=>{ const b=e.target.closest('[data-i]'); if(b){ ov.remove(); rows[+b.dataset.i].fn(); return; } if(e.target===ov||e.target.closest('[data-x]')) ov.remove(); }); }

/* ═════════ GEOMETRİ ARACI — elle kabaca çiz, düzgün şekle dönüşsün ═════════
   Parmakla ya da kalemle çizilen çizgi doğruya, kapalı çizim üçgen/dörtgen/çokgene, yuvarlak çizim çembere dönüşür.
   Köşelere harf verilir; açıortay, kenarortay, yükseklik, orta nokta, dik açı, açı yayı, eşit kenar işareti,
   kenar yazısı, çevrel ve iç teğet çember eklenir. Türetilen noktalar (ör. açıortay ayağı) köşe taşınınca kendiliğinden
   yeniden hesaplanır. Kalem kullanılınca avuç dokunuşları yok sayılır. Sonuç soruya PNG olarak girer; çizim bilgisi
   saklandığı için sonra yeniden düzenlenebilir. */
const GEO_W=1000, GEO_H=660;
const _geoGH=sp=>Math.max(400,+(sp&&sp.h)||GEO_H);
let GEO=null;
function geoDefault(){ return {kind:'geo',v:1,pts:[],segs:[],circs:[],angs:[],marks:[],texts:[],n:0}; }
function _geoId(sp){ sp.n=(sp.n||0)+1; return 'g'+sp.n; }
const GEO_LET='ABCDEFGHIJKLMNOPRSTUVYZ';
function _geoNextLb(sp){ const used=new Set(sp.pts.map(p=>p.lb)); for(const c of GEO_LET) if(!used.has(c)) return c; for(const c of GEO_LET) if(!used.has(c+'′')) return c+'′'; return ''; }
const _gd=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function _geoP(sp,id){ return sp.pts.find(p=>p.id===id); }
/* türetilmiş noktaları hesapla: orta nokta, açıortay ayağı, dikme ayağı, kenar üstündeki nokta, ağırlık/çevrel/iç merkez */
function geoResolve(sp){
  for(let pass=0;pass<6;pass++){ let ch=false;
    sp.pts.forEach(p=>{ const d=p.d; if(!d) return; const A=_geoP(sp,d.a), B=_geoP(sp,d.b), V=d.v?_geoP(sp,d.v):null, C=d.c?_geoP(sp,d.c):null; let x=p.x, y=p.y;
      if(!A||!B) return;
      if(d.k==='mid'){ x=(A.x+B.x)/2; y=(A.y+B.y)/2; }
      else if(d.k==='on'){ const t=Math.max(0,Math.min(1,d.t==null?0.5:d.t)); x=A.x+(B.x-A.x)*t; y=A.y+(B.y-A.y)*t; }
      else if(d.k==='bis' && V){ const la=_gd(V,A), lb=_gd(V,B), t=la/Math.max(1e-6,la+lb); x=A.x+(B.x-A.x)*t; y=A.y+(B.y-A.y)*t; }
      else if(d.k==='foot' && V){ const dx=B.x-A.x, dy=B.y-A.y, L=dx*dx+dy*dy||1, t=((V.x-A.x)*dx+(V.y-A.y)*dy)/L; x=A.x+dx*t; y=A.y+dy*t; }
      else if(C && (d.k==='cen'||d.k==='cc'||d.k==='ic')){
        if(d.k==='cen'){ x=(A.x+B.x+C.x)/3; y=(A.y+B.y+C.y)/3; }
        else if(d.k==='ic'){ const a=_gd(B,C), b=_gd(A,C), c=_gd(A,B), s=a+b+c||1; x=(a*A.x+b*B.x+c*C.x)/s; y=(a*A.y+b*B.y+c*C.y)/s; }
        else { const D=2*(A.x*(B.y-C.y)+B.x*(C.y-A.y)+C.x*(A.y-B.y)); if(Math.abs(D)>1e-6){ const a2=A.x*A.x+A.y*A.y, b2=B.x*B.x+B.y*B.y, c2=C.x*C.x+C.y*C.y;
          x=(a2*(B.y-C.y)+b2*(C.y-A.y)+c2*(A.y-B.y))/D; y=(a2*(C.x-B.x)+b2*(A.x-C.x)+c2*(B.x-A.x))/D; } } }
      if(Math.abs(x-p.x)>1e-6||Math.abs(y-p.y)>1e-6){ p.x=x; p.y=y; ch=true; } });
    if(!ch) break; }
  // çemberler: merkez + yarıçap (çevrel/iç teğet çember yarıçapı noktalardan)
  sp.circs.forEach(c=>{ const O=_geoP(sp,c.c); if(!O) return; if(c.through){ const P=_geoP(sp,c.through); if(P) c.r=_gd(O,P); }
    else if(c.tan){ const A=_geoP(sp,c.tan[0]), B=_geoP(sp,c.tan[1]); if(A&&B){ const dx=B.x-A.x, dy=B.y-A.y, L=Math.hypot(dx,dy)||1; c.r=Math.abs((O.x-A.x)*dy-(O.y-A.y)*dx)/L; } } });
  return sp;
}
function _geoNbrs(sp,id){ const out=[]; sp.segs.forEach(s=>{ if(s.dash && s.ext) return; if(s.a===id) out.push(s.b); else if(s.b===id) out.push(s.a); }); return [...new Set(out)]; }
function _geoSegOf(sp,a,b){ return sp.segs.find(s=>(s.a===a&&s.b===b)||(s.a===b&&s.b===a)); }
/* köşedeki üçgen: V'nin iki komşusu ve aralarındaki kenar */
function _geoTri(sp,vid){ const n=_geoNbrs(sp,vid); for(let i=0;i<n.length;i++) for(let j=i+1;j<n.length;j++) if(_geoSegOf(sp,n[i],n[j])) return [n[i],n[j]]; return n.length>=2?[n[0],n[1]]:null; }
function _geoDistSeg(p,a,b){ const dx=b.x-a.x, dy=b.y-a.y, L=dx*dx+dy*dy||1; let t=((p.x-a.x)*dx+(p.y-a.y)*dy)/L; t=Math.max(0,Math.min(1,t)); return {d:Math.hypot(p.x-(a.x+dx*t),p.y-(a.y+dy*t)),t}; }
/* ── çizim ── */
function _geoLabelPos(sp,p){
  // etiket, noktaya bağlı kenarların tersi yönüne; kenar üstündeki noktada kenara dik, karşı köşeden uzağa
  let vx=0, vy=0; const d=p.d;
  if(d && (d.k==='mid'||d.k==='on'||d.k==='bis'||d.k==='foot')){ const A=_geoP(sp,d.a), B=_geoP(sp,d.b); if(A&&B){ let nx=-(B.y-A.y), ny=B.x-A.x; const L=Math.hypot(nx,ny)||1; nx/=L; ny/=L;
      const ref=d.v?_geoP(sp,d.v):_geoCentroid(sp); if(ref && ((ref.x-p.x)*nx+(ref.y-p.y)*ny)>0){ nx=-nx; ny=-ny; } vx=nx; vy=ny; } }
  if(!vx && !vy){ const nb=_geoNbrs(sp,p.id).map(id=>_geoP(sp,id)).filter(Boolean);
    nb.forEach(q=>{ const L=_gd(p,q)||1; vx-=(q.x-p.x)/L; vy-=(q.y-p.y)/L; });
    const L=Math.hypot(vx,vy); if(L<0.2){ const c=_geoCentroid(sp); if(c && _gd(c,p)>1){ vx=p.x-c.x; vy=p.y-c.y; } else { vx=0.6; vy=-0.8; } } }
  const L=Math.hypot(vx,vy)||1; return {x:p.x+vx/L*24, y:p.y+vy/L*24};
}
function _geoCentroid(sp){ const P=sp.pts.filter(p=>!p.hide); if(!P.length) return null; return {x:P.reduce((a,p)=>a+p.x,0)/P.length, y:P.reduce((a,p)=>a+p.y,0)/P.length}; }
function _geoArc(g,V,A,B,r){ const a1=Math.atan2(A.y-V.y,A.x-V.x), a2=Math.atan2(B.y-V.y,B.x-V.x); let d=a2-a1; while(d<=-Math.PI) d+=2*Math.PI; while(d>Math.PI) d-=2*Math.PI;
  g.beginPath(); g.arc(V.x,V.y,r,a1,a1+d,d<0); g.stroke(); return a1+d/2; }
function geoDraw(sp,c,o){
  o=o||{}; geoResolve(sp);
  const GH=_geoGH(sp), S=o.scale||1, W=Math.round(GEO_W*S), H=Math.round(GH*S); if(c.width!==W) c.width=W; if(c.height!==H) c.height=H;
  const g=c.getContext('2d'); g.setTransform(1,0,0,1,0,0); g.fillStyle='#fff'; g.fillRect(0,0,W,H); g.setTransform(S,0,0,S,0,0);
  if(o.grid){ g.strokeStyle='#EEF2EC'; g.lineWidth=1; for(let x=0;x<=GEO_W;x+=40){ g.beginPath(); g.moveTo(x,0); g.lineTo(x,GH); g.stroke(); } for(let y=0;y<=GH;y+=40){ g.beginPath(); g.moveTo(0,y); g.lineTo(GEO_W,y); g.stroke(); } }
  const ink='#111827', sel=o.sel||null;
  g.lineCap='round'; g.lineJoin='round';
  // dolgular
  (sp.fills||[]).forEach(f=>{ const P=f.pts.map(id=>_geoP(sp,id)).filter(Boolean); if(P.length<3) return; g.fillStyle=f.col||'rgba(250,204,21,.35)'; g.beginPath(); g.moveTo(P[0].x,P[0].y); P.slice(1).forEach(p=>g.lineTo(p.x,p.y)); g.closePath(); g.fill(); });
  // çemberler
  sp.circs.forEach(cc=>{ const O=_geoP(sp,cc.c); if(!O||!(cc.r>0)) return; g.strokeStyle=(sel===cc.id)?'#EA580C':ink; g.lineWidth=3; g.setLineDash(cc.dash?[12,9]:[]); g.beginPath(); g.arc(O.x,O.y,cc.r,0,Math.PI*2); g.stroke(); g.setLineDash([]); });
  // kenarlar
  sp.segs.forEach(s=>{ const A=_geoP(sp,s.a), B=_geoP(sp,s.b); if(!A||!B) return; g.strokeStyle=(sel===s.id)?'#EA580C':ink; g.lineWidth=(sel===s.id)?4.5:3; g.setLineDash(s.dash?[12,9]:[]);
    g.beginPath(); g.moveTo(A.x,A.y); g.lineTo(B.x,B.y); g.stroke(); g.setLineDash([]); });
  // eşit kenar işaretleri
  sp.marks.forEach(m=>{ if(m.k!=='tick') return; const A=_geoP(sp,m.a), B=_geoP(sp,m.b); if(!A||!B||!m.n) return; const mx=(A.x+B.x)/2, my=(A.y+B.y)/2, L=_gd(A,B)||1, ux=(B.x-A.x)/L, uy=(B.y-A.y)/L, nx=-uy, ny=ux;
    g.strokeStyle=ink; g.lineWidth=2.6; for(let i=0;i<m.n;i++){ const off=(i-(m.n-1)/2)*8; g.beginPath(); g.moveTo(mx+ux*off-nx*11,my+uy*off-ny*11); g.lineTo(mx+ux*off+nx*11,my+uy*off+ny*11); g.stroke(); } });
  // açılar
  g.font='italic 600 28px "IBM Plex Sans",system-ui,sans-serif'; g.textAlign='center'; g.textBaseline='middle';
  sp.angs.forEach(a=>{ const V=_geoP(sp,a.v), A=_geoP(sp,a.a), B=_geoP(sp,a.b); if(!V||!A||!B) return; g.strokeStyle=(sel===a.id)?'#EA580C':ink; g.lineWidth=2.4;
    if(a.right){ const L1=_gd(V,A)||1, L2=_gd(V,B)||1, s=20, ux=(A.x-V.x)/L1*s, uy=(A.y-V.y)/L1*s, wx=(B.x-V.x)/L2*s, wy=(B.y-V.y)/L2*s;
      g.beginPath(); g.moveTo(V.x+ux,V.y+uy); g.lineTo(V.x+ux+wx,V.y+uy+wy); g.lineTo(V.x+wx,V.y+wy); g.stroke(); return; }
    const n=a.n||1, r0=a.r||34; let mid=0; for(let i=0;i<n;i++) mid=_geoArc(g,V,A,B,r0+i*7);
    if(a.tk){ const R1=r0-7, R2=r0+(n-1)*7+7; g.beginPath(); g.moveTo(V.x+Math.cos(mid)*R1,V.y+Math.sin(mid)*R1); g.lineTo(V.x+Math.cos(mid)*R2,V.y+Math.sin(mid)*R2); g.stroke(); }
    if(a.lb){ const R=r0+(n-1)*7+24; g.fillStyle=ink; g.fillText(a.lb,V.x+Math.cos(mid)*R,V.y+Math.sin(mid)*R); } });
  // kenar yazıları
  g.font='600 27px "IBM Plex Sans",system-ui,sans-serif';
  sp.segs.forEach(s=>{ if(!s.lb) return; const q=_geoSegLbPos(sp,s,g.measureText(s.lb).width); if(q){ g.fillStyle=ink; g.fillText(s.lb,q.x,q.y); } });
  // noktalar ve harfler
  sp.pts.forEach(p=>{ if(p.hide) return; const isSel=sel===p.id; g.fillStyle=isSel?'#EA580C':ink; g.beginPath(); g.arc(p.x,p.y,isSel?7:4.2,0,Math.PI*2); g.fill();
    if(p.lb){ const q=_geoLabelPos(sp,p); g.font='600 30px "IBM Plex Sans",system-ui,sans-serif'; g.fillStyle=ink; g.fillText(p.lb,q.x,q.y); } });
  // serbest yazılar
  g.font='600 27px "IBM Plex Sans",system-ui,sans-serif';
  (sp.texts||[]).forEach(t=>{ g.fillStyle=(sel===t.id)?'#EA580C':ink; g.fillText(t.t,t.x,t.y); });
  // canlı çizgi (düzenleme sırasında)
  if(o.stroke && o.stroke.length>1){ g.strokeStyle='rgba(30,122,60,.75)'; g.lineWidth=4; g.beginPath(); g.moveTo(o.stroke[0].x,o.stroke[0].y); o.stroke.slice(1).forEach(p=>g.lineTo(p.x,p.y)); g.stroke(); }
  g.setTransform(1,0,0,1,0,0);
  return c;
}
/* kenar yazısının yeri: kenarın dışında; nokta harflerine yakınsa kenar boyunca kaydırılır */
function _geoSegLbPos(sp,s,w){ const A=_geoP(sp,s.a), B=_geoP(sp,s.b); if(!A||!B) return null; const L=_gd(A,B)||1; let nx=-(B.y-A.y)/L, ny=(B.x-A.x)/L;
  const cen=_geoCentroid(sp), mx=(A.x+B.x)/2, my=(A.y+B.y)/2; if(cen && ((cen.x-mx)*nx+(cen.y-my)*ny)>0){ nx=-nx; ny=-ny; }
  const off=16+Math.abs(nx)*(w||40)/2+Math.abs(ny)*12, lbs=sp.pts.filter(p=>!p.hide).map(p=>({p,q:p.lb?_geoLabelPos(sp,p):null}));
  let best=null, bs=-1;
  [.5,.36,.64,.26,.74].forEach(t=>{ const x=A.x+(B.x-A.x)*t+nx*off, y=A.y+(B.y-A.y)*t+ny*off; let d=1e9;
    lbs.forEach(o=>{ d=Math.min(d,_gd({x,y},o.p)*1.4); if(o.q) d=Math.min(d,Math.hypot((x-o.q.x)/Math.max(1,((w||40)/2+16)/30),y-o.q.y)); });
    const sc=Math.min(d,46)-Math.abs(t-.5)*8; if(sc>bs){ bs=sc; best={x,y}; } });
  return best; }
/* içeriğin kutusu (dışa aktarırken boşluk kırpılır) */
function geoBox(sp){
  geoResolve(sp); const xs=[], ys=[];
  sp.pts.forEach(p=>{ if(p.hide) return; xs.push(p.x); ys.push(p.y); if(p.lb){ const q=_geoLabelPos(sp,p); xs.push(q.x-18,q.x+18); ys.push(q.y-18,q.y+18); } });
  sp.circs.forEach(c=>{ const O=_geoP(sp,c.c); if(O&&c.r>0){ xs.push(O.x-c.r,O.x+c.r); ys.push(O.y-c.r,O.y+c.r); } });
  sp.segs.forEach(s=>{ if(!s.lb) return; const w=String(s.lb).length*15, q=_geoSegLbPos(sp,s,w); if(q){ xs.push(q.x-w/2-6,q.x+w/2+6); ys.push(q.y-20,q.y+20); } });
  (sp.texts||[]).forEach(t=>{ xs.push(t.x-80,t.x+80); ys.push(t.y-24,t.y+24); });
  sp.angs.forEach(a=>{ const V=_geoP(sp,a.v); if(V&&a.lb){ xs.push(V.x-80,V.x+80); ys.push(V.y-80,V.y+80); } });
  if(!xs.length) return null;
  const pad=22; return {x:Math.max(0,Math.min(...xs)-pad), y:Math.max(0,Math.min(...ys)-pad), x2:Math.min(GEO_W,Math.max(...xs)+pad), y2:Math.min(_geoGH(sp),Math.max(...ys)+pad)};
}
function geoExport(sp){
  const S=2.2, full=geoDraw(JSON.parse(JSON.stringify(sp)),document.createElement('canvas'),{scale:S}), b=geoBox(sp);
  if(!b) return null;
  const c=document.createElement('canvas'); c.width=Math.max(2,Math.round((b.x2-b.x)*S)); c.height=Math.max(2,Math.round((b.y2-b.y)*S));
  const g=c.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,c.width,c.height); g.drawImage(full,b.x*S,b.y*S,c.width,c.height,0,0,c.width,c.height);
  const mm=Math.round(Math.max(32,Math.min(86,(b.x2-b.x)*0.1)));   // çizgi ve yazı kalınlığı her şekilde aynı kalsın
  return {url:c.toDataURL('image/png'), mm};
}
/* ── tanıma: kabaca çizgi → doğru / çokgen / çember ── */
function _geoRDP(P,eps){ if(P.length<3) return P.slice(); let dmax=0, idx=0; const a=P[0], b=P[P.length-1];
  for(let i=1;i<P.length-1;i++){ const d=_geoDistSeg(P[i],a,b).d; if(d>dmax){ dmax=d; idx=i; } }
  if(dmax>eps){ const l=_geoRDP(P.slice(0,idx+1),eps), r=_geoRDP(P.slice(idx),eps); return l.slice(0,-1).concat(r); }
  return [a,b]; }
function _geoAng(a,v,b){ const a1=Math.atan2(a.y-v.y,a.x-v.x), a2=Math.atan2(b.y-v.y,b.x-v.x); let d=Math.abs(a1-a2); if(d>Math.PI) d=2*Math.PI-d; return d*180/Math.PI; }
function geoRecognize(P){
  if(P.length<2) return null;
  const xs=P.map(p=>p.x), ys=P.map(p=>p.y), bw=Math.max(...xs)-Math.min(...xs), bh=Math.max(...ys)-Math.min(...ys), diag=Math.hypot(bw,bh);
  let len=0; for(let i=1;i<P.length;i++) len+=_gd(P[i-1],P[i]);
  if(diag<10 && len<16) return {t:'tap',x:P[0].x,y:P[0].y};
  const closed=_gd(P[0],P[P.length-1])<Math.max(26,diag*0.2) && len>diag*1.8;
  if(closed){
    const cx=xs.reduce((a,b)=>a+b,0)/P.length, cy=ys.reduce((a,b)=>a+b,0)/P.length, R=P.map(p=>Math.hypot(p.x-cx,p.y-cy)), mr=R.reduce((a,b)=>a+b,0)/R.length;
    const cv=Math.sqrt(R.reduce((a,r)=>a+(r-mr)*(r-mr),0)/R.length)/(mr||1);
    let V=_geoRDP(P,Math.max(10,diag*0.07)); if(V.length>2 && _gd(V[0],V[V.length-1])<Math.max(26,diag*0.2)) V=V.slice(0,-1);
    // neredeyse düz açıları at
    let changed=true; while(changed && V.length>3){ changed=false; for(let i=0;i<V.length;i++){ const a=V[(i-1+V.length)%V.length], v=V[i], b=V[(i+1)%V.length]; if(_geoAng(a,v,b)>160){ V.splice(i,1); changed=true; break; } } }
    if((cv<0.13 && V.length>=5) || (cv<0.09)) return {t:'circle',x:cx,y:cy,r:mr};
    if(V.length>=3) return {t:'poly',pts:_geoSnapAxes(V,true)};
  }
  const V=_geoRDP(P,Math.max(9,diag*0.06));
  return {t:'line',pts:_geoSnapAxes(V,false)};
}
/* yataya/dikeye yakın kenarları düzelt */
function _geoSnapAxes(V,closed){ const P=V.map(p=>({x:p.x,y:p.y})), n=P.length, m=closed?n:n-1;
  for(let i=0;i<m;i++){ const a=P[i], b=P[(i+1)%n], ang=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI, A=((ang%180)+180)%180;
    if(A<7||A>173){ const y=(a.y+b.y)/2; if(!(closed && i===m-1)){ a.y=y; b.y=y; } else b.y=a.y; }
    else if(Math.abs(A-90)<7){ const x=(a.x+b.x)/2; if(!(closed && i===m-1)){ a.x=x; b.x=x; } else b.x=a.x; } }
  return P; }
/* yeni köşeyi var olan noktaya ya da kenara yapıştır */
function _geoSnapPoint(sp,p,used){
  const K=(GEO&&GEO.k)||1; let best=null, bd=Math.max(30,14*K);
  sp.pts.forEach(q=>{ if(used && used.has(q.id)) return; const d=_gd(p,q); if(d<bd){ bd=d; best=q; } });
  if(best) return best.id;
  let bs=null, bsd=Math.max(20,10*K), bt=0;
  sp.segs.forEach(s=>{ const A=_geoP(sp,s.a), B=_geoP(sp,s.b); if(!A||!B) return; const r=_geoDistSeg(p,A,B); if(r.d<bsd && r.t>0.04 && r.t<0.96){ bsd=r.d; bs=s; bt=r.t; } });
  const id=_geoId(sp);
  if(bs){ const A=_geoP(sp,bs.a), B=_geoP(sp,bs.b); sp.pts.push({id,x:A.x+(B.x-A.x)*bt,y:A.y+(B.y-A.y)*bt,lb:_geoNextLb(sp),d:{k:'on',a:bs.a,b:bs.b,t:bt}}); }
  else sp.pts.push({id,x:p.x,y:p.y,lb:_geoNextLb(sp)});
  return id;
}
function _geoAddSeg(sp,a,b,o){ if(a===b || _geoSegOf(sp,a,b)) return null; const s=Object.assign({id:_geoId(sp),a,b},o||{}); sp.segs.push(s); return s; }
/* ── düzenleme ── */
function _geoPush(){ if(!GEO) return; GEO.undo.push(JSON.stringify(GEO.spec)); if(GEO.undo.length>60) GEO.undo.shift(); GEO.redo=[]; }
function _geoHit(sp,p){
  geoResolve(sp); const K=(GEO&&GEO.k)||1; let best=null, bd=Math.max(26,16*K);
  sp.pts.forEach(q=>{ const d=_gd(p,q); if(d<bd){ bd=d; best={k:'pt',id:q.id}; } }); if(best) return best;
  (sp.texts||[]).forEach(t=>{ if(Math.abs(p.x-t.x)<60 && Math.abs(p.y-t.y)<22) best={k:'tx',id:t.id}; }); if(best) return best;
  let sd=Math.max(18,12*K); sp.segs.forEach(s=>{ const A=_geoP(sp,s.a), B=_geoP(sp,s.b); if(!A||!B) return; const d=_geoDistSeg(p,A,B).d; if(d<sd){ sd=d; best={k:'seg',id:s.id}; } }); if(best) return best;
  sp.circs.forEach(c=>{ const O=_geoP(sp,c.c); if(O && Math.abs(_gd(O,p)-c.r)<Math.max(16,12*K)) best={k:'circ',id:c.id}; });
  return best;
}
function _geoDelPt(sp,id){
  const dead=new Set([id]); let grow=true;
  while(grow){ grow=false; sp.pts.forEach(p=>{ if(dead.has(p.id)) return; const d=p.d; if(d && [d.a,d.b,d.v,d.c].some(x=>x && dead.has(x))){ dead.add(p.id); grow=true; } }); }
  sp.pts=sp.pts.filter(p=>!dead.has(p.id)); sp.segs=sp.segs.filter(s=>!dead.has(s.a)&&!dead.has(s.b));
  sp.angs=sp.angs.filter(a=>!dead.has(a.v)&&!dead.has(a.a)&&!dead.has(a.b)); sp.marks=sp.marks.filter(m=>!dead.has(m.a)&&!dead.has(m.b));
  sp.circs=sp.circs.filter(c=>!dead.has(c.c)&&!(c.through&&dead.has(c.through))&&!(c.tan&&c.tan.some(x=>dead.has(x))));
  (sp.fills||[]).forEach(f=>{ f.pts=f.pts.filter(x=>!dead.has(x)); }); sp.fills=(sp.fills||[]).filter(f=>f.pts.length>=3);
}
function _geoStroke(P){
  const sp=GEO.spec, r=geoRecognize(P); if(!r) return;
  if(r.t==='tap'){ _geoTap(r); return; }
  _geoPush();
  if(r.t==='circle'){ const id=_geoId(sp); sp.pts.push({id,x:r.x,y:r.y,lb:'O'+(sp.pts.some(p=>p.lb==='O')?'′':''),hide:0}); sp.circs.push({id:_geoId(sp),c:id,r:r.r}); }
  else if(r.t==='poly'){ const used=new Set(); const ids=r.pts.map(p=>{ const id=_geoSnapPoint(sp,p,used); used.add(id); return id; });
    const uniq=ids.filter((x,i)=>ids.indexOf(x)===i); for(let i=0;i<uniq.length;i++) _geoAddSeg(sp,uniq[i],uniq[(i+1)%uniq.length]); }
  else { const used=new Set(); const ids=r.pts.map(p=>{ const id=_geoSnapPoint(sp,p,used); used.add(id); return id; });
    for(let i=0;i<ids.length-1;i++) _geoAddSeg(sp,ids[i],ids[i+1]); }
  _geoRedraw(); _geoUI();
}
const GEO_QUICK=['α','β','θ','x','y','°','′','√','½','cm','2a','90°','60°','45°','30°'];
function _geoAsk(title,val,ph,cb,o){
  o=o||{}; document.querySelectorAll('.geo-ask').forEach(x=>x.remove());
  const q=o.quick||GEO_QUICK, d=document.createElement('div'); d.className='geo-ask';
  const at=' placeholder="'+esc(ph||'')+'" autocapitalize="none" autocomplete="off" spellcheck="false" aria-label="'+esc(title)+'"';
  d.innerHTML='<div class="geo-askb" role="dialog" aria-label="'+esc(title)+'"><b>'+esc(title)+'</b>'+(o.multi?'<textarea rows="2"'+at+'>'+esc(val||'')+'</textarea>':'<input type="text" value="'+esc(val||'')+'"'+at+'/>')+
    (o.note?'<small class="geo-note">'+esc(o.note)+'</small>':'')+
    '<div class="geo-quick">'+q.map(s=>'<button type="button" data-q="'+esc(s)+'">'+esc(s)+'</button>').join('')+'</div>'+
    '<div class="geo-askbt"><button type="button" data-r="no">Vazgeç</button><button type="button" data-r="ok">Tamam</button></div></div>';
  document.body.appendChild(d); const inp=d.querySelector('input,textarea'); setTimeout(()=>{ try{ inp.focus(); inp.select(); }catch(_){} },60);
  const done=ok=>{ const v=inp.value; d.remove(); if(ok) cb(v); };
  d.addEventListener('click',e=>{ const b=e.target.closest('[data-q]'); if(b){ const t=b.dataset.q, a=inp.selectionStart==null?inp.value.length:inp.selectionStart, z=inp.selectionEnd==null?a:inp.selectionEnd;
      inp.value=inp.value.slice(0,a)+t+inp.value.slice(z); inp.focus(); try{ inp.setSelectionRange(a+t.length,a+t.length); }catch(_){} return; }
    const r=e.target.closest('[data-r]'); if(r) done(r.dataset.r==='ok'); else if(e.target===d) done(false); });
  inp.addEventListener('keydown',e=>{ if(e.key==='Enter' && !o.multi){ e.preventDefault(); done(true); } else if(e.key==='Escape'){ e.preventDefault(); done(false); } });
}
function _geoNeedTri(){ toast('Üçgenin bir köşesine dokun',true); }
function _geoTap(r){
  const sp=GEO.spec, tool=GEO.tool, h=_geoHit(sp,r);
  const ptOf=h&&h.k==='pt'?_geoP(sp,h.id):null, segOf=h&&h.k==='seg'?sp.segs.find(s=>s.id===h.id):null;
  if(tool==='pt'){ _geoPush(); _geoSnapPoint(sp,{x:r.x,y:r.y}); return _geoDone(); }
  if(tool==='del'){ if(!h) return; _geoPush();
    if(h.k==='pt') _geoDelPt(sp,h.id); else if(h.k==='seg'){ sp.segs=sp.segs.filter(s=>s.id!==h.id); } else if(h.k==='circ') sp.circs=sp.circs.filter(c=>c.id!==h.id); else if(h.k==='tx') sp.texts=sp.texts.filter(t=>t.id!==h.id);
    return _geoDone(); }
  if(tool==='bis'||tool==='med'||tool==='alt'){
    if(!ptOf) return _geoNeedTri(); const tri=_geoTri(sp,ptOf.id); if(!tri) return _geoNeedTri(); const [a,b]=tri; _geoPush();
    const id=_geoId(sp), k=tool==='bis'?'bis':(tool==='med'?'mid':'foot');
    sp.pts.push({id,x:0,y:0,lb:_geoNextLb(sp),d:(k==='mid'?{k,a,b}:{k,a,b,v:ptOf.id})}); geoResolve(sp);
    _geoAddSeg(sp,ptOf.id,id);
    if(k==='bis'){ sp.angs.push({id:_geoId(sp),v:ptOf.id,a:a,b:id,n:1,r:42,tk:1},{id:_geoId(sp),v:ptOf.id,a:id,b:b,n:1,r:42,tk:1}); }
    else if(k==='mid'){ sp.marks.push({id:_geoId(sp),k:'tick',a:a,b:id,n:1},{id:_geoId(sp),k:'tick',a:id,b:b,n:1}); }
    else { const D=_geoP(sp,id), A=_geoP(sp,a), B=_geoP(sp,b), dx=B.x-A.x, dy=B.y-A.y, t=((D.x-A.x)*dx+(D.y-A.y)*dy)/((dx*dx+dy*dy)||1);
      if(t<-0.01||t>1.01){ _geoAddSeg(sp,t<0?a:b,id,{dash:1,ext:1}); }
      sp.angs.push({id:_geoId(sp),v:id,a:ptOf.id,b:(t>0.5?a:b),right:1}); }
    return _geoDone(); }
  if(tool==='mid'){ if(!segOf) return toast('Bir kenara dokun',true); _geoPush(); const id=_geoId(sp); sp.pts.push({id,x:0,y:0,lb:_geoNextLb(sp),d:{k:'mid',a:segOf.a,b:segOf.b}});
    sp.marks.push({id:_geoId(sp),k:'tick',a:segOf.a,b:id,n:1},{id:_geoId(sp),k:'tick',a:id,b:segOf.b,n:1}); return _geoDone(); }
  if(tool==='right'||tool==='ang'){ if(!ptOf) return toast('Açının köşesine dokun',true); const tri=_geoTri(sp,ptOf.id); if(!tri) return toast('Bu noktada iki kenar birleşmeli',true);
    const ex=sp.angs.find(a=>a.v===ptOf.id && ((a.a===tri[0]&&a.b===tri[1])||(a.a===tri[1]&&a.b===tri[0])));
    if(tool==='right'){ _geoPush(); if(ex && ex.right) sp.angs=sp.angs.filter(a=>a!==ex); else { if(ex) sp.angs=sp.angs.filter(a=>a!==ex); sp.angs.push({id:_geoId(sp),v:ptOf.id,a:tri[0],b:tri[1],right:1}); } return _geoDone(); }
    return _geoAsk('Açı yazısı',ex?ex.lb:'','ör. 60°, α, x',v=>{ _geoPush(); if(ex){ if(!v.trim()&&!ex.n) sp.angs=sp.angs.filter(a=>a!==ex); else { ex.lb=v.trim(); ex.right=0; } } else sp.angs.push({id:_geoId(sp),v:ptOf.id,a:tri[0],b:tri[1],n:1,lb:v.trim()}); _geoDone(); }); }
  if(tool==='tick'){ if(!segOf) return toast('Bir kenara dokun',true); _geoPush(); const m=sp.marks.find(x=>x.k==='tick'&&((x.a===segOf.a&&x.b===segOf.b)||(x.a===segOf.b&&x.b===segOf.a)));
    if(m){ m.n=(m.n%3)+1; if(m._c>=3){ sp.marks=sp.marks.filter(x=>x!==m); } else m._c=(m._c||1)+1; } else sp.marks.push({id:_geoId(sp),k:'tick',a:segOf.a,b:segOf.b,n:1,_c:1}); return _geoDone(); }
  if(tool==='dash'){ if(!segOf && !(h&&h.k==='circ')) return toast('Bir kenara dokun',true); _geoPush(); if(segOf) segOf.dash=segOf.dash?0:1; else { const c=sp.circs.find(x=>x.id===h.id); c.dash=c.dash?0:1; } return _geoDone(); }
  if(tool==='cc'||tool==='ic'){ if(!ptOf) return _geoNeedTri(); const tri=_geoTri(sp,ptOf.id); if(!tri) return _geoNeedTri(); _geoPush();
    const O=_geoId(sp); sp.pts.push({id:O,x:0,y:0,lb:sp.pts.some(p=>p.lb==='O')?'':'O',d:{k:tool,a:ptOf.id,b:tri[0],c:tri[1]}}); geoResolve(sp);
    if(tool==='cc') sp.circs.push({id:_geoId(sp),c:O,through:ptOf.id}); else sp.circs.push({id:_geoId(sp),c:O,tan:[tri[0],tri[1]]});
    return _geoDone(); }
  if(tool==='fill'){ if(!ptOf) return toast('Boyanacak üçgenin bir köşesine dokun',true); const tri=_geoTri(sp,ptOf.id); if(!tri) return _geoNeedTri(); _geoPush();
    const key=[ptOf.id,...tri].sort().join(','); const ex=(sp.fills||[]).find(f=>f.pts.slice().sort().join(',')===key); sp.fills=sp.fills||[];
    if(ex) sp.fills=sp.fills.filter(f=>f!==ex); else sp.fills.push({id:_geoId(sp),pts:[ptOf.id,...tri],col:'rgba(250,204,21,.38)'}); return _geoDone(); }
  // çiz / yazı aracı: noktaya dokun → harf, kenara → uzunluk yazısı, boşluğa (yazı aracında) → serbest yazı
  if(ptOf) return _geoAsk('Nokta adı',ptOf.lb,'ör. A',v=>{ _geoPush(); ptOf.lb=v.trim().slice(0,4); _geoDone(); });
  if(segOf) return _geoAsk('Kenar yazısı',segOf.lb,'ör. 8 cm, x, 2a',v=>{ _geoPush(); segOf.lb=v.trim().slice(0,14); _geoDone(); });
  if(h&&h.k==='tx'){ const t=sp.texts.find(x=>x.id===h.id); return _geoAsk('Yazı',t.t,'',v=>{ _geoPush(); if(v.trim()) t.t=v.trim(); else sp.texts=sp.texts.filter(x=>x!==t); _geoDone(); }); }
  if(tool==='txt') return _geoAsk('Yazı',"",'ör. Şekil 1',v=>{ if(!v.trim()) return; _geoPush(); sp.texts.push({id:_geoId(sp),x:r.x,y:r.y,t:v.trim().slice(0,30)}); _geoDone(); });
}
function _geoDone(){ _geoRedraw(); _geoUI(); }
/* hazır şekiller (çizmek zor olursa) */
const GEO_TPL=[
  {t:'Üçgen',p:[[300,520],[720,520],[560,180]]},
  {t:'Dik üçgen',p:[[300,520],[720,520],[300,200]],right:0},
  {t:'İkizkenar',p:[[300,520],[700,520],[500,170]]},
  {t:'Eşkenar',p:[[310,500],[690,500],[500,170.9]]},
  {t:'Kare',p:[[340,180],[660,180],[660,500],[340,500]]},
  {t:'Dikdörtgen',p:[[260,220],[740,220],[740,480],[260,480]]},
  {t:'Paralelkenar',p:[[330,200],[760,200],[670,480],[240,480]]},
  {t:'Yamuk',p:[[380,200],[640,200],[760,480],[260,480]]},
  {t:'Çember',circle:1}
];
function _geoTplAdd(i){
  const T=GEO_TPL[i], sp=GEO.spec, dy=(_geoGH(sp)-660)/2; _geoPush();
  if(T.circle){ const id=_geoId(sp); sp.pts.push({id,x:500,y:330+dy,lb:'O'}); sp.circs.push({id:_geoId(sp),c:id,r:200}); return _geoDone(); }
  const ids=T.p.map(([x,y])=>{ const id=_geoId(sp); sp.pts.push({id,x,y:y+dy,lb:_geoNextLb(sp)}); return id; });
  for(let k=0;k<ids.length;k++) _geoAddSeg(sp,ids[k],ids[(k+1)%ids.length]);
  if(T.right!=null){ const v=ids[T.right]; sp.angs.push({id:_geoId(sp),v,a:ids[(T.right+1)%3],b:ids[(T.right+2)%3],right:1}); }
  _geoDone();
}
const GEO_TOOLS=[['draw','✏️','Çiz'],['move','✋','Taşı'],['pt','•','Nokta'],['txt','Aa','Yazı'],['bis','∡','Açıortay'],['med','⟂½','Kenarortay'],['alt','⊥','Yükseklik'],['mid','◦','Orta nokta'],
  ['ang','∠','Açı'],['right','⦜','Dik açı'],['tick','≡','Eşit kenar'],['dash','┄','Kesikli'],['cc','○','Çevrel çember'],['ic','◎','İç teğet'],['fill','▰','Boya'],['del','🗑','Sil']];
const GEO_HINT={draw:'Kabaca çiz: düz çizgi, üçgen, dörtgen ya da çember. Noktaya dokununca adını, kenara dokununca yazısını değiştirirsin.',move:'Noktaları sürükleyerek şekli düzelt.',pt:'Nokta eklemek için dokun (kenarın üstüne dokunursan nokta kenarda kalır).',
  txt:'Yazı eklemek için boş yere dokun.',bis:'Açıortay için üçgenin köşesine dokun.',med:'Kenarortay için üçgenin köşesine dokun.',alt:'Yükseklik için üçgenin köşesine dokun.',mid:'Orta nokta için kenara dokun.',
  ang:'Açı yayı ve yazısı için köşeye dokun.',right:'Dik açı işareti için köşeye dokun.',tick:'Eşit kenar işareti için kenara dokun (tekrar dokundukça 1-2-3 çizgi).',dash:'Kenarı kesikli yapmak için dokun.',cc:'Çevrel çember için üçgenin köşesine dokun.',
  ic:'İç teğet çember için üçgenin köşesine dokun.',fill:'Üçgeni boyamak için köşesine dokun.',del:'Silmek için noktaya, kenara ya da çembere dokun.'};
function geoOpen(spec,onDone){
  GEO={spec:(spec&&spec.kind==='geo')?JSON.parse(JSON.stringify(spec)):geoDefault(),onDone,tool:'draw',undo:[],redo:[],pen:false,penDown:false,penUp:0,stroke:null,sel:null,k:1};
  ['#geo','.geo-ask'].forEach(q=>document.querySelectorAll(q).forEach(x=>x.remove()));
  const ov=document.createElement('div'); ov.className='geo-ov'; ov.id='geo';
  ov.innerHTML='<div class="geo" role="dialog" aria-label="Geometri çizimi"><div class="geo-top"><b>📐 Geometri</b>'+
    '<div class="geo-tb"><button type="button" data-g="undo" aria-label="Geri al">↶</button><button type="button" data-g="redo" aria-label="Yinele">↷</button><button type="button" data-g="tpl"><span class="lg">Hazır şekil</span><span class="sm">Hazır</span></button><button type="button" data-g="clr" aria-label="Temizle"><span class="lg">Temizle</span><span class="sm">🗑</span></button></div>'+
    '<button type="button" class="geo-x" data-g="x" aria-label="Kapat">✕</button></div>'+
    '<div class="geo-cvw"><canvas id="geo-c" data-rk-cv="1"></canvas></div>'+
    '<div class="geo-hint" id="geo-hint"></div>'+
    '<div class="geo-tools" id="geo-tools">'+GEO_TOOLS.map(t=>'<button type="button" data-t="'+t[0]+'"><i>'+t[1]+'</i><span>'+t[2]+'</span></button>').join('')+'</div>'+
    '<div class="geo-bot"><button type="button" class="geo-sec" data-g="x">Vazgeç</button><button type="button" class="geo-ok" data-g="ok">Soruya ekle</button></div></div>';
  document.body.appendChild(ov); requestAnimationFrame(()=>ov.classList.add('on'));
  const cv=ov.querySelector('#geo-c'); cv.style.touchAction='none';
  const pos=e=>{ const r=cv.getBoundingClientRect(); return {x:(e.clientX-r.left)*GEO_W/r.width, y:(e.clientY-r.top)*_geoGH(GEO&&GEO.spec)/r.height}; };
  let act=null;
  cv.addEventListener('pointerdown',e=>{
    if(!GEO) return; if(e.pointerType==='pen'){ GEO.pen=true; GEO.penDown=true; }
    if(GEO.pen && e.pointerType==='touch' && (GEO.tool!=='move' || GEO.penDown || Date.now()-GEO.penUp<400)) return;   // kalem varken avuç dokunuşları yok
    if(act) return; e.preventDefault(); try{ cv.setPointerCapture(e.pointerId); }catch(_){}
    const p=pos(e), sp=GEO.spec;
    if(GEO.tool==='move'){ const h=_geoHit(sp,p); if(h && h.k==='pt'){ const P=_geoP(sp,h.id); if(P.d && P.d.k!=='on'){ toast('Bu nokta başka noktalara bağlı; köşeleri taşı'); return; } act={id:e.pointerId,mode:'drag',pt:P,start:p,pushed:false}; GEO.sel=P.id; _geoRedraw(); }
      else if(h && h.k==='tx'){ act={id:e.pointerId,mode:'dragt',t:sp.texts.find(x=>x.id===h.id),start:p,pushed:false}; }
      return; }
    act={id:e.pointerId,mode:'stroke'}; GEO.stroke=[p]; });
  cv.addEventListener('pointermove',e=>{
    if(!act || !GEO || e.pointerId!==act.id) return; e.preventDefault();
    const ce=e.getCoalescedEvents?e.getCoalescedEvents():null, evs=(ce&&ce.length)?ce:[e];
    if(act.mode!=='stroke' && !act.pushed){ const q=pos(e); if(Math.hypot(q.x-act.start.x,q.y-act.start.y)<3*GEO.k) return; _geoPush(); act.pushed=true; }
    if(act.mode==='stroke'){ evs.forEach(ev=>GEO.stroke.push(pos(ev))); _geoRedraw(); }
    else if(act.mode==='drag'){ const p=pos(e), P=act.pt, sp=GEO.spec;
      if(P.d && P.d.k==='on'){ const A=_geoP(sp,P.d.a), B=_geoP(sp,P.d.b); if(A&&B){ P.d.t=Math.max(0.02,Math.min(0.98,_geoDistSeg(p,A,B).t)); } }
      else { P.x=Math.max(10,Math.min(GEO_W-10,p.x)); P.y=Math.max(10,Math.min(_geoGH(sp)-10,p.y)); }
      _geoRedraw(); }
    else if(act.mode==='dragt'){ const p=pos(e); act.t.x=p.x; act.t.y=p.y; _geoRedraw(); } });
  const up=e=>{ if(!GEO) return; if(e.pointerType==='pen'){ GEO.penDown=false; GEO.penUp=Date.now(); }
    if(!act || e.pointerId!==act.id) return; const a=act; act=null;
    if(a.mode==='stroke'){ const P=GEO.stroke||[]; GEO.stroke=null; _geoStroke(P); }
    else { GEO.sel=null; _geoRedraw(); _geoUI(); } };
  cv.addEventListener('pointerup',up); cv.addEventListener('pointercancel',e=>{ if(!GEO) return; if(e.pointerType==='pen'){ GEO.penDown=false; GEO.penUp=Date.now(); } if(act && e.pointerId===act.id){ act=null; GEO.stroke=null; _geoRedraw(); } });
  ov.addEventListener('click',e=>{ if(!GEO) return;
    const t=e.target.closest('[data-t]'); if(t){ GEO.tool=t.dataset.t; _geoUI(); return; }
    const b=e.target.closest('[data-g]'); if(!b) return; const g=b.dataset.g, sp=GEO.spec;
    if(g==='x'){ geoClose(); return; }
    if(g==='undo'){ if(GEO.undo.length){ GEO.redo.push(JSON.stringify(sp)); GEO.spec=JSON.parse(GEO.undo.pop()); _geoDone(); } return; }
    if(g==='redo'){ if(GEO.redo.length){ GEO.undo.push(JSON.stringify(sp)); GEO.spec=JSON.parse(GEO.redo.pop()); _geoDone(); } return; }
    if(g==='clr'){ if(!sp.pts.length) return; _geoPush(); GEO.spec=geoDefault(); _geoDone(); return; }
    if(g==='tpl'){ rdAction('Hazır şekil','Şekil çizim alanına eklenir; köşeleri Taşı ile değiştirebilirsin.',GEO_TPL.map((T,i)=>({ic:'test',t:T.t,fn:()=>_geoTplAdd(i)}))); return; }
    if(g==='ok'){ if(!sp.pts.length && !sp.segs.length) return toast('Önce bir şekil çiz',true); const ex=geoExport(sp); if(!ex) return; const cb=GEO.onDone, s=JSON.parse(JSON.stringify(sp)); geoClose(); if(cb) cb(ex.url,s,ex.mm); return; } });
  window.addEventListener('resize',_geoFit);
  _geoUI(); _geoFit(); requestAnimationFrame(_geoFit);
}
function _geoFit(){ const cv=$('geo-c'); if(!cv||!GEO) return; const wrap=cv.parentElement, box=cv.closest('.geo'); if(!box) return;
  let used=0; [...box.children].forEach(x=>{ if(x!==wrap && !x.hidden) used+=x.offsetHeight; });
  const W=Math.max(200,wrap.clientWidth-24), Hm=Math.max(180,box.clientHeight-used-10);
  const sp=GEO.spec; geoResolve(sp); let need=0; sp.pts.forEach(p=>{ need=Math.max(need,p.y+60); }); (sp.circs||[]).forEach(c=>{ const O=_geoP(sp,c.c); if(O) need=Math.max(need,O.y+c.r+40); }); (sp.texts||[]).forEach(t=>{ need=Math.max(need,t.y+40); });
  if(!GEO.fixH) sp.h=Math.round(Math.max(560,Math.min(1500,Hm/W*GEO_W),need)); const GH=_geoGH(sp);
  let w=W, h=w*GH/GEO_W; if(h>Hm){ h=Hm; w=h*GEO_W/GH; } cv.style.width=Math.round(w)+'px'; cv.style.height=Math.round(h)+'px'; GEO.k=GEO_W/Math.max(1,Math.round(w)); _geoRedraw(); }
function _geoRedraw(){ const cv=$('geo-c'); if(!cv||!GEO) return; const dpr=Math.min(2,window.devicePixelRatio||1), cssW=parseFloat(cv.style.width)||600;
  geoDraw(GEO.spec,cv,{scale:cssW*dpr/GEO_W,grid:true,stroke:GEO.stroke,sel:GEO.sel}); }
function _geoUI(){ if(!GEO) return; document.querySelectorAll('#geo-tools [data-t]').forEach(b=>b.classList.toggle('on',b.dataset.t===GEO.tool));
  const h=$('geo-hint'); if(h) h.textContent=(GEO.pen?'✒️ Kalem algılandı · ':'')+(GEO_HINT[GEO.tool]||'');
  const u=document.querySelector('#geo [data-g="undo"]'), r=document.querySelector('#geo [data-g="redo"]'); if(u) u.disabled=!GEO.undo.length; if(r) r.disabled=!GEO.redo.length; }
function geoClose(){ const ov=$('geo'); if(ov){ ov.classList.remove('on'); setTimeout(()=>ov.remove(),200); } window.removeEventListener('resize',_geoFit); GEO=null; document.querySelectorAll('.geo-ask').forEach(x=>x.remove()); }

/* ═════════ FEN ŞEKİLLERİ — kimya ve fizik düzenekleri ═════════
   Hazır şekiller sahneye eklenir: beher, erlen, deney tüpü, balon joje, dereceli silindir, büret, huni, balon, termometre,
   ısıtıcı, pistonlu kap, musluklu kaplar, tanecik ve atom modeli, elektroliz ve pil düzeneği; zemin, eğik düzlem, blok,
   top, araba, makara, yay, kaldıraç, mıknatıs; pil, direnç, ampul, anahtar, ölçer, sığaç; mercek, ayna, mum.
   Şekil sürüklenir, köşesinden büyütülür, üstteki tutamaktan döndürülür, aynalanır, yazı eklenir. Blok, top ve araba
   eğik düzleme ya da zemine bırakılınca yüzeye oturur. Kalemle çizilen çizgi düzleşir, uçları şekillere yapışır
   (ip, tel, ışın, kuvvet oku). Yazılarda H2O → H₂O, Cu^2+ → Cu²⁺, cm3 → cm³ olur. Sahne saklanır, sonra düzenlenebilir. */
const FZ_W=1000, FZ_H=700, _fzGH=sp=>Math.max(400,+(sp&&sp.h)||700), FZ_INK='#111827', FZ_LW=3, FZ_LIQ='#D6E8F7', FZ_LIQL='#6E98BE', FZ_GR='#E5E7EB', FZ_GL='#F3F4F6';
let FEN=null;
function fenDefault(){ return {kind:'fen',v:1,objs:[],n:0}; }
function _fzId(sp){ sp.n=(sp.n||0)+1; return 'f'+sp.n; }
function _fzRng(seed){ let a=(seed>>>0)||1; return ()=>{ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }; }
const _fzFont=(fs,b)=>(b?'800 ':'600 ')+(Math.round(fs*10)/10)+'px "IBM Plex Sans",-apple-system,system-ui,sans-serif';
function _fzPen(g,lw){ g.strokeStyle=FZ_INK; g.lineWidth=lw||FZ_LW; g.lineCap='round'; g.lineJoin='round'; g.setLineDash([]); }
const _fzFill=f=>f==='koyu'?'#9CA3AF':(f==='gri'?'#E5E7EB':'#fff');
function _fzRR(g,x,y,w,h,r){ r=Math.max(0,Math.min(r,w/2,h/2)); g.moveTo(x+r,y); g.arcTo(x+w,y,x+w,y+h,r); g.arcTo(x+w,y+h,x,y+h,r); g.arcTo(x,y+h,x,y,r); g.arcTo(x,y,x+w,y,r); g.closePath(); }
/* sıvı: kabın iç yolu ile kırpılır; men=1 ise yüzey hafif çukur (menisküs) */
function _fzLiq(g,path,y,o){
  g.save(); g.beginPath(); path(g); g.clip(); g.fillStyle=FZ_LIQ; g.beginPath();
  if(o&&o.men){ const m=(o.xl+o.xr)/2; g.moveTo(o.xl-2,y-5); g.quadraticCurveTo(m,y+9,o.xr+2,y-5); g.lineTo(o.xr+2,y+5000); g.lineTo(o.xl-2,y+5000); g.closePath(); g.fill();
    g.strokeStyle=FZ_LIQL; g.lineWidth=2; g.beginPath(); g.moveTo(o.xl-2,y-5); g.quadraticCurveTo(m,y+9,o.xr+2,y-5); g.stroke(); }
  else { g.rect(-5000,y,10000,10000); g.fill(); g.strokeStyle=FZ_LIQL; g.lineWidth=2; g.beginPath(); g.moveTo(-5000,y); g.lineTo(5000,y); g.stroke(); }
  g.restore();
}
function _fzScatter(rnd,n,x0,y0,x1,y1,rad,minD,tries,ex){ const P=[]; for(let i=0;i<n;i++){ let ok=false;
    for(let k=0;k<(tries||300)&&!ok;k++){ const x=x0+rad+rnd()*Math.max(0,x1-x0-2*rad), y=y0+rad+rnd()*Math.max(0,y1-y0-2*rad);
      if(ex && k<(tries||300)*.8 && Math.abs(x-ex.x)<ex.w/2+rad && Math.abs(y-ex.y)<ex.h/2+rad) continue;
      if(P.every(q=>Math.hypot(q.x-x,q.y-y)>=minD)){ P.push({x,y,a:rnd()*Math.PI*2}); ok=true; } }
    if(!ok) break; } return P; }
function _fzMol(g,x,y,m,r,a,fill){ const pts=m===1?[[0,0]]:(m===2?[[-.72,0],[.72,0]]:[[-.86,.42],[.86,.42],[0,-.22]]), ca=Math.cos(a), sa=Math.sin(a);
  pts.forEach(([u,v])=>{ const px=x+(u*ca-v*sa)*r, py=y+(u*sa+v*ca)*r; g.fillStyle=fill; g.beginPath(); g.arc(px,py,r,0,Math.PI*2); g.fill(); g.lineWidth=2; g.strokeStyle=FZ_INK; g.stroke(); }); }
/* ── kimyasal yazı: H2O → H₂O, Cu^2+ → Cu²⁺, SO4^2- / SO42- → SO₄²⁻, cm3 → cm³, _x alt, ^x üst ── */
function _fzRuns(s){
  const ch=[], md=[], n=s.length;
  for(let i=0;i<n;i++){ const c=s[i];
    if((c==='^'||c==='_') && i+1<n && s[i+1]!==' '){ const m=c==='^'?'p':'b'; let j=i+1;
      if(s[j]==='{'){ j++; while(j<n && s[j]!=='}'){ ch.push(s[j]); md.push(m); j++; } i=j; continue; }
      while(j<n && /[0-9A-Za-z+\-−]/.test(s[j])){ ch.push(s[j]); md.push(m); j++; if(m==='p' && /[+\-−]/.test(s[j-1])) break; }
      i=j-1; continue; }
    ch.push(c); md.push('n'); }
  const L=ch.length, isL=c=>/[A-Za-zÇĞİÖŞÜçğıöşü)\]]/.test(c||''), endAt=k=>k>=L||/[\s),;\]\/(]/.test(ch[k]);
  for(let i=0;i<L;i++){ if(md[i]!=='n') continue; const c=ch[i];
    if(/[0-9]/.test(c) && isL(ch[i-1]) && md[i-1]==='n'){
      let j=i; while(j<L && /[0-9]/.test(ch[j]) && md[j]==='n') j++;
      const pre=ch.slice(Math.max(0,i-2),i).join('');
      if(/^(cm|dm|mm|km)$/.test(pre) && !isL(ch[i-3]) && j-i===1 && /[23]/.test(c) && endAt(j)) md[i]='p';
      else if(/[+\-−]/.test(ch[j]||'') && endAt(j+1)){
        // Fe3+, Cu2+ (tek element) → yük; NH4+, NO3- (çok atomlu) → alt indis + yük; SO42- → SO₄²⁻
        let st=i; while(st>0 && /[A-Za-z]/.test(ch[st-1]) && md[st-1]==='n') st--; const mono=/^[A-Z][a-z]?$/.test(ch.slice(st,i).join(''));
        if(j-i===1 && !mono){ md[i]='b'; md[j]='p'; } else { for(let k=i;k<j-1;k++) md[k]='b'; md[j-1]='p'; md[j]='p'; }
        j++; }
      else for(let k=i;k<j;k++) md[k]='b';
      i=j-1; continue; }
    if(/[+\-−]/.test(c) && /[A-Za-z\]]/.test(ch[i-1]||'') && md[i-1]==='n' && endAt(i+1)) md[i]='p';
  }
  const R=[]; for(let i=0;i<L;i++){ let c=ch[i]; if(md[i]==='p' && c==='-') c='−'; if(R.length && R[R.length-1].m===md[i]) R[R.length-1].t+=c; else R.push({m:md[i],t:c}); }
  return R;
}
function _fzTxt(g,s,x,y,fs,al,halo,bold){
  s=String(s==null?'':s); if(!s) return; const lines=s.split('\n'), lh=fs*1.18; let y0=y-(lines.length-1)*lh/2;
  g.textBaseline='middle'; g.textAlign='left';
  lines.forEach(line=>{ const R=_fzRuns(line); let W=0; R.forEach(r=>{ g.font=_fzFont(r.m==='n'?fs:fs*.66,bold); r.w=g.measureText(r.t).width; W+=r.w; });
    let cx=al==='l'?x:(al==='r'?x-W:x-W/2);
    R.forEach(r=>{ g.font=_fzFont(r.m==='n'?fs:fs*.66,bold); const yy=y0+(r.m==='b'?fs*.26:(r.m==='p'?-fs*.34:0));
      if(halo){ g.lineWidth=fs*.22; g.strokeStyle='#fff'; g.lineJoin='round'; g.strokeText(r.t,cx,yy); }
      g.fillStyle=FZ_INK; g.fillText(r.t,cx,yy); cx+=r.w; });
    y0+=lh; });
}
function _fzTxtSize(g,s,fs,bold){ const lines=String(s||'').split('\n'); let W=0; lines.forEach(line=>{ let w=0; _fzRuns(line).forEach(r=>{ g.font=_fzFont(r.m==='n'?fs:fs*.66,bold); w+=g.measureText(r.t).width; }); W=Math.max(W,w); }); return {w:W,h:lines.length*fs*1.18}; }
/* ═════ şekiller (yerel koordinat: merkez 0,0; genişlik w, yükseklik h) — dönen dizi: dik yazılacak yazılar ═════ */
function _fzBeher(g,w,h,p){ const L=-w/2,R=w/2,T=-h/2,B=h/2,rr=Math.min(14,w*.08);
  const path=g=>{ g.moveTo(L,T); g.lineTo(L,B-rr); g.quadraticCurveTo(L,B,L+rr,B); g.lineTo(R-rr,B); g.quadraticCurveTo(R,B,R,B-rr); g.lineTo(R,T); g.closePath(); };
  if(p.lv>0) _fzLiq(g,path,B-(h-16)*p.lv);
  _fzPen(g); g.beginPath(); g.moveTo(L-12,T-6); g.quadraticCurveTo(L-1,T-3,L,T+12); g.lineTo(L,B-rr); g.quadraticCurveTo(L,B,L+rr,B); g.lineTo(R-rr,B); g.quadraticCurveTo(R,B,R,B-rr); g.lineTo(R,T+8); g.quadraticCurveTo(R,T,R+6,T-4); g.stroke();
  if(p.gr){ g.lineWidth=2; for(let i=1;i<=4;i++){ const y=B-(h-26)*i/5; g.beginPath(); g.moveTo(L+6,y); g.lineTo(L+(i%2?18:28),y); g.stroke(); } } }
function _fzErlen(g,w,h,p){ const L=-w/2,R=w/2,T=-h/2,B=h/2,nw=Math.max(14,w*.17),nh=h*.3,rr=12;
  const body=(g,lip)=>{ if(lip){ g.moveTo(-nw-7,T-3); g.quadraticCurveTo(-nw,T-1,-nw,T+8); } else g.moveTo(-nw,T);
    g.lineTo(-nw,T+nh); g.lineTo(L+4,B-rr*.8); g.quadraticCurveTo(L,B,L+rr,B); g.lineTo(R-rr,B); g.quadraticCurveTo(R,B,R-4,B-rr*.8); g.lineTo(nw,T+nh);
    if(lip){ g.lineTo(nw,T+8); g.quadraticCurveTo(nw,T-1,nw+7,T-3); } else { g.lineTo(nw,T); g.closePath(); } };
  if(p.lv>0) _fzLiq(g,g2=>body(g2,0),B-(h-14)*p.lv);
  _fzPen(g); g.beginPath(); body(g,1); g.stroke(); }
function _fzTup(g,w,h,p){ const T=-h/2,B=h/2,tw=Math.max(8,w/2-6);
  const path=g=>{ g.moveTo(-tw,T); g.lineTo(-tw,B-tw); g.arc(0,B-tw,tw,Math.PI,0,true); g.lineTo(tw,T); g.closePath(); };
  if(p.lv>0) _fzLiq(g,path,B-(h-12)*p.lv);
  _fzPen(g); g.beginPath(); g.moveTo(-tw-6,T-3); g.quadraticCurveTo(-tw,T-1,-tw,T+8); g.lineTo(-tw,B-tw); g.arc(0,B-tw,tw,Math.PI,0,true); g.lineTo(tw,T+8); g.quadraticCurveTo(tw,T-1,tw+6,T-3); g.stroke(); }
function _fzJojeG(w,h){ const R=Math.min(w/2,h*.36), nw=Math.max(9,R*.24), cy=h/2-R*.93, th=Math.asin(Math.min(.95,nw/R)), fb=Math.asin(.93); return {R,nw,cy,th,fb,fx:R*Math.cos(fb),yj:cy-R*Math.cos(th)}; }
function _fzJoje(g,w,h,p){ const T=-h/2,B=h/2,{R,nw,cy,th,fb,fx,yj}=_fzJojeG(w,h);
  const path=g=>{ g.moveTo(-nw,T); g.lineTo(-nw,yj); g.arc(0,cy,R,1.5*Math.PI-th,Math.PI-fb,true); g.lineTo(fx,B); g.arc(0,cy,R,fb,-.5*Math.PI+th,true); g.lineTo(nw,T); g.closePath(); };
  if(p.lv>0) _fzLiq(g,path,B-(B-T-10)*p.lv);
  _fzPen(g); g.beginPath(); g.moveTo(-nw-6,T-3); g.quadraticCurveTo(-nw,T-1,-nw,T+8); g.lineTo(-nw,yj); g.arc(0,cy,R,1.5*Math.PI-th,Math.PI-fb,true); g.lineTo(fx,B); g.arc(0,cy,R,fb,-.5*Math.PI+th,true); g.lineTo(nw,T+8); g.quadraticCurveTo(nw,T-1,nw+6,T-3); g.stroke();
  const my=T+(yj-T)*.36; g.lineWidth=2; g.beginPath(); g.moveTo(-nw-7,my); g.lineTo(nw+7,my); g.stroke(); }
function _fzSil(g,w,h,p){ const T=-h/2,B=h/2,tw=Math.max(10,w*.3),fh=Math.max(8,h*.04),Bt=B-fh,fw=w/2;
  if(p.lv>0) _fzLiq(g,g2=>g2.rect(-tw,T,2*tw,Bt-T),Bt-(Bt-T-14)*p.lv,{men:1,xl:-tw,xr:tw});
  _fzPen(g); g.beginPath(); g.moveTo(-tw-7,T-3); g.quadraticCurveTo(-tw,T-1,-tw,T+8); g.lineTo(-tw,Bt); g.moveTo(tw,Bt); g.lineTo(tw,T+8); g.quadraticCurveTo(tw,T-1,tw+4,T-3); g.stroke();
  g.fillStyle='#fff'; g.beginPath(); g.moveTo(-fw+6,Bt); g.lineTo(fw-6,Bt); g.quadraticCurveTo(fw,Bt,fw,Bt+6); g.lineTo(fw,B); g.lineTo(-fw,B); g.lineTo(-fw,Bt+6); g.quadraticCurveTo(-fw,Bt,-fw+6,Bt); g.closePath(); g.fill(); g.stroke();
  g.lineWidth=1.8; const top=T+20; for(let i=1;i<=10;i++){ const y=Bt-(Bt-top)*i/10; g.beginPath(); g.moveTo(-tw+2,y); g.lineTo(-tw+(i%5?9:18),y); g.stroke(); } }
function _fzBuret(g,w,h,p){ const T=-h/2,B=h/2,tw=Math.max(7,w*.2),sy=B-h*.13;
  if(p.lv>0) _fzLiq(g,g2=>g2.rect(-tw,T,2*tw,sy-6-T),(sy-6)-((sy-6)-T-12)*p.lv,{men:1,xl:-tw,xr:tw});
  _fzPen(g); g.beginPath(); g.moveTo(-tw,T); g.lineTo(-tw,sy-8); g.moveTo(tw,T); g.lineTo(tw,sy-8); g.stroke();
  g.lineWidth=1.6; for(let i=1;i<=20;i++){ const y=T+14+(sy-34-T)*i/20; g.beginPath(); g.moveTo(-tw+1,y); g.lineTo(-tw+(i%5?5:11),y); g.stroke(); }
  _fzPen(g); g.fillStyle='#fff'; g.beginPath(); g.rect(-tw-3,sy-8,2*tw+6,16); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(tw+3,sy); g.lineTo(w/2-2,sy); g.stroke(); g.beginPath(); g.moveTo(w/2-2,sy-10); g.lineTo(w/2-2,sy+10); g.stroke();
  g.beginPath(); g.moveTo(-tw*.65,sy+8); g.lineTo(-3,B); g.moveTo(tw*.65,sy+8); g.lineTo(3,B); g.stroke(); }
function _fzHuni(g,w,h,p){ const L=-w/2,R=w/2,T=-h/2,B=h/2,sw=Math.max(6,w*.07),cy=T+h*.5;
  if(p.k==='suz'){ g.setLineDash([9,7]); g.lineWidth=2; g.strokeStyle=FZ_INK; g.beginPath(); g.moveTo(L+14,T+6); g.lineTo(0,cy-10); g.lineTo(R-14,T+6); g.stroke(); g.setLineDash([]); }
  _fzPen(g); g.beginPath(); g.moveTo(L,T); g.lineTo(-sw,cy); g.lineTo(-sw,B-9); g.moveTo(R,T); g.lineTo(sw,cy); g.lineTo(sw,B); g.stroke(); }
function _fzBalon(g,w,h,p){ const L=-w/2,R=w/2,T=-h/2,B=h/2,by=T+h*.74;
  g.beginPath(); g.moveTo(0,T); g.bezierCurveTo(R*1.36,T,R*1.28,T+h*.58,0,by); g.bezierCurveTo(L*1.28,T+h*.58,L*1.36,T,0,T); g.closePath();
  g.fillStyle=p.f?'#E5E7EB':'#fff'; g.fill(); _fzPen(g); g.stroke();
  g.fillStyle=FZ_INK; g.beginPath(); g.moveTo(0,by); g.lineTo(-7,by+10); g.lineTo(7,by+10); g.closePath(); g.fill();
  g.lineWidth=2; g.beginPath(); g.moveTo(0,by+10); const seg=(B-by-10)/3; for(let i=1;i<=3;i++) g.quadraticCurveTo(i%2?10:-10,by+10+seg*(i-.5),0,by+10+seg*i); g.stroke(); }
function _fzTerm(g,w,h,p){ const T=-h/2,B=h/2,br=Math.max(10,w/2-2),tw=Math.max(5,br*.45),cy=B-br,al=Math.asin(Math.min(.95,tw/br)),yb=cy-Math.sqrt(br*br-tw*tw);
  const lvY=yb-(yb-T-tw-8)*Math.max(0,Math.min(1,p.lv));
  g.fillStyle='#6B7280'; g.beginPath(); g.arc(0,cy,br-5,0,Math.PI*2); g.fill(); g.fillRect(-tw*.45,lvY,tw*.9,cy-lvY);
  _fzPen(g); g.beginPath(); g.moveTo(-tw,yb); g.lineTo(-tw,T+tw); g.arc(0,T+tw,tw,Math.PI,0); g.lineTo(tw,yb); g.arc(0,cy,br,-Math.PI/2+al,1.5*Math.PI-al); g.stroke();
  g.lineWidth=1.6; for(let i=0;i<=10;i++){ const y=yb-8-(yb-T-tw-16)*i/10; g.beginPath(); g.moveTo(tw,y); g.lineTo(tw+(i%5?6:12),y); g.stroke(); } }
function _fzBek(g,w,h,p){ const L=-w/2,R=w/2,T=-h/2,B=h/2,tw=w*.13,bh=h*.08,ty=T+h*.48;
  _fzPen(g); g.fillStyle='#fff';
  g.beginPath(); g.moveTo(L,B); g.lineTo(R,B); g.lineTo(R*.7,B-bh); g.lineTo(L*.7,B-bh); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.rect(-tw,ty,2*tw,B-bh-ty); g.fill(); g.stroke();
  g.lineWidth=2; g.beginPath(); g.rect(-tw*.55,B-bh-h*.13,tw*1.1,h*.05); g.stroke();
  if(p.al!==0 && p.al!=='0'){ const fh=ty-T-4;
    g.beginPath(); g.moveTo(-tw*1.1,ty-2); g.bezierCurveTo(-tw*2.3,ty-fh*.45,-tw*.3,ty-fh*.75,0,T); g.bezierCurveTo(tw*.3,ty-fh*.75,tw*2.3,ty-fh*.45,tw*1.1,ty-2); g.closePath(); g.fillStyle='#FDE68A'; g.fill(); g.lineWidth=2.4; g.stroke();
    g.beginPath(); g.moveTo(-tw*.6,ty-2); g.quadraticCurveTo(-tw*.5,ty-fh*.35,0,ty-fh*.5); g.quadraticCurveTo(tw*.5,ty-fh*.35,tw*.6,ty-2); g.closePath(); g.fillStyle='#BFDBFE'; g.fill(); g.lineWidth=2; g.stroke(); } }
function _fzPistonY(h,p){ return h/2-(h-34)*Math.max(.12,Math.min(.95,+p.ph||.6)); }
function _fzPiston(g,w,h,p,o){ const L=-w/2,R=w/2,T=-h/2,B=h/2,py=_fzPistonY(h,p),ph=14,n=Math.round(+p.n||0),r=7;
  const lbx=(o&&o.lb&&(o.lp||'ic')==='ic')?{x:0,y:(B+py+7)/2,w:Math.min(w-30,String(o.lb).split('\n').reduce((m,l)=>Math.max(m,l.length),0)*17+16),h:String(o.lb).split('\n').length*34+6}:null;
  if(n>0){ const rnd=_fzRng((+p.s||3)*997+n), P=_fzScatter(rnd,n,L+6,py+ph/2+4,R-6,B-6,r,2*r+5,300,lbx); P.forEach(q=>{ g.fillStyle=p.pc==='k'?'#4B5563':'#fff'; g.beginPath(); g.arc(q.x,q.y,r,0,Math.PI*2); g.fill(); g.lineWidth=2; g.strokeStyle=FZ_INK; g.stroke(); }); }
  _fzPen(g); g.beginPath(); g.moveTo(L,T); g.lineTo(L,B); g.lineTo(R,B); g.lineTo(R,T); g.stroke();
  g.fillStyle=FZ_GR; g.beginPath(); g.rect(L+3,py-ph/2,w-6,ph); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(0,py-ph/2); g.lineTo(0,T-12); g.moveTo(-18,T-12); g.lineTo(18,T-12); g.stroke(); }
/* musluklu kaplar: 1–3 küre, aralarında musluklu boru */
function _fzMuslukG(w,h,p){ const n=Math.max(1,Math.min(3,+p.n||2)), wt=p.r==='artan'?[.8,1,1.2]:(p.r==='azalan'?[1.2,1,.8]:[1,1,1]), W=n===2&&p.r!=='esit'?(p.r==='artan'?[.85,1.15]:[1.15,.85]):wt.slice(0,n), gap=.72;
  const tot=W.reduce((a,b)=>a+2*b,0)+(n-1)*gap+(n===1?gap*1.2:0); let u=w/tot; const mx=Math.max(...W); if(2*mx*u>h) u=h/(2*mx);
  let x=-(tot*u)/2; const C=[]; W.forEach(k=>{ const r=k*u; C.push({x:x+r,r}); x+=2*r+gap*u; }); return {n,C,u,gap,tub:Math.max(7,u*.13)}; }
function _fzMusluk(g,w,h,p){ const {n,C,u,gap,tub}=_fzMuslukG(w,h,p), out=[];
  _fzPen(g); C.forEach(c=>{ g.fillStyle='#fff'; g.beginPath(); g.arc(c.x,0,c.r,0,Math.PI*2); g.fill(); g.stroke(); });
  const pairs=[]; for(let i=0;i<n-1;i++) pairs.push([C[i],C[i+1]]); if(n===1) pairs.push([C[0],{x:C[0].x+C[0].r+gap*u*1.2,r:0}]);
  pairs.forEach(([a,b],i)=>{ const x1=a.x+Math.sqrt(Math.max(0,a.r*a.r-tub*tub)), x2=b.r?b.x-Math.sqrt(Math.max(0,b.r*b.r-tub*tub)):b.x;
    g.fillStyle='#fff'; g.fillRect(x1-3,-tub+1.5,x2-x1+6,2*tub-3); _fzPen(g); g.beginPath(); g.moveTo(x1,-tub); g.lineTo(x2,-tub); g.moveTo(x1,tub); g.lineTo(x2,tub); if(!b.r){ g.moveTo(x2,-tub); g.lineTo(x2,tub); } g.stroke();
    const vx=b.r?(x1+x2)/2:x1+(x2-x1)*.45, vr=tub*1.6, open=(p['m'+(i+1)]==='acik');
    g.fillStyle='#fff'; g.beginPath(); g.arc(vx,0,vr,0,Math.PI*2); g.fill(); g.stroke();
    g.lineWidth=FZ_LW+1.4; g.beginPath(); if(open){ g.moveTo(vx-vr+4,0); g.lineTo(vx+vr-4,0); } else { g.moveTo(vx,-vr+4); g.lineTo(vx,vr-4); } g.stroke(); });
  C.forEach((c,i)=>{ const s=p['l'+(i+1)]; if(s) out.push({s,x:c.x,y:0,fs:Math.max(18,Math.min(28,c.r*.36))}); });
  return out; }
/* tanecik modeli: gaz (dağınık), sıvı (dibe yakın, düzensiz), katı (düzenli) */
function _fzTan(g,w,h,p){ const L=-w/2,R=w/2,T=-h/2,B=h/2,r=+p.r||10,rnd=_fzRng((+p.s||1)*7919+13);
  if(p.kap!=='yok'){ _fzPen(g); g.beginPath(); if(p.kap==='acik'){ g.moveTo(L,T); g.lineTo(L,B); g.lineTo(R,B); g.lineTo(R,T); } else g.rect(L,T,w,h); g.stroke(); }
  const items=[]; [{n:+p.a||0,m:+p.am||1,f:'#fff'},{n:+p.b||0,m:+p.bm||1,f:'#6B7280'}].forEach(s=>{ for(let i=0;i<s.n;i++) items.push({m:s.m,f:s.f}); });
  for(let i=items.length-1;i>0;i--){ const j=Math.floor(rnd()*(i+1)); const t=items[i]; items[i]=items[j]; items[j]=t; }
  const eff=m=>m===1?r:(m===2?r*1.75:r*1.95), mR=items.length?Math.max(...items.map(it=>eff(it.m))):r, pad=7, x0=L+pad, x1=R-pad, y0=T+pad, y1=B-pad;
  let pos=[];
  if(p.hal==='kati'||p.hal==='sivi'){ const kati=p.hal==='kati', d=2*mR+(kati?2:1), cols=Math.max(1,Math.floor((x1-x0)/d)), ox=x0+((x1-x0)-cols*d)/2;
    items.forEach((it,i)=>{ const c=i%cols, rw=Math.floor(i/cols); let x=ox+d/2+c*d, y=y1-d/2-rw*d*(kati?1:.9), a=0;
      if(!kati){ x+=(rw%2?d*.22:-d*.12)+(rnd()-.5)*d*.3; y+=(rnd()-.5)*d*.22; a=rnd()*Math.PI*2; x=Math.max(x0+mR,Math.min(x1-mR,x)); y=Math.max(y0+mR,y); }
      pos.push({x,y,a}); }); }
  else pos=_fzScatter(rnd,items.length,x0,y0,x1,y1,mR,2*mR+8,400);
  items.forEach((it,i)=>{ const q=pos[i]; if(q) _fzMol(g,q.x,q.y,it.m,r,q.a||0,it.f); }); }
function _fzAtom(g,w,h,p){ const S=(String(p.e==null?'2,8,1':p.e).match(/\d+/g)||[]).map(Number).slice(0,7), Rm=Math.min(w,h)/2-6, n=S.length, rn=Math.max(16,Rm*(n>3?.16:.22));
  g.lineWidth=2; g.strokeStyle=FZ_INK;
  S.forEach((e,i)=>{ const rr=rn+(Rm-rn)*(i+1)/n; g.beginPath(); g.arc(0,0,rr,0,Math.PI*2); g.stroke();
    for(let k=0;k<e;k++){ const a=-Math.PI/2+k*2*Math.PI/e+(i%2?Math.PI/e:0); g.fillStyle=FZ_INK; g.beginPath(); g.arc(Math.cos(a)*rr,Math.sin(a)*rr,5.5,0,Math.PI*2); g.fill(); } });
  g.fillStyle=FZ_GR; g.beginPath(); g.arc(0,0,rn,0,Math.PI*2); g.fill(); _fzPen(g,2.4); g.stroke();
  return p.c?[{s:p.c,x:0,y:0,fs:Math.max(14,Math.min(26,rn*.6))}]:[]; }
function _fzElek(g,w,h,p){ const L=-w/2,R=w/2,T=-h/2,B=h/2,cT=T+h*.36,cl=L+w*.08,cr=R-w*.08,ex=w*.2,eT=T+h*.24,eB=B-h*.12,ew=14,wy=T+h*.07,out=[];
  _fzLiq(g,g2=>g2.rect(cl,cT,cr-cl,B-cT),B-(B-cT-8)*(p.lv==null?.75:p.lv));
  _fzPen(g); g.beginPath(); g.moveTo(cl,cT-6); g.lineTo(cl,B); g.lineTo(cr,B); g.lineTo(cr,cT-6); g.stroke();
  [-ex,ex].forEach(x=>{ g.fillStyle=FZ_GR; g.beginPath(); g.rect(x-ew/2,eT,ew,eB-eT); g.fill(); g.stroke(); });
  g.beginPath(); g.moveTo(-ex,eT); g.lineTo(-ex,wy); g.lineTo(-9,wy); g.moveTo(9,wy); g.lineTo(ex,wy); g.lineTo(ex,eT); g.stroke();
  g.beginPath(); g.moveTo(-9,wy-22); g.lineTo(-9,wy+22); g.stroke(); g.lineWidth=FZ_LW*2.3; g.beginPath(); g.moveTo(9,wy-12); g.lineTo(9,wy+12); g.stroke();
  out.push({s:'+',x:-26,y:wy-22,fs:24},{s:'−',x:26,y:wy-18,fs:24});
  if(p.l1) out.push({s:p.l1,x:-ex-ew/2-8,y:(eT+cT)/2,fs:24,al:'r'}); if(p.l2) out.push({s:p.l2,x:ex+ew/2+8,y:(eT+cT)/2,fs:24,al:'l'});
  return out; }
function _fzGalv(g,w,h,p){ const T=-h/2,B=h/2,bw=w*.36,bh=h*.5,bT=B-bh,cx=[-w*.27,w*.27],out=[];
  cx.forEach(x=>{ const l=x-bw/2; _fzLiq(g,g2=>g2.rect(l,bT,bw,bh),B-(bh-8)*.72); _fzPen(g); g.beginPath(); g.moveTo(l,bT-4); g.lineTo(l,B); g.lineTo(l+bw,B); g.lineTo(l+bw,bT-4); g.stroke(); });
  const kx=bw*.26, ky=B-bh*.42, kt=bT-h*.08, br=g=>{ g.moveTo(cx[0]+kx,ky); g.lineTo(cx[0]+kx,kt); g.lineTo(cx[1]-kx,kt); g.lineTo(cx[1]-kx,ky); };
  g.lineJoin='round'; g.lineCap='butt'; g.setLineDash([]); g.strokeStyle=FZ_INK; g.lineWidth=24; g.beginPath(); br(g); g.stroke(); g.strokeStyle=FZ_GL; g.lineWidth=17; g.beginPath(); br(g); g.stroke();
  const eT=bT-h*.2, eB=B-bh*.22, ew=16, e=[cx[0]-bw*.16,cx[1]+bw*.16];
  e.forEach(x=>{ g.fillStyle=FZ_GR; _fzPen(g); g.beginPath(); g.rect(x-ew/2,eT,ew,eB-eT); g.fill(); g.stroke(); });
  const my=T+h*.1, mr=Math.min(26,h*.085), m=p.m==null?'V':p.m;
  _fzPen(g); g.beginPath(); g.moveTo(e[0],eT); g.lineTo(e[0],my); g.lineTo(m?-mr:0,my); if(m) g.moveTo(mr,my); g.lineTo(e[1],my); g.lineTo(e[1],eT); g.stroke();
  if(m){ g.fillStyle='#fff'; g.beginPath(); g.arc(0,my,mr,0,Math.PI*2); g.fill(); g.stroke(); out.push({s:m,x:0,y:my+1,fs:mr*1.05,b:1}); }
  if(p.l1) out.push({s:p.l1,x:e[0]-ew/2-8,y:eT+18,fs:26,al:'r'}); if(p.l2) out.push({s:p.l2,x:e[1]+ew/2+8,y:eT+18,fs:26,al:'l'});
  if(p.s1) out.push({s:p.s1,x:cx[0],y:B+22,fs:24}); if(p.s2) out.push({s:p.s2,x:cx[1],y:B+22,fs:24});
  return out; }
/* fizik */
function _fzZemin(g,w,h){ const L=-w/2,R=w/2,T=-h/2; g.save(); g.beginPath(); g.rect(L,T,w,h); g.clip(); g.lineWidth=2; g.strokeStyle=FZ_INK; g.lineCap='butt';
  for(let x=L;x<R+h+16;x+=16){ g.beginPath(); g.moveTo(x,T); g.lineTo(x-h,T+h); g.stroke(); } g.restore(); _fzPen(g); g.beginPath(); g.moveTo(L,T); g.lineTo(R,T); g.stroke(); }
function _fzEgik(g,w,h,p){ const L=-w/2,R=w/2,T=-h/2,B=h/2,ang=Math.atan2(h,w),ar=Math.min(56,w*.2),out=[];
  if(p.zm){ g.save(); g.beginPath(); g.rect(L-24,B,w+48,16); g.clip(); g.lineWidth=2; g.strokeStyle=FZ_INK; for(let x=L-24;x<R+48;x+=16){ g.beginPath(); g.moveTo(x,B); g.lineTo(x-14,B+14); g.stroke(); } g.restore(); _fzPen(g); g.beginPath(); g.moveTo(L-24,B); g.lineTo(R+24,B); g.stroke(); }
  g.fillStyle=FZ_GL; g.beginPath(); g.moveTo(L,B); g.lineTo(R,B); g.lineTo(R,T); g.closePath(); g.fill(); _fzPen(g); g.stroke();
  g.lineWidth=2.2; g.beginPath(); g.arc(L,B,ar,-ang,0); g.stroke();
  if(p.al){ const rr=ar+22, m=-ang/2; out.push({s:p.al,x:L+Math.cos(m)*rr+6,y:B+Math.sin(m)*rr,fs:26}); }
  return out; }
function _fzBlok(g,w,h,p){ g.fillStyle=_fzFill(p.f); g.beginPath(); g.rect(-w/2,-h/2,w,h); g.fill(); _fzPen(g); g.stroke(); }
function _fzTop(g,w,h,p){ const r=Math.min(w,h)/2; g.fillStyle=_fzFill(p.f); g.beginPath(); g.arc(0,0,r,0,Math.PI*2); g.fill(); _fzPen(g); g.stroke();
  if(p.f==='gri'||p.f==='koyu'){ g.strokeStyle='rgba(255,255,255,.75)'; g.lineWidth=Math.max(2,r*.1); g.beginPath(); g.arc(0,0,r*.66,Math.PI*1.1,Math.PI*1.45); g.stroke(); } }
function _fzAraba(g,w,h,p){ const L=-w/2,R=w/2,T=-h/2,B=h/2,wr=h*.2,bb=B-wr*1.1;
  g.fillStyle=_fzFill(p.f); g.beginPath(); _fzRR(g,L,T,w,bb-T,8); g.fill(); _fzPen(g); g.stroke();
  [L+w*.24,R-w*.24].forEach(x=>{ g.fillStyle='#fff'; g.beginPath(); g.arc(x,B-wr,wr,0,Math.PI*2); g.fill(); g.stroke(); g.fillStyle=FZ_INK; g.beginPath(); g.arc(x,B-wr,3.5,0,Math.PI*2); g.fill(); }); }
function _fzMakG(w,h,p){ const as=p.as||'ust', r=Math.max(10,Math.min(w/2,(as==='yok'?h:h*.78)/2)-1), cy=as==='ust'?h/2-r-1:(as==='alt'?-h/2+r+1:0); return {as,r,cy}; }
function _fzMak(g,w,h,p){ const {as,r,cy}=_fzMakG(w,h,p); _fzPen(g); g.fillStyle=FZ_GR;
  if(as==='ust'){ g.beginPath(); g.rect(-6,-h/2,12,cy+h/2); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-w*.34,-h/2); g.lineTo(w*.34,-h/2); g.stroke(); }
  if(as==='alt'){ g.beginPath(); g.rect(-6,cy,12,h/2-cy-16); g.fill(); g.stroke(); g.beginPath(); g.arc(0,h/2-9,8,-Math.PI*.15,Math.PI*1.15); g.stroke(); }
  g.fillStyle='#fff'; g.beginPath(); g.arc(0,cy,r,0,Math.PI*2); g.fill(); g.stroke(); g.lineWidth=2; g.beginPath(); g.arc(0,cy,r*.8,0,Math.PI*2); g.stroke();
  g.fillStyle=FZ_INK; g.beginPath(); g.arc(0,cy,Math.max(4,r*.12),0,Math.PI*2); g.fill(); }
function _fzYay(g,w,h,p){ const L=-w/2,R=w/2,n=Math.max(3,Math.round(+p.n||9)),e=Math.min(24,w*.1),a=h/2-2,span=(R-e)-(L+e);
  _fzPen(g,2.6); g.beginPath(); g.moveTo(L,0); g.lineTo(L+e,0); for(let i=0;i<n*2;i++) g.lineTo(L+e+span*(i+.5)/(n*2),(i%2?a:-a)); g.lineTo(R-e,0); g.lineTo(R,0); g.stroke(); }
function _fzKald(g,w,h,p){ const L=-w/2,T=-h/2,B=h/2,bh=Math.max(10,h*.2),fx=L+w*Math.max(.05,Math.min(.95,p.f==null?.5:+p.f)),th=B-(T+bh),tw=th*.62;
  _fzPen(g); g.fillStyle=FZ_GR; g.beginPath(); g.moveTo(fx,T+bh); g.lineTo(fx-tw,B); g.lineTo(fx+tw,B); g.closePath(); g.fill(); g.stroke();
  g.fillStyle=FZ_GL; g.beginPath(); g.rect(L,T,w,bh); g.fill(); g.stroke(); }
function _fzMik(g,w,h){ const L=-w/2,T=-h/2; g.fillStyle='#fff'; g.fillRect(L,T,w/2,h); g.fillStyle='#9CA3AF'; g.fillRect(0,T,w/2,h);
  _fzPen(g); g.beginPath(); g.rect(L,T,w,h); g.moveTo(0,T); g.lineTo(0,-T); g.stroke(); const fs=Math.min(40,h*.55); return [{s:'N',x:-w/4,y:0,fs,b:1},{s:'S',x:w/4,y:0,fs,b:1}]; }
/* elektrik (yatay; uçlar kutunun kenarında) */
function _fzLeads(g,w,a){ _fzPen(g); g.beginPath(); g.moveTo(-w/2,0); g.lineTo(-a,0); g.moveTo(a,0); g.lineTo(w/2,0); g.stroke(); }
function _fzPilE(g,w,h,p){ const a=Math.min(h/2-2,30); _fzLeads(g,w,7); _fzPen(g); g.beginPath(); g.moveTo(-7,-a); g.lineTo(-7,a); g.stroke(); g.lineWidth=FZ_LW*2.3; g.beginPath(); g.moveTo(7,-a*.55); g.lineTo(7,a*.55); g.stroke();
  return (p.sg===0||p.sg==='0')?[]:[{s:'+',x:-21,y:-a+5,fs:22},{s:'−',x:21,y:-a*.55-8,fs:22}]; }
function _fzDir(g,w,h,p){ const s=w*.3,a=Math.min(h/2-2,14); if(p.k==='kutu'){ _fzLeads(g,w,s); g.fillStyle='#fff'; g.beginPath(); g.rect(-s,-a,2*s,2*a); g.fill(); g.stroke(); return; }
  _fzPen(g); g.beginPath(); g.moveTo(-w/2,0); g.lineTo(-s,0); const n=6; for(let i=0;i<n;i++) g.lineTo(-s+2*s*(i+.5)/n,(i%2?a:-a)); g.lineTo(s,0); g.lineTo(w/2,0); g.stroke(); }
function _fzAmp(g,w,h){ const r=Math.min(h/2-2,w*.3); _fzLeads(g,w,r); g.fillStyle='#fff'; g.beginPath(); g.arc(0,0,r,0,Math.PI*2); g.fill(); g.stroke(); const c=r*.7071; g.beginPath(); g.moveTo(-c,-c); g.lineTo(c,c); g.moveTo(c,-c); g.lineTo(-c,c); g.stroke(); }
function _fzAna(g,w,h,p){ const s=w*.25; _fzLeads(g,w,s+5); _fzPen(g); g.beginPath();
  if(p.k==='kapali'){ g.moveTo(-s,0); g.lineTo(s,0); } else { const a=-.42; g.moveTo(-s,0); g.lineTo(-s+2*s*Math.cos(a),2*s*Math.sin(a)); } g.stroke();
  [-s,s].forEach(x=>{ g.fillStyle='#fff'; g.beginPath(); g.arc(x,0,5,0,Math.PI*2); g.fill(); _fzPen(g,2.4); g.stroke(); }); }
function _fzOlc(g,w,h,p){ const r=Math.min(h/2-2,w*.24); _fzLeads(g,w,r); g.fillStyle='#fff'; g.beginPath(); g.arc(0,0,r,0,Math.PI*2); g.fill(); g.stroke(); return [{s:p.k||'A',x:0,y:1,fs:r*1.05,b:1}]; }
function _fzKond(g,w,h){ const a=Math.min(h/2-2,26); _fzLeads(g,w,7); g.beginPath(); g.moveTo(-7,-a); g.lineTo(-7,a); g.moveTo(7,-a); g.lineTo(7,a); g.stroke(); }
/* optik */
function _fzMer(g,w,h,p){ const T=-h/2,B=h/2,L=-w/2,R=w/2,yak=p.k!=='kalin';
  if(p.s==='sembol'){ _fzPen(g); g.beginPath(); g.moveTo(0,T+2); g.lineTo(0,B-2); g.stroke(); const a=Math.min(16,w*.45), d=yak?1:-1;
    [[T+2,1],[B-2,-1]].forEach(([y,s])=>{ g.beginPath(); g.moveTo(-a,y+s*a*d); g.lineTo(0,y); g.lineTo(a,y+s*a*d); g.stroke(); }); return; }
  g.fillStyle='#EAF2FA'; g.beginPath();
  if(yak){ g.moveTo(0,T); g.quadraticCurveTo(R*1.9,0,0,B); g.quadraticCurveTo(L*1.9,0,0,T); }
  else { g.moveTo(L,T); g.lineTo(R,T); g.quadraticCurveTo(R*.12,0,R,B); g.lineTo(L,B); g.quadraticCurveTo(L*.12,0,L,T); }
  g.closePath(); g.fill(); _fzPen(g); g.stroke(); }
function _fzAyna(g,w,h,p){ const T=-h/2,L=-w/2,R=w/2,k=p.k||'duz',P=[];
  for(let i=0;i<=24;i++){ const t=i/24, y=T+h*t, s=1-Math.pow(2*t-1,2); const x=k==='duz'?L+5:(k==='cukur'?(L+5)+(w-17)*s:(R-12)-(w-17)*s); P.push({x,y}); }
  g.save(); g.lineWidth=2; g.strokeStyle=FZ_INK; g.lineCap='butt'; for(let i=1;i<P.length;i+=2){ const q=P[i]; g.beginPath(); g.moveTo(q.x,q.y); g.lineTo(q.x+11,q.y-9); g.stroke(); } g.restore();
  _fzPen(g,3.6); g.beginPath(); P.forEach((q,i)=>i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y)); g.stroke(); }
function _fzMum(g,w,h,p){ const T=-h/2,B=h/2,cw=w*.42,fh=h*.26,cT=T+fh+6;
  g.fillStyle='#fff'; _fzPen(g); g.beginPath(); g.rect(-cw/2,cT,cw,B-cT); g.fill(); g.stroke();
  g.lineWidth=2; g.beginPath(); g.moveTo(0,cT); g.lineTo(0,cT-7); g.stroke();
  if(p.al!==0 && p.al!=='0'){ g.beginPath(); g.moveTo(0,T); g.bezierCurveTo(w*.34,T+fh*.55,w*.2,cT-6,0,cT-6); g.bezierCurveTo(-w*.2,cT-6,-w*.34,T+fh*.55,0,T); g.closePath(); g.fillStyle='#FDE68A'; g.fill(); g.lineWidth=2.2; g.stroke(); } }
/* genel */
function _fzRect(g,w,h,p){ if(+p.f){ g.fillStyle=FZ_GL; g.fillRect(-w/2,-h/2,w,h); } _fzPen(g); if(+p.dash) g.setLineDash([12,9]); g.strokeRect(-w/2,-h/2,w,h); g.setLineDash([]); }
function _fzEll(g,w,h,p){ g.beginPath(); g.ellipse(0,0,w/2,h/2,0,0,Math.PI*2); if(+p.f){ g.fillStyle=FZ_GL; g.fill(); } _fzPen(g); if(+p.dash) g.setLineDash([12,9]); g.stroke(); g.setLineDash([]); }
const FZ_LV={k:'lv',t:'Sıvı seviyesi',y:'r',a:0,b:1,s:.05,pc:1};
const FZ_FILL={k:'f',t:'Renk',y:'s',o:[['beyaz','Beyaz'],['gri','Gri'],['koyu','Koyu']]};
const FZ_OUTLINE=(l,w,h,pd)=>!(Math.abs(l.x)<w/2-pd && Math.abs(l.y)<h/2-pd);
const FEN_T={
  beher:{n:'Beher',w:170,h:200,lp:'ic',p:{lv:.55,gr:0},ps:[FZ_LV,{k:'gr',t:'Bölme çizgileri',y:'b'}],d:_fzBeher,la:(w,h,p)=>({x:0,y:+p.lv>.25?h/2-(h-16)*p.lv/2:h*.12})},
  erlen:{n:'Erlen',w:180,h:220,lp:'ic',p:{lv:.38},ps:[FZ_LV],d:_fzErlen,la:(w,h,p)=>({x:0,y:+p.lv>.2?h/2-(h-14)*p.lv/2:h*.22})},
  tup:{n:'Deney tüpü',w:58,h:230,lp:'alt',p:{lv:.4},ps:[FZ_LV],d:_fzTup},
  joje:{n:'Balon joje',w:170,h:270,lp:'ic',p:{lv:.42},ps:[FZ_LV],d:_fzJoje,la:(w,h)=>{ const G=_fzJojeG(w,h); return {x:0,y:G.cy+G.R*.25}; }},
  silindir:{n:'Dereceli silindir',w:90,h:280,lp:'alt',p:{lv:.5},ps:[FZ_LV],d:_fzSil},
  buret:{n:'Büret',w:64,h:420,lp:'sag',p:{lv:.8},ps:[FZ_LV],d:_fzBuret},
  huni:{n:'Huni',w:150,h:190,lp:'alt',p:{k:'yok'},ps:[{k:'k',t:'Süzgeç kâğıdı',y:'s',o:[['yok','Yok'],['suz','Var']]}],d:_fzHuni},
  balon:{n:'Balon',w:140,h:210,lp:'ic',p:{f:0},ps:[{k:'f',t:'Gri dolgu',y:'b'}],d:_fzBalon,la:(w,h)=>({x:0,y:-h/2+h*.36})},
  termo:{n:'Termometre',w:36,h:270,lp:'sag',p:{lv:.5},ps:[FZ_LV],d:_fzTerm},
  bek:{n:'Isıtıcı',w:96,h:210,lp:'alt',p:{al:1},ps:[{k:'al',t:'Alev',y:'b'}],d:_fzBek},
  piston:{n:'Pistonlu kap',w:210,h:250,lp:'ic',p:{ph:.6,n:12,pc:'a',s:3},ps:[{k:'ph',t:'Piston yüksekliği',y:'r',a:.15,b:.95,s:.05,pc:1},{k:'n',t:'Tanecik sayısı',y:'r',a:0,b:40,s:1},{k:'pc',t:'Tanecik rengi',y:'s',o:[['a','Açık'],['k','Koyu']]},{k:'s',t:'Tanecikleri karıştır',y:'x'}],d:_fzPiston,la:(w,h,p)=>({x:0,y:(h/2+_fzPistonY(h,p)+7)/2})},
  musluk:{n:'Musluklu kaplar',w:420,h:180,lp:'alt',p:{n:2,r:'esit',m1:'kapali',m2:'kapali',l1:'',l2:'',l3:''},ps:[{k:'n',t:'Kap sayısı',y:'s',o:[[1,'1'],[2,'2'],[3,'3']],re:1},{k:'r',t:'Büyüklük',y:'s',o:[['esit','Eşit'],['artan','Soldan sağa artan'],['azalan','Azalan']]},{k:'m1',t:'1. musluk',y:'s',o:[['kapali','Kapalı'],['acik','Açık']]},{k:'m2',t:'2. musluk',y:'s',o:[['kapali','Kapalı'],['acik','Açık']],on:p=>+p.n===3},{k:'l1',t:'1. kaptaki yazı (ör. He(g) ↵ 2 atm)',y:'t',ml:1},{k:'l2',t:'2. kaptaki yazı',y:'t',ml:1,on:p=>+p.n>=2},{k:'l3',t:'3. kaptaki yazı',y:'t',ml:1,on:p=>+p.n===3}],d:_fzMusluk,an:(w,h,p)=>_fzMuslukG(w,h,p).C.map(c=>[c.x,-c.r])},
  tanecik:{n:'Tanecik modeli',w:230,h:190,lp:'alt',p:{hal:'gaz',a:8,am:1,b:0,bm:1,kap:'kapali',s:1},ps:[{k:'hal',t:'Hâl',y:'s',o:[['gaz','Gaz'],['sivi','Sıvı'],['kati','Katı']]},{k:'a',t:'1. tür (açık) tanecik',y:'r',a:0,b:40,s:1},{k:'am',t:'1. türde atom sayısı',y:'s',o:[[1,'Tek'],[2,'İki'],[3,'Üç']]},{k:'b',t:'2. tür (koyu) tanecik',y:'r',a:0,b:40,s:1},{k:'bm',t:'2. türde atom sayısı',y:'s',o:[[1,'Tek'],[2,'İki'],[3,'Üç']]},{k:'kap',t:'Kap',y:'s',o:[['kapali','Kapalı'],['acik','Ağzı açık'],['yok','Yok']]},{k:'s',t:'Tanecikleri karıştır',y:'x'}],d:_fzTan},
  atom:{n:'Atom modeli',w:230,h:230,ar:1,lp:'alt',p:{e:'2,8,1',c:'11p'},ps:[{k:'e',t:'Katmanlardaki elektronlar (ör. 2,8,1)',y:'t'},{k:'c',t:'Çekirdek yazısı (ör. 11p, 12n)',y:'t'}],d:_fzAtom},
  elektroliz:{n:'Elektroliz',w:320,h:300,lp:'alt',p:{lv:.75,l1:'',l2:''},ps:[FZ_LV,{k:'l1',t:'Sol (+) elektrot yazısı',y:'t'},{k:'l2',t:'Sağ (−) elektrot yazısı',y:'t'}],d:_fzElek},
  galvanik:{n:'Pil düzeneği',w:480,h:320,lp:'alt',p:{l1:'Zn',l2:'Cu',s1:'',s2:'',m:'V'},ps:[{k:'l1',t:'Sol elektrot',y:'t'},{k:'l2',t:'Sağ elektrot',y:'t'},{k:'s1',t:'Sol çözelti (ör. Zn^2+(suda))',y:'t'},{k:'s2',t:'Sağ çözelti',y:'t'},{k:'m',t:'Ölçer',y:'s',o:[['V','V'],['A','A'],['','Yok']]}],d:_fzGalv},
  zemin:{n:'Zemin',w:420,h:22,lp:'alt',p:{},ps:[],d:_fzZemin},
  egik:{n:'Eğik düzlem',w:440,h:220,lp:'alt',p:{al:'α',zm:0},ps:[{k:'a',t:'Eğim açısı',y:'r',a:10,b:60,s:1,u:'°',get:o=>Math.round(Math.atan2(o.h,o.w)*180/Math.PI),set:(o,v)=>{ const B=_fzL2W(o,-o.w/2,o.h/2); o.h=Math.max(20,Math.round(o.w*Math.tan(v*Math.PI/180))); const B2=_fzL2W(o,-o.w/2,o.h/2); o.x+=B.x-B2.x; o.y+=B.y-B2.y; }},{k:'al',t:'Açı yazısı',y:'t'},{k:'zm',t:'Zemin taraması',y:'b'}],d:_fzEgik,
    hit:(l,w,h,pd)=>Math.abs(l.x)<=w/2+pd && l.y<=h/2+pd && l.y>=-(h/w)*l.x-pd*1.5},
  blok:{n:'Blok',w:110,h:80,lp:'ic',sn:1,p:{f:'beyaz'},ps:[FZ_FILL],d:_fzBlok},
  top:{n:'Top',w:80,h:80,ar:1,lp:'ic',sn:1,p:{f:'beyaz'},ps:[FZ_FILL],d:_fzTop},
  araba:{n:'Araba',w:200,h:110,lp:'ic',sn:1,p:{f:'beyaz'},ps:[FZ_FILL],d:_fzAraba,la:(w,h)=>({x:0,y:-h/2+(h-h*.22)/2-h*.1})},
  makara:{n:'Makara',w:100,h:130,lp:'sag',p:{as:'ust'},ps:[{k:'as',t:'Askı',y:'s',o:[['ust','Üstte'],['alt','Altta (kanca)'],['yok','Yok']]}],d:_fzMak,an:(w,h,p)=>{ const m=_fzMakG(w,h,p); return [[-m.r,m.cy],[m.r,m.cy],[0,m.cy-m.r],[0,m.cy+m.r],[0,m.cy]]; }},
  yay:{n:'Yay',w:220,h:44,lp:'ust',p:{n:9},ps:[{k:'n',t:'Sarım sayısı',y:'r',a:3,b:20,s:1}],d:_fzYay},
  kaldirac:{n:'Kaldıraç',w:420,h:80,lp:'alt',p:{f:.5},ps:[{k:'f',t:'Destek yeri',y:'r',a:.05,b:.95,s:.05,pc:1}],d:_fzKald},
  miknatis:{n:'Mıknatıs',w:220,h:60,lp:'alt',p:{},ps:[],d:_fzMik},
  pil:{n:'Pil',w:90,h:64,lp:'ust',lpo:1,p:{sg:1},ps:[{k:'sg',t:'+ ve − işareti',y:'b'}],d:_fzPilE},
  direnc:{n:'Direnç',w:150,h:40,lp:'ust',lpo:1,p:{k:'zz'},ps:[{k:'k',t:'Çizim',y:'s',o:[['zz','Zikzak'],['kutu','Kutu']]}],d:_fzDir},
  ampul:{n:'Ampul',w:120,h:60,lp:'ust',lpo:1,p:{},ps:[],d:_fzAmp},
  anahtar:{n:'Anahtar',w:150,h:60,lp:'alt',lpo:1,p:{k:'acik'},ps:[{k:'k',t:'Durum',y:'s',o:[['acik','Açık'],['kapali','Kapalı']]}],d:_fzAna},
  olcer:{n:'Ölçer',w:120,h:60,lp:'ust',lpo:1,p:{k:'A'},ps:[{k:'k',t:'Harf',y:'s',o:[['A','A'],['V','V'],['G','G']]}],d:_fzOlc},
  kond:{n:'Sığaç',w:100,h:60,lp:'ust',lpo:1,p:{},ps:[],d:_fzKond},
  mercek:{n:'Mercek',w:50,h:250,lp:'alt',p:{k:'ince',s:'sekil'},ps:[{k:'k',t:'Tür',y:'s',o:[['ince','İnce kenarlı'],['kalin','Kalın kenarlı']]},{k:'s',t:'Çizim',y:'s',o:[['sekil','Şekil'],['sembol','Sembol']]}],d:_fzMer},
  ayna:{n:'Ayna',w:34,h:250,lp:'alt',p:{k:'duz'},ps:[{k:'k',t:'Tür',y:'s',o:[['duz','Düz'],['cukur','Çukur'],['tumsek','Tümsek']]}],d:_fzAyna},
  mum:{n:'Mum',w:50,h:150,lp:'alt',sn:1,p:{al:1},ps:[{k:'al',t:'Alev',y:'b'}],d:_fzMum},
  txt:{n:'Yazı',w:120,h:40,lp:'ic',p:{fs:30},ps:[{k:'fs',t:'Yazı boyu',y:'r',a:16,b:64,s:1}],d:(g,w,h,p,o)=>[{s:o.lb||'',x:0,y:0,fs:+p.fs||30,h:1}]},
  rect:{n:'Dikdörtgen',w:200,h:120,lp:'ic',p:{dash:0,f:0},ps:[{k:'dash',t:'Kesikli',y:'b'},{k:'f',t:'Gri dolgu',y:'b'}],d:_fzRect,hit:(l,w,h,pd,p)=>+p.f||FZ_OUTLINE(l,w,h,pd*2)},
  ell:{n:'Daire',w:140,h:140,lp:'ic',p:{dash:0,f:0},ps:[{k:'dash',t:'Kesikli',y:'b'},{k:'f',t:'Gri dolgu',y:'b'}],d:_fzEll,hit:(l,w,h,pd,p)=>{ const e=Math.hypot(l.x/(w/2),l.y/(h/2)); return +p.f?e<=1.08:Math.abs(e-1)<=Math.max(.12,pd*2/Math.min(w,h)); }}
};
const FZ_LINES={kuvvet:{n:'Kuvvet',pts:[[-70,0],[70,0]],p:{ar:'son'},lb:'F'},ip:{n:'İp',pts:[[0,-110],[0,110]],p:{}},kablo:{n:'Kablo',pts:[[-70,-40],[-70,40],[70,40]],p:{},tool:'cizgi'},
  cisim:{n:'Cisim',pts:[[0,60],[0,-60]],p:{ar:'son',lw:'k'}},isin:{n:'Işın',pts:[[-160,0],[160,0]],p:{ar:'orta'}},ok:{n:'Ok',pts:[[-90,0],[90,0]],p:{ar:'son'}},cizgi:{n:'Çizgi',pts:[[-100,0],[100,0]],p:{}},kesikli:{n:'Kesikli',pts:[[-100,0],[100,0]],p:{dash:1}}};
const FEN_PAL=[
  ['kim','🧪 Kimya',[['beher'],['erlen'],['tup'],['joje'],['silindir'],['buret'],['huni'],['balon'],['termo'],['bek'],['piston'],['musluk'],['musluk',{n:'Musluklu kap',p:{n:1},w:300}],['tanecik'],['tanecik',{n:'Katı',p:{hal:'kati',a:24}}],['atom'],['elektroliz'],['galvanik']]],
  ['mek','🧲 Kuvvet',[['zemin'],['zemin',{n:'Duvar',r:90,w:300}],['zemin',{n:'Tavan',r:180}],['egik'],['blok',{lb:'m'}],['top'],['araba'],['makara'],['yay'],['kaldirac'],['@kuvvet'],['@ip'],['miknatis']]],
  ['elk','💡 Elektrik',[['pil'],['direnc',{lb:'R'}],['ampul'],['anahtar'],['olcer',{n:'Ampermetre',p:{k:'A'}}],['olcer',{n:'Voltmetre',p:{k:'V'}}],['kond'],['@kablo']]],
  ['opt','🔦 Optik',[['mercek'],['mercek',{n:'Kalın kenarlı',p:{k:'kalin'}}],['ayna'],['ayna',{n:'Çukur ayna',p:{k:'cukur'}}],['ayna',{n:'Tümsek ayna',p:{k:'tumsek'}}],['mum'],['@cisim'],['@isin']]],
  ['gen','✏️ Genel',[['txt'],['rect'],['ell'],['@ok'],['@cizgi'],['@kesikli']]]
];
const FZ_LPS=[{k:'ar',t:'Ok ucu',y:'s',o:[['yok','Yok'],['son','Sonda'],['iki','İki uçta'],['orta','Ortada']]},{k:'dash',t:'Kesikli',y:'b'},{k:'lw',t:'Kalınlık',y:'s',o:[['i','İnce'],['n','Normal'],['k','Kalın']]}];
const FZ_IPS=[{k:'lw',t:'Kalınlık',y:'s',o:[['i','İnce'],['n','Normal'],['k','Kalın']]}];
const FZ_ASK={multi:1,quick:['(g)','(s)','(k)','(suda)','^','→','°C','α','θ','Δ','I','II','III','m','F'],note:'H2O → H₂O · Cu^2+ → Cu²⁺ · cm3 → cm³ · yeni satır için alt satıra geç'};
/* ── dönüşümler ── */
function _fzL2W(o,x,y){ if(o.fx) x=-x; const a=(o.r||0)*Math.PI/180, c=Math.cos(a), s=Math.sin(a); return {x:o.x+x*c-y*s, y:o.y+x*s+y*c}; }
function _fzW2L(o,x,y){ const a=-(o.r||0)*Math.PI/180, c=Math.cos(a), s=Math.sin(a), dx=x-o.x, dy=y-o.y; let lx=dx*c-dy*s; const ly=dx*s+dy*c; if(o.fx) lx=-lx; return {x:lx,y:ly}; }
function _fzAABB(o,pad){ pad=pad||0; const w=o.w/2+pad, h=o.h/2+pad, P=[[-w,-h],[w,-h],[w,h],[-w,h]].map(([x,y])=>_fzL2W(o,x,y)); return {x:Math.min(...P.map(q=>q.x)),y:Math.min(...P.map(q=>q.y)),x2:Math.max(...P.map(q=>q.x)),y2:Math.max(...P.map(q=>q.y))}; }
function _fzPtsBox(P){ return {x:Math.min(...P.map(q=>q.x)),y:Math.min(...P.map(q=>q.y)),x2:Math.max(...P.map(q=>q.x)),y2:Math.max(...P.map(q=>q.y))}; }
/* ── çizgi, ok, serbest çizim ── */
const _fzLw=o=>o.p&&o.p.lw==='i'?2:(o.p&&o.p.lw==='k'?4.6:FZ_LW);
function _fzHead(g,a,b,lw){ const L=Math.hypot(b.x-a.x,b.y-a.y)||1, ux=(b.x-a.x)/L, uy=(b.y-a.y)/L, s=13+lw*2.6, wd=s*.48;
  g.fillStyle=FZ_INK; g.beginPath(); g.moveTo(b.x,b.y); g.lineTo(b.x-ux*s-uy*wd,b.y-uy*s+ux*wd); g.lineTo(b.x-ux*s*.74,b.y-uy*s*.74); g.lineTo(b.x-ux*s+uy*wd,b.y-uy*s-ux*wd); g.closePath(); g.fill(); return s; }
function _fzLine(g,o){ const P=o.pts.map(q=>({x:q.x,y:q.y})); if(P.length<2) return; const lw=_fzLw(o), ar=o.p.ar||'yok', s=13+lw*2.6;
  const trim=(i,j)=>{ const a=P[j], b=P[i], L=Math.hypot(b.x-a.x,b.y-a.y)||1, k=Math.min(L*.5,s*.6); return {x:b.x-(b.x-a.x)/L*k,y:b.y-(b.y-a.y)/L*k}; };
  const D=P.map(q=>({x:q.x,y:q.y})); if(ar==='son'||ar==='iki') D[D.length-1]=trim(P.length-1,P.length-2); if(ar==='iki') D[0]=trim(0,1);
  _fzPen(g,lw); if(+o.p.dash) g.setLineDash([12,9]); g.beginPath(); D.forEach((q,i)=>i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y)); if(+o.p.cl) g.closePath(); g.stroke(); g.setLineDash([]);
  if(ar==='son'||ar==='iki') _fzHead(g,P[P.length-2],P[P.length-1],lw); if(ar==='iki') _fzHead(g,P[1],P[0],lw);
  if(ar==='orta') for(let i=0;i<P.length-1;i++){ const a=P[i], b=P[i+1], L=Math.hypot(b.x-a.x,b.y-a.y); if(L<50) continue; const ux=(b.x-a.x)/L, uy=(b.y-a.y)/L, mx=(a.x+b.x)/2, my=(a.y+b.y)/2; _fzHead(g,{x:mx-ux*20,y:my-uy*20},{x:mx+ux*(s/2),y:my+uy*(s/2)},lw); } }
function _fzLineLb(o,fs){ const P=o.pts, ar=(o.p&&o.p.ar)||'yok'; let a,b,t;
  if(ar==='son'){ a=P[P.length-2]; b=P[P.length-1]; t=1; } else { const i=Math.max(0,Math.floor((P.length-1)/2)); a=P[i]; b=P[Math.min(P.length-1,i+1)]; t=.5; }
  const L=Math.hypot(b.x-a.x,b.y-a.y)||1, ux=(b.x-a.x)/L, uy=(b.y-a.y)/L; let nx=-uy, ny=ux; if(ny>0||(Math.abs(ny)<1e-3&&nx<0)){ nx=-nx; ny=-ny; }
  const px=a.x+(b.x-a.x)*t, py=a.y+(b.y-a.y)*t, off=fs*.9; return t===1?{x:px+nx*off-ux*fs*.6,y:py+ny*off-uy*fs*.6}:{x:px+nx*off,y:py+ny*off}; }
function _fzInk(g,o){ const P=o.pts; if(!P||P.length<2) return; _fzPen(g,_fzLw(o)); g.beginPath(); g.moveTo(P[0].x,P[0].y);
  for(let i=1;i<P.length-1;i++) g.quadraticCurveTo(P[i].x,P[i].y,(P[i].x+P[i+1].x)/2,(P[i].y+P[i+1].y)/2); g.lineTo(P[P.length-1].x,P[P.length-1].y); g.stroke(); }
/* ── çizim ── */
let _FZ_SP=null;
function _fzLbPos(o){ const T=FEN_T[o.t]||{}, fs=28; let lp=o.lp||T.lp||'alt';
  if(!o.lp && T.lpo && _FZ_SP && (_FZ_SP.objs||[]).length>2){ let cx=0, cy=0, n=0; _FZ_SP.objs.forEach(q=>{ if(q.pts) q.pts.forEach(z=>{ cx+=z.x; cy+=z.y; n++; }); else { cx+=q.x; cy+=q.y; n++; } }); cx/=n; cy/=n;
    const a=((o.r||0)%180+180)%180, vert=a>45&&a<135; if(vert) lp=o.x>=cx?'sag':'sol'; else lp=o.y>cy+10?'alt':'ust'; }
  if(lp==='ic'){ const a=T.la?T.la(o.w,o.h,o.p||{}):{x:0,y:0}; const w=_fzL2W(o,a.x,a.y); return {x:w.x,y:w.y,al:'c'}; }
  const b=_fzAABB(o,6), n=String(o.lb).split('\n').length, lh=fs*1.18*n/2;
  if(lp==='ust') return {x:(b.x+b.x2)/2,y:b.y-6-lh,al:'c',h:1};
  if(lp==='sag') return {x:b.x2+6,y:(b.y+b.y2)/2,al:'l',h:1};
  if(lp==='sol') return {x:b.x-6,y:(b.y+b.y2)/2,al:'r',h:1};
  return {x:(b.x+b.x2)/2,y:b.y2+6+lh,al:'c',h:1}; }
function _fzObj(g,o,texts){
  if(o.t==='line'){ _fzLine(g,o); if(o.lb){ const q=_fzLineLb(o,28); texts.push({s:o.lb,x:q.x,y:q.y,fs:28,h:1}); } return; }
  if(o.t==='ink'){ _fzInk(g,o); return; }
  const T=FEN_T[o.t]; if(!T) return;
  g.save(); g.translate(o.x,o.y); if(o.r) g.rotate(o.r*Math.PI/180); if(o.fx) g.scale(-1,1);
  let tx=null; try{ tx=T.d(g,o.w,o.h,o.p||{},o); }catch(e){ console.warn('fen',o.t,e); }
  g.restore();
  (tx||[]).forEach(t=>{ const w=_fzL2W(o,t.x,t.y); let al=t.al||'c'; if(o.fx && al!=='c') al=al==='l'?'r':'l'; texts.push(Object.assign({},t,{x:w.x,y:w.y,al})); });
  if(o.lb && o.t!=='txt'){ const q=_fzLbPos(o); texts.push({s:o.lb,x:q.x,y:q.y,fs:28,al:q.al,h:1}); }
}
function fenDraw(sp,c,o){
  o=o||{}; const GH=_fzGH(sp), S=o.scale||1, W=Math.round(FZ_W*S), H=Math.round(GH*S); if(c.width!==W) c.width=W; if(c.height!==H) c.height=H;
  const g=c.getContext('2d'); g.setTransform(1,0,0,1,0,0); g.fillStyle='#fff'; g.fillRect(0,0,W,H); g.setTransform(S,0,0,S,0,0);
  if(o.grid){ g.strokeStyle='#EEF2EC'; g.lineWidth=1; for(let x=0;x<=FZ_W;x+=50){ g.beginPath(); g.moveTo(x,0); g.lineTo(x,GH); g.stroke(); } for(let y=0;y<=GH;y+=50){ g.beginPath(); g.moveTo(0,y); g.lineTo(FZ_W,y); g.stroke(); } }
  const texts=[]; _FZ_SP=sp; (sp.objs||[]).forEach(ob=>_fzObj(g,ob,texts)); _FZ_SP=null;
  texts.forEach(t=>_fzTxt(g,t.s,t.x,t.y,t.fs||28,t.al||'c',t.h,t.b));
  if(o.sel) _fzSelDraw(g,sp,o.sel,o.k||1);
  if(o.stroke && o.stroke.length>1){ g.strokeStyle='rgba(30,122,60,.75)'; g.lineWidth=4; g.lineCap='round'; g.lineJoin='round'; g.beginPath(); g.moveTo(o.stroke[0].x,o.stroke[0].y); o.stroke.slice(1).forEach(p=>g.lineTo(p.x,p.y)); g.stroke(); }
  g.setTransform(1,0,0,1,0,0); c._texts=texts; return c;
}
function _fzKnob(g,x,y,k,ic){ g.fillStyle='#fff'; g.strokeStyle='#EA580C'; g.lineWidth=2.4*k; g.beginPath(); g.arc(x,y,9*k,0,Math.PI*2); g.fill(); g.stroke();
  if(ic){ g.lineWidth=2*k; g.beginPath(); g.arc(x,y,4.5*k,-.4,Math.PI*1.4); g.stroke(); } else { g.fillStyle='#EA580C'; g.beginPath(); g.arc(x,y,3.5*k,0,Math.PI*2); g.fill(); } }
function _fzHandles(o,k){ const pd=8*k, w=o.w/2+pd, h=o.h/2+pd; return {box:[[-w,-h],[w,-h],[w,h],[-w,h]].map(([x,y])=>_fzL2W(o,x,y)),res:_fzL2W(o,w,h),rot:_fzL2W(o,0,-h-30*k),top:_fzL2W(o,0,-h)}; }
function _fzSelDraw(g,sp,id,k){ const o=(sp.objs||[]).find(x=>x.id===id); if(!o) return; g.save(); g.strokeStyle='#EA580C'; g.lineWidth=1.8*k; g.setLineDash([7*k,5*k]);
  if(o.t==='line'||o.t==='ink'){ const b=_fzPtsBox(o.pts); g.strokeRect(b.x-9*k,b.y-9*k,b.x2-b.x+18*k,b.y2-b.y+18*k); g.setLineDash([]); if(o.t==='line') o.pts.forEach(q=>_fzKnob(g,q.x,q.y,k)); g.restore(); return; }
  const H=_fzHandles(o,k); g.beginPath(); H.box.forEach((q,i)=>i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y)); g.closePath(); g.stroke(); g.setLineDash([]);
  g.beginPath(); g.moveTo(H.top.x,H.top.y); g.lineTo(H.rot.x,H.rot.y); g.stroke(); _fzKnob(g,H.rot.x,H.rot.y,k,1); _fzKnob(g,H.res.x,H.res.y,k); g.restore(); }
/* dışa aktarma: içerik kutusu kırpılır */
function fenBox(sp,texts){ const xs=[], ys=[], add=(x,y)=>{ xs.push(x); ys.push(y); };
  (sp.objs||[]).forEach(o=>{ if(o.t==='line'||o.t==='ink'){ const b=_fzPtsBox(o.pts); add(b.x-12,b.y-12); add(b.x2+12,b.y2+12); } else { const b=_fzAABB(o,15); add(b.x,b.y); add(b.x2,b.y2); } });
  const g=document.createElement('canvas').getContext('2d');
  (texts||[]).forEach(t=>{ if(!t.s) return; const s=_fzTxtSize(g,t.s,t.fs||28,t.b), x=t.al==='l'?t.x:(t.al==='r'?t.x-s.w:t.x-s.w/2); add(x-5,t.y-s.h/2-5); add(x+s.w+5,t.y+s.h/2+5); });
  if(!xs.length) return null; const pad=12;
  return {x:Math.max(0,Math.min(...xs)-pad),y:Math.max(0,Math.min(...ys)-pad),x2:Math.min(FZ_W,Math.max(...xs)+pad),y2:Math.min(_fzGH(sp),Math.max(...ys)+pad)}; }
function fenExport(sp){ const S=2.2, full=fenDraw(JSON.parse(JSON.stringify(sp)),document.createElement('canvas'),{scale:S}), b=fenBox(sp,full._texts); if(!b||b.x2-b.x<4||b.y2-b.y<4) return null;
  const c=document.createElement('canvas'); c.width=Math.max(2,Math.round((b.x2-b.x)*S)); c.height=Math.max(2,Math.round((b.y2-b.y)*S));
  const g=c.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,c.width,c.height); g.drawImage(full,Math.round(b.x*S),Math.round(b.y*S),c.width,c.height,0,0,c.width,c.height);
  return {url:c.toDataURL('image/png'),mm:Math.round(Math.max(30,Math.min(88,(b.x2-b.x)*.1)))}; }
/* ── düzenleme yardımcıları ── */
function _fzMake(it,c){ const ty=it[0], o=it[1]||{};
  if(ty[0]==='@'){ const L=FZ_LINES[ty.slice(1)]; if(!L) return null; return {t:'line',pts:L.pts.map(([x,y])=>({x:c.x+x,y:c.y+y})),p:Object.assign({ar:'yok',dash:0,lw:'n'},L.p),lb:o.lb||L.lb||''}; }
  const T=FEN_T[ty]; if(!T) return null; const ob={t:ty,x:c.x,y:c.y,w:o.w||T.w,h:o.h||T.h,r:o.r||0,p:Object.assign({},T.p,o.p||{})}; if(o.lb) ob.lb=o.lb; return ob; }
function _fzItName(it){ const o=it[1]||{}; if(o.n) return o.n; if(it[0][0]==='@') return (FZ_LINES[it[0].slice(1)]||{}).n||''; return (FEN_T[it[0]]||{}).n||''; }
function _fzTxtFit(o){ const g=document.createElement('canvas').getContext('2d'), s=_fzTxtSize(g,o.lb||' ',+o.p.fs||30); o.w=Math.max(30,Math.round(s.w+12)); o.h=Math.max(24,Math.round(s.h+6)); }
function _fzAnchors(o){ if(o.t==='line') return [o.pts[0],o.pts[o.pts.length-1]]; if(o.t==='ink') return []; const T=FEN_T[o.t]||{};
  return [[0,0],[0,-o.h/2],[0,o.h/2],[-o.w/2,0],[o.w/2,0]].concat(T.an?T.an(o.w,o.h,o.p||{}):[]).map(([x,y])=>_fzL2W(o,x,y)); }
function _fzSnapAnchor(sp,p,k,skip){ let best=null, bd=18*k; (sp.objs||[]).forEach(o=>{ if(o===skip) return; _fzAnchors(o).forEach(q=>{ const d=Math.hypot(p.x-q.x,p.y-q.y); if(d<bd){ bd=d; best=q; } }); }); return best?{x:best.x,y:best.y}:null; }
/* blok, top, araba, mum: eğik düzleme, zemine ya da bloğun üstüne bırakılınca yüzeye oturur */
function _fzSurfSnap(sp,o){ const T=FEN_T[o.t]; if(!T||!T.sn) return false; let best=null, bd=42;
  (sp.objs||[]).forEach(s=>{ if(s===o) return; let A,B,I;
    if(s.t==='egik'){ A=_fzL2W(s,-s.w/2,s.h/2); B=_fzL2W(s,s.w/2,-s.h/2); I=_fzL2W(s,s.w/4,s.h/4); }
    else if(s.t==='zemin'||s.t==='blok'){ A=_fzL2W(s,-s.w/2,-s.h/2); B=_fzL2W(s,s.w/2,-s.h/2); I=_fzL2W(s,0,0); }
    else return;
    const dx=B.x-A.x, dy=B.y-A.y, L=Math.hypot(dx,dy)||1; let nx=dy/L, ny=-dx/L; if(((I.x-A.x)*nx+(I.y-A.y)*ny)>0){ nx=-nx; ny=-ny; }
    const t=((o.x-A.x)*dx+(o.y-A.y)*dy)/(L*L); if(t<-.02||t>1.02) return;
    const dist=Math.abs((o.x-A.x)*nx+(o.y-A.y)*ny-o.h/2); if(dist<bd){ bd=dist; best={A,dx,dy,nx,ny,t:Math.max(0,Math.min(1,t))}; } });
  if(!best) return false;
  const fx=best.A.x+best.dx*best.t, fy=best.A.y+best.dy*best.t; o.x=fx+best.nx*o.h/2; o.y=fy+best.ny*o.h/2;
  let r=Math.atan2(best.ny,best.nx)*180/Math.PI+90; r=((r%360)+360)%360; if(r>180) r-=360; o.r=Math.round(r*10)/10; return true; }
function _fzHitObj(sp,p,k){ const objs=sp.objs||[];
  for(let i=objs.length-1;i>=0;i--){ const o=objs[i];
    if(o.t==='line'){ const n=o.pts.length; for(let j=0;j<n-1;j++) if(_geoDistSeg(p,o.pts[j],o.pts[j+1]).d<14*k) return o; if(+o.p.cl && n>2 && _geoDistSeg(p,o.pts[n-1],o.pts[0]).d<14*k) return o; continue; }
    if(o.t==='ink'){ for(let j=0;j<o.pts.length-1;j++) if(_geoDistSeg(p,o.pts[j],o.pts[j+1]).d<12*k) return o; continue; }
    const T=FEN_T[o.t]||{}, l=_fzW2L(o,p.x,p.y), pd=Math.max(6,8*k);
    if(Math.abs(l.x)<=o.w/2+pd && Math.abs(l.y)<=o.h/2+pd && (!T.hit || T.hit(l,o.w,o.h,pd,o.p||{}))) return o; }
  return null; }
function _fzHitKnob(o,p,k){ const R=22*k;
  if(o.t==='line'){ for(let i=0;i<o.pts.length;i++) if(Math.hypot(p.x-o.pts[i].x,p.y-o.pts[i].y)<R) return {m:'vtx',i}; return null; }
  if(o.t==='ink') return null;
  const H=_fzHandles(o,k); if(Math.hypot(p.x-H.rot.x,p.y-H.rot.y)<R) return {m:'rot'}; if(Math.hypot(p.x-H.res.x,p.y-H.res.y)<R) return {m:'res'}; return null; }
function _fzResize(o,o0,p,gr){ const T=FEN_T[o.t]||{}, A={x:-o0.w/2,y:-o0.h/2}, lp=_fzW2L(o0,p.x,p.y), gx=gr?gr.x:0, gy=gr?gr.y:0; let w=Math.max(16,lp.x-gx-A.x), h=Math.max(12,lp.y-gy-A.y);
  if(T.ar){ const s=Math.max(w/o0.w,h/o0.h); w=o0.w*s; h=o0.h*s; }
  const c=_fzL2W(o0,A.x+w/2,A.y+h/2); o.w=Math.round(w); o.h=Math.round(h); o.x=c.x; o.y=c.y;
  if(o.t==='txt'){ o.p.fs=Math.max(14,Math.min(90,Math.round((+o0.p.fs||30)*h/o0.h))); _fzTxtFit(o); } }
/* ── pencere ── */
const FZ_TOOLS=[['sec','✋','Seç'],['cizgi','／','Çizgi'],['ok','➝','Ok'],['kalem','✏️','Kalem'],['yazi','Aa','Yazı']];
const FZ_HINT={sec:'Aşağıdan bir şekle dokun, sahneye eklenir. Sürükle; köşedeki tutamakla büyüt, üstteki ⟳ ile döndür. İki kez dokunursan yazı eklenir.',
  cizgi:'Çizgi çiz: düzleşir, uçları şekillere yapışır (ip, tel). Kapalı çizersen çokgen ya da daire olur.',ok:'Ok çiz: kuvvet, hız, ışın. Uçları şekillere yapışır.',
  kalem:'Serbest çizim: çizdiğin gibi kalır.',yazi:'Yazı eklemek için dokun. H2O → H₂O, Cu^2+ → Cu²⁺ olur.'};
function _fzPush(){ if(!FEN) return; FEN.undo.push(JSON.stringify(FEN.spec)); if(FEN.undo.length>80) FEN.undo.shift(); FEN.redo=[]; }
function _fzCur(){ return FEN&&FEN.sel?(FEN.spec.objs||[]).find(x=>x.id===FEN.sel):null; }
function _fzDone(){ _fzRedraw(); _fzUI(); }
function _fzAdd(it){ const sp=FEN.spec, L=it[0][0]==='@'?FZ_LINES[it[0].slice(1)]:null;
  if(L && L.tool){ FEN.tool=L.tool; FEN.sel=null; _fzUI(); toast('Kabloyu kalemle ya da parmakla çiz; uçları elemanlara yapışır'); return; }
  const k=(sp.objs||[]).length%6, c={x:FZ_W/2+k*18-36,y:_fzGH(sp)/2+k*14-30};
  if(it[0]==='txt'){ _geoAsk('Yazı','', 'ör. 25 °C, H2O(s), I',v=>{ if(!v.trim()) return; _fzPush(); const o=_fzMake(it,c); o.id=_fzId(sp); o.lb=v.trim(); _fzTxtFit(o); sp.objs.push(o); FEN.sel=o.id; FEN.tool='sec'; _fzDone(); },FZ_ASK); return; }
  const o=_fzMake(it,c); if(!o) return; _fzPush(); o.id=_fzId(sp); sp.objs.push(o); FEN.sel=o.id; FEN.tool='sec'; _fzDone(); }
function _fzStrokeEnd(P){ const sp=FEN.spec, tool=FEN.tool, k=FEN.k; if(P.length<2) return _fzDone();
  let len=0; for(let i=1;i<P.length;i++) len+=Math.hypot(P[i].x-P[i-1].x,P[i].y-P[i-1].y);
  if(len<10*k){ const hit=_fzHitObj(sp,P[0],k); if(hit){ FEN.sel=hit.id; FEN.tool='sec'; } else FEN.sel=null; return _fzDone(); }
  _fzPush();
  if(tool==='kalem'){ const Q=[P[0]]; P.forEach(q=>{ const l=Q[Q.length-1]; if(Math.hypot(q.x-l.x,q.y-l.y)>=2.5) Q.push(q); }); if(Q.length<2) Q.push(P[P.length-1]);
    sp.objs.push({id:_fzId(sp),t:'ink',pts:Q.map(q=>({x:Math.round(q.x*10)/10,y:Math.round(q.y*10)/10})),p:{lw:'n'}}); FEN.sel=null; return _fzDone(); }
  const r=geoRecognize(P);
  if(r && r.t==='circle' && tool==='cizgi'){ const o={id:_fzId(sp),t:'ell',x:r.x,y:r.y,w:Math.round(r.r*2),h:Math.round(r.r*2),r:0,p:{dash:0,f:0}}; sp.objs.push(o); FEN.sel=o.id; return _fzDone(); }
  const closed=!!(r && r.t==='poly' && tool==='cizgi');
  let pts=((r && r.pts)?r.pts:[P[0],P[P.length-1]]).map(q=>({x:q.x,y:q.y}));
  if(tool==='ok' && pts.length>2){ const a=pts[0], b=pts[pts.length-1]; let dev=0; pts.forEach(q=>{ dev=Math.max(dev,_geoDistSeg(q,a,b).d); }); if(dev<Math.hypot(b.x-a.x,b.y-a.y)*.12) pts=[a,b]; }
  if(!closed){ const n=pts.length, a0=_fzSnapAnchor(sp,pts[0],k), a1=_fzSnapAnchor(sp,pts[n-1],k); if(a0) pts[0]=a0; if(a1) pts[n-1]=a1;
    // yapışan uçtan sonra da dik/yatay kalsın
    const keep=(i,j)=>{ const a=pts[i], b=pts[j], A=Math.abs(Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI)%180; if(Math.abs(A-90)<8) b.x=a.x; else if(A<8||A>172) b.y=a.y; };
    if(a0 && !(a1 && n===2)) keep(0,1); if(a1 && !(a0 && n===2)) keep(n-1,n-2); }
  const o={id:_fzId(sp),t:'line',pts,p:{ar:tool==='ok'?'son':'yok',dash:0,lw:'n',cl:closed?1:0}}; sp.objs.push(o); FEN.sel=o.id; _fzDone(); }
function _fzSelAct(a){ const sp=FEN.spec, o=_fzCur(); if(!o) return;
  if(a==='lb'){ const isT=o.t==='txt'; return _geoAsk(isT?'Yazı':'Şeklin yazısı',o.lb||'',isT?'':'ör. m, 2 kg, F, NaCl(suda)',v=>{ _fzPush(); if(isT){ if(!v.trim()){ sp.objs=sp.objs.filter(x=>x!==o); FEN.sel=null; } else { o.lb=v.trim(); _fzTxtFit(o); } } else o.lb=v.trim(); _fzDone(); },FZ_ASK); }
  if(a==='pr') return _fzProps(true);
  _fzPush();
  if(a==='fx'){ o.fx=o.fx?0:1; if(o.r) o.r=-o.r; }
  else if(a==='r90'){ let r=(o.r||0)+90; r=((r%360)+360)%360; if(r>180) r-=360; o.r=r; }
  else if(a==='dup'){ const c=JSON.parse(JSON.stringify(o)); c.id=_fzId(sp); if(c.pts) c.pts.forEach(q=>{ q.x+=26; q.y+=26; }); else { c.x+=26; c.y+=26; } sp.objs.push(c); FEN.sel=c.id; }
  else if(a==='up'||a==='dn'){ const i=sp.objs.indexOf(o); sp.objs.splice(i,1); if(a==='up') sp.objs.push(o); else sp.objs.unshift(o); }
  else if(a==='del'){ sp.objs=sp.objs.filter(x=>x!==o); FEN.sel=null; $('fen-props')&&($('fen-props').hidden=true); }
  _fzDone(); }
function _fzFmt(pr,v){ v=+v; if(pr.pc) return Math.round(v*100)+'%'; return Math.round(v)+(pr.u||''); }
function _fzProps(push){ const o=_fzCur(), box=$('fen-props'); if(!o||!box) return; const T=FEN_T[o.t]||{}, isL=o.t==='line'||o.t==='ink';
  let ps=isL?(o.t==='line'?FZ_LPS:FZ_IPS):(T.ps||[]).slice();
  if(!isL && o.lb && o.t!=='txt') ps=ps.concat([{k:'lp',t:'Yazının yeri',y:'s',o:[['ic','İçinde'],['alt','Altında'],['ust','Üstünde'],['sag','Sağında'],['sol','Solunda']],obj:1}]);
  if(push) _fzPush();
  const P=o.p||(o.p={}), val=pr=>pr.get?pr.get(o):(pr.obj?(o[pr.k]||T.lp||'alt'):P[pr.k]);
  const html=ps.filter(pr=>!pr.on||pr.on(P)).map(pr=>{ const v=val(pr); let c='';
    if(pr.y==='x') return '<button type="button" class="fen-act" data-x="'+pr.k+'">🔀 '+esc(pr.t)+'</button>';
    if(pr.y==='r') c='<input type="range" min="'+pr.a+'" max="'+pr.b+'" step="'+pr.s+'" value="'+(+v||0)+'" data-k="'+pr.k+'" aria-label="'+esc(pr.t)+'"/>';
    else if(pr.y==='b') c='<div class="fen-seg"><button type="button" data-k="'+pr.k+'" data-v="1" class="'+(+v?'on':'')+'">Var</button><button type="button" data-k="'+pr.k+'" data-v="0" class="'+(+v?'':'on')+'">Yok</button></div>';
    else if(pr.y==='s') c='<div class="fen-seg">'+pr.o.map(([ov,ot],i)=>'<button type="button" data-k="'+pr.k+'" data-i="'+i+'" class="'+(String(v)===String(ov)?'on':'')+'">'+esc(ot)+'</button>').join('')+'</div>';
    else if(pr.y==='t') c=pr.ml?'<textarea data-k="'+pr.k+'" rows="2" aria-label="'+esc(pr.t)+'">'+esc(v||'')+'</textarea>':'<input type="text" data-k="'+pr.k+'" value="'+esc(v||'')+'" aria-label="'+esc(pr.t)+'" autocapitalize="none" autocomplete="off"/>';
    return '<div class="fen-pr"><span>'+esc(pr.t)+(pr.y==='r'?' <em data-e="'+pr.k+'">'+_fzFmt(pr,v)+'</em>':'')+'</span>'+c+'</div>'; }).join('');
  box.innerHTML='<div class="fen-prh"><b>'+esc(isL?(o.t==='line'?'Çizgi':'Serbest çizim'):(T.n||''))+'</b><button type="button" data-pr="ok">Tamam</button></div>'+(html||'<p class="geo-hint">Bu şeklin ayarı yok.</p>');
  box.hidden=false;
  const find=k=>ps.find(x=>x.k===k), set=(pr,v)=>{ if(pr.set) pr.set(o,v); else if(pr.obj) o[pr.k]=v; else P[pr.k]=v; if(o.t==='txt') _fzTxtFit(o); _fzRedraw(); };
  box.oninput=e=>{ const t=e.target, pr=t.dataset&&find(t.dataset.k); if(!pr) return; if(pr.y==='r'){ set(pr,+t.value); const em=box.querySelector('[data-e="'+pr.k+'"]'); if(em) em.textContent=_fzFmt(pr,t.value); } else if(pr.y==='t') set(pr,t.value); };
  box.onclick=e=>{ const ok=e.target.closest('[data-pr]'); if(ok){ box.hidden=true; _fzUI(); return; }
    const x=e.target.closest('[data-x]'); if(x){ P[x.dataset.x]=(+P[x.dataset.x]||1)+1; _fzRedraw(); return; }
    const b=e.target.closest('button[data-k]'); if(!b) return; const pr=find(b.dataset.k); if(!pr) return;
    const v=pr.y==='b'?+b.dataset.v:pr.o[+b.dataset.i][0]; set(pr,v);
    if(pr.re||pr.obj&&false) return _fzProps(false);
    b.parentNode.querySelectorAll('button').forEach(z=>z.classList.toggle('on',z===b)); };
}
function fenOpen(spec,onDone){
  FEN={spec:(spec&&spec.kind==='fen')?JSON.parse(JSON.stringify(spec)):fenDefault(),onDone,tool:'sec',cat:'kim',undo:[],redo:[],pen:false,penDown:false,penUp:0,stroke:null,sel:null,k:1,lastTap:0};
  if(!Array.isArray(FEN.spec.objs)) FEN.spec.objs=[];
  document.querySelectorAll('.fen-ov').forEach(x=>x.remove());
  const ov=document.createElement('div'); ov.className='geo-ov fen-ov'; ov.id='fen';
  ov.innerHTML='<div class="geo fen" role="dialog" aria-label="Fen şekilleri"><div class="geo-top"><b>🧪 Fen şekilleri</b>'+
    '<div class="geo-tb"><button type="button" data-g="undo" aria-label="Geri al">↶</button><button type="button" data-g="redo" aria-label="Yinele">↷</button><button type="button" data-g="clr" aria-label="Temizle"><span class="lg">Temizle</span><span class="sm">🗑</span></button></div>'+
    '<button type="button" class="geo-x" data-g="x" aria-label="Kapat">✕</button></div>'+
    '<div class="geo-cvw"><canvas id="fen-c" data-rk-cv="1"></canvas></div>'+
    '<div class="fen-ctx"><div class="geo-hint" id="fen-hint"></div><div class="fen-sel" id="fen-selbar" hidden></div></div>'+
    '<div class="fen-tools" id="fen-tools">'+FZ_TOOLS.map(t=>'<button type="button" data-t="'+t[0]+'"><i>'+t[1]+'</i><span>'+t[2]+'</span></button>').join('')+'</div>'+
    '<div class="fen-tabs" id="fen-tabs">'+FEN_PAL.map(c=>'<button type="button" data-c="'+c[0]+'">'+c[1]+'</button>').join('')+'</div>'+
    '<div class="fen-pal" id="fen-pal"></div>'+
    '<div class="geo-bot"><button type="button" class="geo-sec" data-g="x">Vazgeç</button><button type="button" class="geo-ok" data-g="ok">Soruya ekle</button></div>'+
    '<div class="fen-props" id="fen-props" hidden></div></div>';
  document.body.appendChild(ov); requestAnimationFrame(()=>ov.classList.add('on'));
  const cv=ov.querySelector('#fen-c');
  const pos=e=>{ const r=cv.getBoundingClientRect(); return {x:(e.clientX-r.left)*FZ_W/r.width, y:(e.clientY-r.top)*_fzGH(FEN&&FEN.spec)/r.height}; };
  let act=null;
  cv.addEventListener('pointerdown',e=>{
    if(!FEN) return; if(e.pointerType==='pen'){ FEN.pen=true; FEN.penDown=true; }
    if(FEN.pen && e.pointerType==='touch' && (FEN.tool!=='sec' || FEN.penDown || Date.now()-FEN.penUp<400)) return;   // avuç dokunuşu
    if(act) return; e.preventDefault(); try{ cv.setPointerCapture(e.pointerId); }catch(_){}
    const p=pos(e), sp=FEN.spec, k=FEN.k;
    if(FEN.tool==='sec'){
      const so=_fzCur(); if(so){ const hk=_fzHitKnob(so,p,k); if(hk){ const l0=so.pts?null:_fzW2L(so,p.x,p.y); act={id:e.pointerId,mode:hk.m,o:so,o0:JSON.parse(JSON.stringify(so)),vi:hk.i,start:p,pushed:false,gr:l0?{x:l0.x-so.w/2,y:l0.y-so.h/2}:null}; return; } }
      const hit=_fzHitObj(sp,p,k);
      if(hit){ const was=FEN.sel===hit.id; FEN.sel=hit.id; act={id:e.pointerId,mode:'move',o:hit,start:p,last:p,pushed:false,was}; _fzRedraw(); _fzUI(); return; }
      if(FEN.sel){ FEN.sel=null; const pr=$('fen-props'); if(pr) pr.hidden=true; _fzRedraw(); _fzUI(); }
      return; }
    if(FEN.tool==='yazi'){ act={id:e.pointerId,mode:'tap',start:p}; return; }
    act={id:e.pointerId,mode:'stroke'}; FEN.stroke=[p]; });
  cv.addEventListener('pointermove',e=>{
    if(!act || !FEN || e.pointerId!==act.id) return; e.preventDefault(); const p=pos(e), k=FEN.k;
    if(act.mode==='stroke'){ { const ce=e.getCoalescedEvents?e.getCoalescedEvents():null; ((ce&&ce.length)?ce:[e]).forEach(ev=>FEN.stroke.push(pos(ev))); } _fzRedraw(); return; }
    if(act.mode==='tap') return;
    if(!act.pushed){ if(Math.hypot(p.x-act.start.x,p.y-act.start.y)<3*k) return; _fzPush(); act.pushed=true; }
    const o=act.o;
    if(act.mode==='move'){ const dx=p.x-act.last.x, dy=p.y-act.last.y; act.last=p; if(o.pts) o.pts.forEach(q=>{ q.x+=dx; q.y+=dy; }); else { o.x+=dx; o.y+=dy; } }
    else if(act.mode==='res') _fzResize(o,act.o0,p,act.gr);
    else if(act.mode==='rot'){ let a=Math.atan2(p.y-o.y,p.x-o.x)*180/Math.PI+90; const s=Math.round(a/15)*15; if(Math.abs(a-s)<5) a=s; a=((Math.round(a)%360)+360)%360; if(a>180) a-=360; o.r=a; }
    else if(act.mode==='vtx'){ const sn=_fzSnapAnchor(FEN.spec,p,k,o); o.pts[act.vi]=sn||{x:p.x,y:p.y}; }
    _fzRedraw(); });
  const up=e=>{ if(!FEN) return; if(e.pointerType==='pen'){ FEN.penDown=false; FEN.penUp=Date.now(); }
    if(!act || e.pointerId!==act.id) return; const a=act; act=null;
    if(a.mode==='stroke'){ const P=FEN.stroke||[]; FEN.stroke=null; _fzStrokeEnd(P); return; }
    if(a.mode==='tap'){ _geoAsk('Yazı','', 'ör. 25 °C, H2O(s), I',v=>{ if(!FEN||!v.trim()) return; _fzPush(); const o={id:_fzId(FEN.spec),t:'txt',x:a.start.x,y:a.start.y,w:100,h:40,r:0,p:{fs:30},lb:v.trim()}; _fzTxtFit(o); FEN.spec.objs.push(o); FEN.sel=o.id; FEN.tool='sec'; _fzDone(); },FZ_ASK); return; }
    if(a.mode==='move'){ if(!a.pushed){ const now=Date.now(); if(a.was && now-FEN.lastTap<450) _fzSelAct('lb'); FEN.lastTap=now; } else _fzSurfSnap(FEN.spec,a.o); }
    _fzRedraw(); _fzUI(); };
  cv.addEventListener('pointerup',up);
  cv.addEventListener('pointercancel',e=>{ if(!FEN) return; if(e.pointerType==='pen'){ FEN.penDown=false; FEN.penUp=Date.now(); } if(act && e.pointerId===act.id){ act=null; FEN.stroke=null; _fzRedraw(); } });
  ov.addEventListener('click',e=>{ if(!FEN) return;
    const t=e.target.closest('[data-t]'); if(t){ FEN.tool=t.dataset.t; if(FEN.tool!=='sec') FEN.sel=null; _fzDone(); return; }
    const c=e.target.closest('[data-c]'); if(c){ FEN.cat=c.dataset.c; _fzPal(); _fzUI(); return; }
    const it=e.target.closest('[data-it]'); if(it){ const cat=FEN_PAL.find(x=>x[0]===FEN.cat); if(cat) _fzAdd(cat[2][+it.dataset.it]); return; }
    const s=e.target.closest('[data-s]'); if(s){ _fzSelAct(s.dataset.s); return; }
    const b=e.target.closest('[data-g]'); if(!b) return; const g=b.dataset.g;
    if(g==='x'){ fenClose(); return; }
    if(g==='undo'){ if(FEN.undo.length){ FEN.redo.push(JSON.stringify(FEN.spec)); FEN.spec=JSON.parse(FEN.undo.pop()); if(!_fzCur()) FEN.sel=null; $('fen-props').hidden=true; _fzDone(); } return; }
    if(g==='redo'){ if(FEN.redo.length){ FEN.undo.push(JSON.stringify(FEN.spec)); FEN.spec=JSON.parse(FEN.redo.pop()); if(!_fzCur()) FEN.sel=null; $('fen-props').hidden=true; _fzDone(); } return; }
    if(g==='clr'){ if(!FEN.spec.objs.length) return; _fzPush(); FEN.spec=fenDefault(); FEN.sel=null; $('fen-props').hidden=true; _fzDone(); return; }
    if(g==='ok'){ if(!FEN.spec.objs.length) return toast('Önce bir şekil ekle',true); const ex=fenExport(FEN.spec); if(!ex) return; const cb=FEN.onDone, s=JSON.parse(JSON.stringify(FEN.spec)); fenClose(); if(cb) cb(ex.url,s,ex.mm); return; } });
  ov.addEventListener('keydown',e=>{ if(!FEN || /INPUT|TEXTAREA/.test((e.target||{}).tagName||'')) return; if((e.key==='Delete'||e.key==='Backspace') && FEN.sel){ e.preventDefault(); _fzSelAct('del'); } });
  window.addEventListener('resize',_fzFit);
  _fzPal(); _fzUI(); requestAnimationFrame(_fzFit); _fzFit();
}
function _fzPal(){ const box=$('fen-pal'); if(!box||!FEN) return; const cat=FEN_PAL.find(x=>x[0]===FEN.cat)||FEN_PAL[0];
  box.innerHTML=cat[2].map((it,i)=>'<button type="button" data-it="'+i+'" aria-label="'+esc(_fzItName(it))+'"><canvas data-rk-cv="1"></canvas><span>'+esc(_fzItName(it))+'</span></button>').join('');
  box.scrollLeft=0; box.querySelectorAll('canvas').forEach((cv,i)=>_fzThumb(cv,cat[2][i])); }
function _fzThumb(cv,it){ const dpr=2, W=56, H=46; cv.width=W*dpr; cv.height=H*dpr; const g=cv.getContext('2d');
  const ob=_fzMake(it,{x:0,y:0}); if(!ob) return;
  if(ob.t!=='line'){ const m=Math.max(ob.w,ob.h), f=Math.min(1,170/m); ob.w=Math.max(12,ob.w*f); ob.h=Math.max(10,ob.h*f); if(ob.t==='txt') ob.lb='Aa'; }
  else { const b=_fzPtsBox(ob.pts), m=Math.max(b.x2-b.x,b.y2-b.y,1), f=Math.min(1,150/m); ob.pts.forEach(q=>{ q.x*=f; q.y*=f; }); }
  const tx=[]; const b0=ob.t==='line'?_fzPtsBox(ob.pts):_fzAABB(ob,12), b={x:b0.x-12,y:b0.y-12,x2:b0.x2+12,y2:b0.y2+12};
  const bw=b.x2-b.x, bh=b.y2-b.y, s=Math.min(W*dpr/bw,H*dpr/bh);
  g.setTransform(s,0,0,s,W*dpr/2-(b.x+bw/2)*s,H*dpr/2-(b.y+bh/2)*s); _fzObj(g,ob,tx); tx.forEach(t=>_fzTxt(g,t.s,t.x,t.y,t.fs||28,t.al||'c',0,t.b)); }
function _fzFit(){ const cv=$('fen-c'); if(!cv||!FEN) return; const wrap=cv.parentElement, box=cv.closest('.geo'); if(!box) return;
  let used=0; [...box.children].forEach(x=>{ if(x!==wrap && !x.classList.contains('fen-props') && !x.hidden) used+=x.offsetHeight; });
  const W=Math.max(200,wrap.clientWidth-24), Hm=Math.max(180,box.clientHeight-used-10), sp=FEN.spec; let need=0;
  (sp.objs||[]).forEach(o=>{ if(o.pts) o.pts.forEach(q=>{ need=Math.max(need,q.y+40); }); else need=Math.max(need,_fzAABB(o,40).y2); });
  sp.h=Math.round(Math.max(560,Math.min(1500,Hm/W*FZ_W),need)); const GH=_fzGH(sp);
  let w=W, h=w*GH/FZ_W; if(h>Hm){ h=Hm; w=h*FZ_W/GH; }
  cv.style.width=Math.round(w)+'px'; cv.style.height=Math.round(h)+'px'; FEN.k=FZ_W/Math.max(1,Math.round(w)); _fzRedraw(); }
function _fzRedraw(){ const cv=$('fen-c'); if(!cv||!FEN) return; const dpr=Math.min(2,window.devicePixelRatio||1), cssW=parseFloat(cv.style.width)||600;
  fenDraw(FEN.spec,cv,{scale:cssW*dpr/FZ_W,grid:true,stroke:FEN.stroke,sel:FEN.sel,k:FEN.k}); }
function _fzUI(){ if(!FEN) return; const o=_fzCur();
  document.querySelectorAll('#fen-tools [data-t]').forEach(b=>b.classList.toggle('on',b.dataset.t===FEN.tool));
  document.querySelectorAll('#fen-tabs [data-c]').forEach(b=>b.classList.toggle('on',b.dataset.c===FEN.cat));
  const h=$('fen-hint'), bar=$('fen-selbar');
  if(h) h.textContent=(FEN.pen?'✒️ Kalem algılandı · ':'')+(FZ_HINT[FEN.tool]||'');
  if(bar){ if(o){ const isL=o.t==='line'||o.t==='ink', T=FEN_T[o.t]||{};
      const B=[o.t!=='ink'?['lb','✏️ Yazı']:null,(isL||(T.ps&&T.ps.length)||o.lb)?['pr','⚙️ Ayarlar']:null,!isL?['fx','↔ Çevir']:null,!isL?['r90','⟳ 90°']:null,['dup','⧉ Kopyala'],['up','⬆ Öne'],['dn','⬇ Arkaya'],['del','🗑 Sil']].filter(Boolean);
      bar.innerHTML=B.map(([k,t])=>'<button type="button" data-s="'+k+'"'+(k==='del'?' class="dang"':'')+'>'+t+'</button>').join(''); bar.hidden=false; if(h) h.hidden=true; }
    else { bar.hidden=true; if(h) h.hidden=false; } }
  const u=document.querySelector('#fen [data-g="undo"]'), r=document.querySelector('#fen [data-g="redo"]'); if(u) u.disabled=!FEN.undo.length; if(r) r.disabled=!FEN.redo.length; }
function fenClose(){ const ov=$('fen'); if(ov){ ov.classList.remove('on'); setTimeout(()=>ov.remove(),200); } window.removeEventListener('resize',_fzFit); FEN=null; document.querySelectorAll('.geo-ask').forEach(x=>x.remove()); }


/* kimyasal yazımı Unicode alt/üst simgelere çevirir: H2O → H₂O, Fe3+ → Fe³⁺, SO42- → SO₄²⁻ */
const _RZ_SUB={'0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉','+':'₊','-':'₋','−':'₋','=':'₌','(':'₍',')':'₎'};
const _RZ_SUP={'0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','+':'⁺','-':'⁻','−':'⁻','=':'⁼','(':'⁽',')':'⁾','n':'ⁿ','i':'ⁱ','x':'ˣ','y':'ʸ'};
function chemUni(s){ return String(s||'').split('\n').map(line=>_fzRuns(line).map(r=>r.m==='n'?r.t:[...r.t].map(c=>(r.m==='b'?_RZ_SUB:_RZ_SUP)[c]||c).join('')).join('')).join('\n'); }
function rzUni(s,sup){ const M=sup?_RZ_SUP:_RZ_SUB; return [...String(s||'')].map(c=>M[c]||c).join(''); }

/* stiller: Ronya temasının renk çeviricisi bu sayfa stillerini koyulaştırmasın diye ayrı (adopted) stil sayfası */
const _rzTxt=".geo-ov,.geo-ask,.rz-sheet,#rz-toast{--or:#F85300;--ink:#14110F;--ink2:#5C554F;--soft:#7A726B;--line:#E7E0D9;--bg:#F4EFEA;--w:#fff;--disp:\"Bricolage Grotesque\",\"Segoe UI\",system-ui,sans-serif;--body:\"IBM Plex Sans\",\"Segoe UI\",system-ui,-apple-system,sans-serif;--safe:env(safe-area-inset-bottom,0px);font-family:var(--body);color:var(--ink);text-align:left;line-height:1.3}\n.geo-ov *,.geo-ask *,.rz-sheet *{box-sizing:border-box}\n.geo-ov button,.geo-ask button,.rz-sheet button{font-family:var(--body);cursor:pointer;-webkit-tap-highlight-color:transparent;margin:0;text-transform:none;letter-spacing:normal}\n.rz-sheet{position:fixed;inset:0;z-index:10040;background:rgba(20,17,15,.45);display:flex;align-items:flex-end;justify-content:center}\n.rz-sheetb{width:100%;max-width:520px;background:#fff;border-radius:20px 20px 0 0;padding:16px 16px calc(16px + var(--safe));display:flex;flex-direction:column;gap:8px;max-height:80vh;overflow:auto}\n.rz-sheetb>b{font:800 17px var(--disp)}.rz-sheetb>p{margin:0 0 4px;font:500 13.5px/1.4 var(--body);color:var(--ink2)}\n.rz-sheetb button{display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:13px 14px;border-radius:12px;border:1.5px solid var(--line);background:#fff;font:700 15px var(--body);color:var(--ink);text-align:left}\n.rz-sheetb button small{font:500 12.5px var(--body);color:var(--ink2)}.rz-sheetb .rz-x{align-items:center;background:var(--bg);border-color:transparent}\n#rz-toast{position:fixed;left:50%;bottom:calc(24px + var(--safe));transform:translateX(-50%) translateY(20px);z-index:10050;padding:12px 18px;border-radius:14px;background:#14110F;color:#fff;font:600 14px var(--body);opacity:0;pointer-events:none;transition:opacity .2s,transform .2s;max-width:90vw;text-align:center}\n#rz-toast.on{opacity:1;transform:translateX(-50%)}#rz-toast.err{background:#B42318}\n\n/* ═══ Geometri ve fen şekilleri (kalemle çizim) ═══ */\n.geo-ov{position:fixed;inset:0;z-index:10006;background:rgba(14,26,23,.55);display:flex;align-items:flex-end;justify-content:center;opacity:0;transition:opacity .18s}\n.geo-ov.on{opacity:1}\n.geo{width:100%;max-width:1000px;height:min(96vh,1120px);height:min(96dvh,1120px);background:#fff;border-radius:20px 20px 0 0;display:flex;flex-direction:column;overflow:hidden;position:relative}\n.geo-top{display:flex;align-items:center;gap:8px;padding:12px 14px 8px;flex:0 0 auto}\n.geo-top b{flex:1;min-width:0;font:800 18px var(--disp);color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.geo-tb{display:flex;gap:6px}\n.geo-tb button{min-width:38px;height:36px;padding:0 10px;border-radius:10px;border:1.5px solid var(--line);background:#fff;font:700 13px var(--body);color:var(--ink2);white-space:nowrap}\n.geo-tb button:disabled{opacity:.38}\n.geo-x{width:36px;height:36px;border-radius:50%;border:none;background:var(--bg);font-size:15px;flex:0 0 auto}\n.geo-cvw{display:flex;justify-content:center;padding:0 12px;flex:0 0 auto}\n.geo-cvw canvas{display:block;border:1px solid var(--line);border-radius:12px;background:#fff;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}\n.geo-hint{min-height:20px;margin:0;padding:7px 16px 3px;font:600 12.5px/1.35 var(--body);color:var(--soft)}\n.geo-tools{display:grid;grid-template-rows:repeat(2,auto);grid-auto-flow:column;grid-auto-columns:minmax(66px,1fr);gap:5px;padding:6px 12px;overflow-x:auto;scrollbar-width:none;flex:0 0 auto}\n.geo-tools::-webkit-scrollbar{display:none}\n.geo-tools button{display:flex;flex-direction:column;align-items:center;gap:3px;padding:7px 3px;border-radius:11px;border:1.5px solid var(--line);background:#fff;color:var(--ink2);min-width:0}\n.geo-tools button i{font:normal 800 17px/18px var(--body);height:18px}\n.geo-tools button span{font:700 10.5px var(--body);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}\n.geo-tools button.on{border-color:var(--or);background:#E8F3EC;color:var(--or)}\n.geo-bot{display:flex;gap:10px;padding:10px 14px calc(12px + var(--safe));border-top:1px solid var(--line);margin-top:auto;flex:0 0 auto}\n.geo-bot button{padding:14px 16px;border-radius:14px;border:none;font:800 15px var(--body)}\n.geo-sec{background:var(--bg);color:var(--ink2)}\n.geo-ok{flex:1;background:var(--or);color:#fff}\n.geo-ask{position:fixed;inset:0;z-index:10030;background:rgba(14,26,23,.35);display:flex;align-items:center;justify-content:center;padding:16px}\n.geo-askb{width:100%;max-width:420px;background:#fff;border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:10px;box-shadow:0 18px 40px rgba(0,0,0,.25)}\n.geo-askb b{font:800 15px var(--body);color:var(--ink)}\n.geo-askb input,.geo-askb textarea{padding:11px 12px;border:1.5px solid var(--line);border-radius:11px;font:600 17px var(--body);color:var(--ink);width:100%;box-sizing:border-box}\n.geo-askb textarea{min-height:66px;resize:vertical}\n.geo-note{font:600 11.5px/1.35 var(--body);color:var(--soft)}\n.geo-quick{display:flex;flex-wrap:wrap;gap:5px}\n.geo-quick button{min-width:38px;height:34px;padding:0 9px;border-radius:9px;border:1px solid #C7D2FE;background:#EEF2FF;color:#3730A3;font:700 14px var(--body)}\n.geo-askbt{display:flex;gap:8px;justify-content:flex-end}\n.geo-askbt button{padding:10px 16px;border-radius:11px;border:none;font:800 14px var(--body);background:var(--bg);color:var(--ink2)}\n.geo-askbt button[data-r=\"ok\"]{background:var(--or);color:#fff}\n.fen-ctx{min-height:46px;display:flex;align-items:center;flex:0 0 auto}\n.fen-ctx .geo-hint{padding-top:4px}\n.fen-sel{display:flex;gap:6px;padding:4px 12px;overflow-x:auto;scrollbar-width:none;width:100%}\n.fen-sel::-webkit-scrollbar{display:none}\n.fen-sel[hidden],.fen-ctx .geo-hint[hidden]{display:none}\n.fen-sel button{flex:0 0 auto;padding:8px 11px;border-radius:10px;border:1.5px solid var(--line);background:#fff;font:700 13px var(--body);color:var(--ink2);white-space:nowrap}\n.fen-sel button.dang{color:#B91C1C;border-color:#FECACA}\n.fen-tools{display:flex;gap:6px;padding:4px 12px 6px;flex:0 0 auto}\n.fen-tools button{flex:1;display:flex;align-items:center;justify-content:center;gap:5px;padding:9px 4px;border-radius:11px;border:1.5px solid var(--line);background:#fff;color:var(--ink2);min-width:0}\n.fen-tools button i{font:normal 800 15px/1 var(--body)}\n.fen-tools button span{font:700 12.5px var(--body);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.fen-tools button.on{border-color:var(--or);background:#E8F3EC;color:var(--or)}\n.fen-tabs{display:flex;gap:6px;padding:2px 12px 4px;overflow-x:auto;scrollbar-width:none;flex:0 0 auto}\n.fen-tabs::-webkit-scrollbar{display:none}\n.fen-tabs button{flex:0 0 auto;padding:7px 12px;border-radius:999px;border:1.5px solid var(--line);background:#fff;font:700 12.5px var(--body);color:var(--ink2);white-space:nowrap}\n.fen-tabs button.on{background:var(--ink);border-color:var(--ink);color:#fff}\n.fen-pal{display:flex;gap:6px;padding:4px 12px 8px;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;flex:0 0 auto}\n.fen-pal::-webkit-scrollbar{display:none}\n.fen-pal button{flex:0 0 auto;width:76px;display:flex;flex-direction:column;align-items:center;gap:3px;padding:6px 4px;border-radius:12px;border:1.5px solid var(--line);background:#fff}\n.fen-pal canvas{width:56px;height:46px;pointer-events:none}\n.fen-pal span{font:700 10.5px var(--body);color:var(--ink2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}\n.fen-props{position:absolute;left:0;right:0;bottom:0;max-height:58%;overflow:auto;-webkit-overflow-scrolling:touch;background:#fff;border-top:1px solid var(--line);border-radius:18px 18px 0 0;box-shadow:0 -10px 30px rgba(0,0,0,.14);padding:12px 14px calc(14px + var(--safe));display:flex;flex-direction:column;gap:12px;z-index:2}\n.fen-props[hidden]{display:none}\n.fen-prh{display:flex;align-items:center;justify-content:space-between;gap:10px}\n.fen-prh b{font:800 15px var(--body);color:var(--ink)}\n.fen-prh button{padding:9px 18px;border-radius:10px;border:none;background:var(--or);color:#fff;font:800 14px var(--body)}\n.fen-pr{display:flex;flex-direction:column;gap:6px}\n.fen-pr>span{font:700 12.5px var(--body);color:var(--soft)}\n.fen-pr>span em{font-style:normal;color:var(--ink)}\n.fen-seg{display:flex;gap:6px;flex-wrap:wrap}\n.fen-seg button{flex:1;padding:9px 8px;border-radius:10px;border:1.5px solid var(--line);background:#fff;font:700 13px var(--body);color:var(--ink2);white-space:nowrap}\n.fen-seg button.on{border-color:#3730A3;background:#EEF2FF;color:#3730A3}\n.fen-pr input[type=range]{width:100%;-webkit-appearance:auto;appearance:auto;accent-color:var(--or)}\n.fen-pr input[type=text],.fen-pr textarea{padding:9px 10px;border:1.5px solid var(--line);border-radius:10px;font:600 15px var(--body);color:var(--ink);width:100%;box-sizing:border-box}\n.fen-act{align-self:flex-start;padding:9px 14px;border-radius:10px;border:1.5px solid #C7D2FE;background:#EEF2FF;color:#3730A3;font:700 13px var(--body)}\n.geo-tb .sm{display:none}\n@media (max-width:480px){ .geo-tb .lg{display:none} .geo-tb .sm{display:inline} .geo-top{gap:6px;padding:10px 10px 6px} .geo-top b{font-size:17px} .geo-tb{gap:5px} .geo-tb button{min-width:36px;padding:0 8px} }\n@media (max-width:480px){ .fen-tools{gap:5px} .fen-tools button{gap:3px;padding:9px 2px} .fen-tools button span{font-size:11.5px} .fen-tools button i{font-size:14px} }\n\n.geo-ov .geo-tools button.on,.geo-ov .fen-tools button.on{background:#FFF1E9;border-color:#F85300;color:#C54200}\n.geo-ov .fen-pal canvas{background:#fff}\n.geo-ov .fen-seg button.on{border-color:#F85300;background:#FFF1E9;color:#A33700}\n.geo-ov .geo-quick button,.geo-ask .geo-quick button{border-color:#FFD2B8;background:#FFF1E9;color:#A33700}\n";
try{ if(!document.adoptedStyleSheets||!("replaceSync" in CSSStyleSheet.prototype)) throw 0; const _sh=new CSSStyleSheet(); _sh.replaceSync(_rzTxt); document.adoptedStyleSheets=[...document.adoptedStyleSheets,_sh]; }
catch(_){ const _st=document.createElement("style"); _st.id="rk-tema-css"; _st.setAttribute("data-rz","cizim"); _st.textContent=_rzTxt; document.head.appendChild(_st); }
window.geoOpen=geoOpen; window.fenOpen=fenOpen;
window.RZ_CIZIM={geoOpen,fenOpen,geoExport,fenExport,geoDraw,fenDraw,geoBox,fenBox,chemUni,rzUni,runs:_fzRuns,toast,ask:_geoAsk,FEN_T,FEN_PAL};
})();
